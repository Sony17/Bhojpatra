#!/usr/bin/env node
/**
 * Create the app's own database user on RDS and store its connection string.
 *
 *   node scripts/aws/db-user.mjs            # PREVIEW
 *   node scripts/aws/db-user.mjs --apply    # create user (once) + write SSM + target.env
 *   node scripts/aws/db-user.mjs --apply --rotate   # new password for the app user
 *
 * Why a separate user: the RDS master password is managed by Secrets Manager
 * and ROTATES every 7 days, which would break a fixed DATABASE_URL. The app
 * user `bhojpatra_app` has a stable password, owns the app's tables (copy-db
 * runs as it), and has no other rights. Its URL goes to
 *   - SSM /bhojpatra/prod/DATABASE_URL  (the App Runner service), and
 *   - ~/.bhojpatra-aws/target.env       (copy-db / copy-blobs / the swarm), mode 600.
 * Needs RDS reachable from this machine (stack deployed without --db-private).
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { connect } from "./pg.mjs";

const APPLY = process.argv.includes("--apply");
const ROTATE = process.argv.includes("--rotate");
const DIR = path.join(os.homedir(), ".bhojpatra-aws");
const conf = (() => {
  try {
    return JSON.parse(readFileSync(path.join(DIR, "migration.json"), "utf8"));
  } catch {
    return {};
  }
})();
const REGION = conf.region || "ap-south-1";
const STACK = conf.stackName || "bhojpatra";
const PARAM = "/bhojpatra/prod/DATABASE_URL";
const APP_USER = "bhojpatra_app";
const aws = (...a) => JSON.parse(execFileSync("aws", [...a, "--region", REGION, "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) || "null");

const outputs = Object.fromEntries((aws("cloudformation", "describe-stacks", "--stack-name", STACK).Stacks[0].Outputs || []).map((o) => [o.OutputKey, o.OutputValue]));
const host = outputs.DbEndpoint;
if (!host) throw new Error("Stack has no DbEndpoint output yet: run stack.mjs --apply first.");

mkdirSync(DIR, { recursive: true, mode: 0o700 });
const ca = path.join(DIR, "rds-ca.pem");
if (!existsSync(ca)) {
  writeFileSync(ca, await fetch("https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem").then((r) => r.text()));
  console.log(`Downloaded the RDS CA bundle → ${ca}`);
}
process.env.DB_SSL_CA_FILE = ca;

const master = JSON.parse(aws("secretsmanager", "get-secret-value", "--secret-id", outputs.DbMasterSecretArn).SecretString);
const admin = connect(`postgres://${encodeURIComponent(master.username)}:${encodeURIComponent(master.password)}@${host}:5432/bhojpatra`, "RDS admin");
let stored = null;
try {
  stored = aws("ssm", "get-parameter", "--with-decryption", "--name", PARAM).Parameter.Value;
} catch {
  /* not yet */
}

try {
  const { rows } = await admin.query("select 1 from pg_roles where rolname = $1", [APP_USER]);
  const exists = rows.length > 0;
  const needPassword = !exists || ROTATE || !stored;
  console.log(`RDS ${host}\n  user ${APP_USER}: ${exists ? "exists" : "will be created"}${needPassword ? ", new password" : ", password unchanged"}\n  ${PARAM}: ${stored ? "present" : "will be written"}`);
  if (!APPLY) {
    console.log("\nPreview only. Re-run with --apply.");
    process.exit(0);
  }
  let url = stored;
  if (needPassword) {
    const pw = randomBytes(24).toString("base64url");
    // Identifiers are constants; the password is base64url (no quotes possible).
    await admin.query(`${exists ? "alter" : "create"} role ${APP_USER} with login password '${pw}'`);
    url = `postgres://${APP_USER}:${pw}@${host}:5432/bhojpatra`;
  }
  await admin.query(`grant connect, temporary on database bhojpatra to ${APP_USER}`);
  await admin.query(`grant usage, create on schema public to ${APP_USER}`);

  const tmp = mkdtempSync(path.join(os.tmpdir(), "bhojpatra-db-"));
  try {
    const f = path.join(tmp, "p.json");
    writeFileSync(f, JSON.stringify({ Name: PARAM, Value: url, Type: "SecureString", Overwrite: true, Tier: "Standard" }), { mode: 0o600 });
    aws("ssm", "put-parameter", "--cli-input-json", `file://${f}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  writeFileSync(path.join(DIR, "target.env"), `TARGET_DATABASE_URL=${url}\n`, { mode: 0o600 });

  const check = connect(url, "app user");
  const { rows: who } = await check.query("select current_user, current_setting('ssl') as ssl");
  await check.end();
  console.log(`\n✓ ${who[0].current_user} connects over ssl=${who[0].ssl}; URL saved to SSM and ~/.bhojpatra-aws/target.env`);
} finally {
  await admin.end().catch(() => {});
}
