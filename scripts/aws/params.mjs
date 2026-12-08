#!/usr/bin/env node
/**
 * Production secrets → SSM Parameter Store (/bhojpatra/prod/<NAME>, SecureString,
 * standard tier = free). The App Runner service reads them at start.
 *
 *   node scripts/aws/params.mjs                 # PREVIEW: which keys are new / changed / same / missing
 *   node scripts/aws/params.mjs --apply         # write them
 *   node scripts/aws/params.mjs --file <path>   # default ~/.bhojpatra-aws/runtime.env
 *
 * The file holds PRODUCTION values (the ones Vercel uses today), e.g. from
 *   npx vercel env pull ~/.bhojpatra-aws/runtime.env --environment=production
 * or typed in by hand. Values are never printed. DATABASE_URL is not taken from
 * here (db-user.mjs owns it); Neon / Vercel Blob / VERCEL_* keys are ignored.
 * `\$` (the .env escape for scrypt hashes) is unescaped.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const FILE = args.includes("--file") ? args[args.indexOf("--file") + 1] : path.join(os.homedir(), ".bhojpatra-aws", "runtime.env");
const conf = (() => {
  try {
    return JSON.parse(readFileSync(path.join(os.homedir(), ".bhojpatra-aws", "migration.json"), "utf8"));
  } catch {
    return {};
  }
})();
const REGION = conf.region || "ap-south-1";
const PREFIX = "/bhojpatra/prod/";

const REQUIRED = ["SESSION_SECRET", "ADMIN_EMAIL", "ADMIN_PASSWORD_HASH", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET", "RESEND_API_KEY", "ALERT_EMAIL_FROM", "ALERT_EMAIL_TO"];
const OPTIONAL = ["ANTHROPIC_API_KEY", "GOOGLE_MAPS_API_KEY", "EXPO_ACCESS_TOKEN", "RAZORPAYX_ACCOUNT_NUMBER", "RAZORPAYX_WEBHOOK_SECRET", "NOMINATIM_USER_AGENT"];

let text;
try {
  text = readFileSync(FILE, "utf8");
} catch {
  console.error(`No ${FILE}. Create it with the production values (see the header of this script).`);
  process.exit(1);
}
const env = {};
for (const line of text.split("\n")) {
  const m = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
  if (!m) continue;
  let v = m[2];
  if (/^".*"$|^'.*'$/.test(v)) v = v.slice(1, -1);
  env[m[1]] = v.replace(/\\\$/g, "$").replace(/\\n/g, "\n");
}

const aws = (...a) => execFileSync("aws", [...a, "--region", REGION, "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const sha = (v) => createHash("sha256").update(v).digest("hex");
const existing = {};
const names = [...REQUIRED, ...OPTIONAL];
for (let i = 0; i < names.length; i += 10) {
  const out = JSON.parse(aws("ssm", "get-parameters", "--with-decryption", "--names", ...names.slice(i, i + 10).map((n) => PREFIX + n)));
  for (const p of out.Parameters) existing[p.Name.slice(PREFIX.length)] = sha(p.Value);
}

let missing = 0;
const writes = [];
for (const n of names) {
  const v = env[n]?.trim();
  const req = REQUIRED.includes(n);
  if (!v) {
    if (req && !existing[n]) missing++;
    console.log(`  ${req ? (existing[n] ? "keep   " : "MISSING") : "skip   "} ${n}${existing[n] ? " (already in SSM)" : ""}`);
    continue;
  }
  if (n === "ADMIN_PASSWORD_HASH" && !/^scrypt\$|^\$|:/.test(v)) console.log(`  !       ${n} does not look like a hash`);
  const state = !existing[n] ? "new    " : existing[n] === sha(v) ? "same   " : "changed";
  console.log(`  ${state} ${n}`);
  if (state !== "same   ") writes.push([n, v]);
}
if (missing) {
  console.error(`\n${missing} required value(s) missing from ${FILE} and SSM.`);
  process.exit(1);
}
if (!APPLY) {
  console.log(`\nPreview: ${writes.length} parameter(s) would be written. Re-run with --apply.`);
  process.exit(0);
}
const dir = mkdtempSync(path.join(os.tmpdir(), "bhojpatra-params-"));
try {
  for (const [n, v] of writes) {
    // Value goes through a 0600 temp file, never the process list.
    const f = path.join(dir, "p.json");
    writeFileSync(f, JSON.stringify({ Name: PREFIX + n, Value: v, Type: "SecureString", Overwrite: true, Tier: "Standard" }), { mode: 0o600 });
    aws("ssm", "put-parameter", "--cli-input-json", `file://${f}`);
    console.log(`  ✓ ${n}`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`\nWrote ${writes.length} parameter(s). Redeploy the App Runner service (or push) to pick them up.`);
