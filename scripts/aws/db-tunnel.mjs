#!/usr/bin/env node
/**
 * Private tunnel from this Mac to the AWS RDS database — the ONE database
 * (the old Neon one is disconnected). Nothing is made public: the tunnel runs
 * through a running app task with ECS Exec (Session Manager), and the database
 * keeps accepting connections from the app's security group only.
 *
 *   aws login --profile bhojpatra            # once per session, in a browser
 *   node scripts/aws/db-tunnel.mjs           # keep this running
 *
 * Then in .env.local (the script prints the exact lines; password masked
 * unless --show-url):
 *   DATABASE_URL=postgres://<user>:<password>@localhost:5433/bhojpatra
 *   DB_SSL_SERVERNAME=<rds endpoint>        # certificate still verified
 *   DB_SSL_CA_FILE=~/.bhojpatra-aws/rds-ca.pem
 *
 * Needs: AWS CLI v2 + the Session Manager plugin
 * (`brew install --cask session-manager-plugin`), and the stack deployed with
 * ECS Exec on (stack.mjs sets EnableExecuteCommand; tasks started before that
 * need one redeploy).
 *
 * This is the LIVE database: local work and e2e runs write real rows. Test
 * accounts (e2e+… / qa+… / *.test emails) keep theirs in the admin's Test view.
 *
 * Options: --port 5433 (local port), --profile bhojpatra, --show-url.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const DIR = path.join(os.homedir(), ".bhojpatra-aws");
const conf = (() => {
  try {
    return JSON.parse(readFileSync(path.join(DIR, "migration.json"), "utf8"));
  } catch {
    return {};
  }
})();
const REGION = conf.region || "ap-south-1";
const PROFILE = arg("profile", process.env.AWS_PROFILE || "bhojpatra");
const LOCAL_PORT = Number(arg("port", "5433"));
const CLUSTER = "bhojpatra";
const SERVICE = "bhojpatra";
const RDS_ID = conf.rdsId || "bhojpatra-db";

function aws(...args) {
  try {
    const out = execFileSync("aws", [...args, "--region", REGION, "--profile", PROFILE, "--output", "json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return JSON.parse(out || "null");
  } catch (err) {
    const msg = String(err.stderr || err.message);
    if (/expired|reauthenticate|Unable to locate credentials|token/i.test(msg)) {
      console.error(`AWS sign-in needed. Run:  aws login --profile ${PROFILE}`);
    } else {
      console.error(msg.trim());
    }
    process.exit(1);
  }
}

try {
  execFileSync("session-manager-plugin", ["--version"], { stdio: "ignore" });
} catch {
  console.error("Session Manager plugin missing. Install:  brew install --cask session-manager-plugin");
  process.exit(1);
}

const db = aws("rds", "describe-db-instances", "--db-instance-identifier", RDS_ID).DBInstances[0];
const endpoint = db.Endpoint.Address;
const dbPort = db.Endpoint.Port;

const taskArns = aws("ecs", "list-tasks", "--cluster", CLUSTER, "--service-name", SERVICE, "--desired-status", "RUNNING").taskArns;
if (!taskArns?.length) {
  console.error("No running app task to tunnel through.");
  process.exit(1);
}
const tasks = aws("ecs", "describe-tasks", "--cluster", CLUSTER, "--tasks", ...taskArns).tasks;
const task = tasks.find((t) => t.enableExecuteCommand && t.lastStatus === "RUNNING");
if (!task) {
  console.error(
    "ECS Exec is not on for the running task. Apply the stack (stack.mjs --apply) so the service has\n" +
      "EnableExecuteCommand, then redeploy once (push to main, or: aws ecs update-service --cluster bhojpatra\n" +
      "--service bhojpatra --force-new-deployment).",
  );
  process.exit(1);
}
const taskId = task.taskArn.split("/").pop();
const runtimeId = task.containers.find((c) => c.name === "app")?.runtimeId;
if (!runtimeId) {
  console.error("Could not find the app container's runtime id.");
  process.exit(1);
}

// The env lines for .env.local, from the app DB user that db-user.mjs saved.
const targetEnv = path.join(DIR, "target.env");
let url = "postgres://<user>:<password>@localhost:" + LOCAL_PORT + "/bhojpatra";
if (existsSync(targetEnv)) {
  const raw = readFileSync(targetEnv, "utf8").match(/TARGET_DATABASE_URL=(\S+)/)?.[1];
  if (raw) {
    const u = new URL(raw);
    u.hostname = "localhost";
    u.port = String(LOCAL_PORT);
    u.searchParams.delete("sslmode");
    if (!process.argv.includes("--show-url")) u.password = "<password from ~/.bhojpatra-aws/target.env>";
    url = u.toString();
  }
}
console.log(`\nTunnel: localhost:${LOCAL_PORT} → ${endpoint}:${dbPort} (through task ${taskId}).`);
console.log("Put these in .env.local (replacing the old DATABASE_URL), then restart the dev server:\n");
console.log(`DATABASE_URL=${url}`);
console.log(`DB_SSL_SERVERNAME=${endpoint}`);
console.log(`DB_SSL_CA_FILE=${path.join(DIR, "rds-ca.pem")}`);
console.log("\nThis is the LIVE database. Keep this window open; Ctrl+C closes the tunnel.\n");

const child = spawn(
  "aws",
  [
    "ssm", "start-session",
    "--target", `ecs:${CLUSTER}_${taskId}_${runtimeId}`,
    "--document-name", "AWS-StartPortForwardingSessionToRemoteHost",
    "--parameters", JSON.stringify({ host: [endpoint], portNumber: [String(dbPort)], localPortNumber: [String(LOCAL_PORT)] }),
    "--region", REGION,
    "--profile", PROFILE,
  ],
  { stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 0));
