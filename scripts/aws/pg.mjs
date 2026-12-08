// Shared Postgres helpers for the AWS migration scripts (copy-db, copy-blobs).
// Same TLS rules as src/lib/store.ts: verify against the Amazon RDS CA bundle
// when DB_SSL_CA_FILE (or ~/.bhojpatra-aws/rds-ca.pem) exists, plain TLS
// verification otherwise (Neon's certificate is publicly trusted), no TLS for
// localhost.
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";

const LOCAL_CA = path.join(os.homedir(), ".bhojpatra-aws", "rds-ca.pem");

export function connect(url, label) {
  if (!url) throw new Error(`${label} connection string is missing.`);
  const host = /@([^/:?]+)/.exec(url)?.[1] ?? "";
  const local = /^(localhost|127\.0\.0\.1)$/.test(host);
  const caFile = process.env.DB_SSL_CA_FILE || (existsSync(LOCAL_CA) ? LOCAL_CA : "");
  const isRds = /\.rds\.amazonaws\.com$/i.test(host);
  if (isRds && !caFile) {
    throw new Error(
      `${label} is an RDS host but no CA bundle was found. Run:\n` +
        `  mkdir -p ~/.bhojpatra-aws && curl -so ~/.bhojpatra-aws/rds-ca.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem`,
    );
  }
  return new pg.Pool({
    connectionString: url.replace(/([?&])sslmode=[^&]*&?/i, "$1").replace(/[?&]$/, ""),
    ssl: local ? false : isRds ? { ca: readFileSync(caFile, "utf8"), rejectUnauthorized: true } : { rejectUnauthorized: true },
    max: 4,
  });
}

/** Host name only — safe to print (never the password). */
export const hostOf = (url) => /@([^/:?]+)/.exec(url || "")?.[1] ?? "(unset)";

export async function tables(pool) {
  const { rows } = await pool.query(
    `select table_name from information_schema.tables
      where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`,
  );
  return rows.map((r) => r.table_name);
}

export async function counts(pool, names) {
  const out = {};
  for (const t of names) {
    const { rows } = await pool.query(`select count(*)::int as n from "${t}"`);
    out[t] = rows[0].n;
  }
  return out;
}
