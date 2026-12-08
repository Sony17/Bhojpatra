#!/usr/bin/env node
/**
 * Copy every Bhojpatra table from the old database (Neon) to Amazon RDS.
 *
 *   SOURCE_DATABASE_URL=postgres://…neon.tech/…  \
 *   TARGET_DATABASE_URL=postgres://…rds.amazonaws.com/bhojpatra \
 *   node scripts/aws/copy-db.mjs            # DRY RUN: plan + row counts, writes nothing
 *   node scripts/aws/copy-db.mjs --apply    # create schema on target, copy rows, verify
 *   node scripts/aws/copy-db.mjs --apply --fresh   # empty target tables first (re-copy)
 *
 * - Schema: schema.sql is applied to the target (every statement is
 *   IF NOT EXISTS, so re-running is safe).
 * - Rows: copied table by table in batches of 500 via json_populate_recordset,
 *   so every column type round-trips without per-table code. Existing ids are
 *   skipped (ON CONFLICT DO NOTHING), which makes a second run a top-up — run it
 *   once early, then again inside the cutover freeze to pick up the last rows.
 * - Sequences (the `seq` ordering column) are moved past the copied max.
 * - Ends with a per-table count comparison; exit 1 if anything differs.
 * The source is only ever read.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connect, counts, hostOf, tables } from "./pg.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const APPLY = process.argv.includes("--apply");
const FRESH = process.argv.includes("--fresh");
const BATCH = 500;

const srcUrl = process.env.SOURCE_DATABASE_URL;
const dstUrl = process.env.TARGET_DATABASE_URL;
if (srcUrl && dstUrl && hostOf(srcUrl) === hostOf(dstUrl)) {
  console.error("SOURCE and TARGET are the same host — refusing.");
  process.exit(2);
}
const src = connect(srcUrl, "SOURCE_DATABASE_URL");
const dst = connect(dstUrl, "TARGET_DATABASE_URL");
console.log(`Source: ${hostOf(srcUrl)}\nTarget: ${hostOf(dstUrl)}\nMode:   ${APPLY ? (FRESH ? "APPLY (fresh)" : "APPLY (top-up)") : "DRY RUN"}\n`);

try {
  if (APPLY) {
    console.log("▸ Applying schema.sql to target…");
    await dst.query(readFileSync(path.join(ROOT, "schema.sql"), "utf8"));
  }
  const srcTables = await tables(src);
  const dstTables = new Set(await tables(dst));
  const missing = srcTables.filter((t) => !dstTables.has(t));
  const copyable = srcTables.filter((t) => dstTables.has(t));
  if (missing.length) {
    console.log(`! ${missing.length} source table(s) have no target table${APPLY ? "" : " yet (schema.sql is applied with --apply)"}: ${missing.join(", ")}`);
  }

  const before = await counts(src, srcTables);
  if (!APPLY) {
    for (const t of srcTables) console.log(`  ${t.padEnd(28)} ${String(before[t]).padStart(7)} rows${dstTables.has(t) ? "" : "  (no target table)"}`);
    console.log("\nDry run only. Re-run with --apply to copy.");
    process.exit(0);
  }
  if (missing.length) {
    console.error("Add the missing tables to schema.sql first, then re-run.");
    process.exit(1);
  }

  for (const t of copyable) {
    if (FRESH) await dst.query(`truncate "${t}"`);
    const { rows: pk } = await src.query(
      `select a.attname from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
        where i.indrelid = $1::regclass and i.indisprimary order by a.attnum`,
      [`public."${t}"`],
    );
    const order = pk.length ? pk.map((r) => `"${r.attname}"`).join(", ") : "1";
    let copied = 0;
    for (let offset = 0; ; offset += BATCH) {
      const { rows } = await src.query(`select * from "${t}" order by ${order} limit ${BATCH} offset ${offset}`);
      if (!rows.length) break;
      const res = await dst.query(
        `insert into "${t}" overriding system value select * from json_populate_recordset(null::"${t}", $1::json) on conflict do nothing`,
        [JSON.stringify(rows)],
      );
      copied += res.rowCount ?? 0;
      if (rows.length < BATCH) break;
    }
    // Move serial / identity sequences past the copied rows.
    const { rows: seqCols } = await dst.query(
      `select column_name, pg_get_serial_sequence($1, column_name) as seq
         from information_schema.columns where table_schema='public' and table_name=$2`,
      [`public."${t}"`, t],
    );
    for (const c of seqCols.filter((c) => c.seq)) {
      await dst.query(
        `select setval($1, coalesce((select max("${c.column_name}") from "${t}"), 0) + 1, false)`,
        [c.seq],
      );
    }
    console.log(`  ${t.padEnd(28)} +${copied} new rows`);
  }

  const srcAfter = await counts(src, copyable);
  const dstAfter = await counts(dst, copyable);
  const diff = copyable.filter((t) => srcAfter[t] !== dstAfter[t]);
  console.log("\nVerify (source → target):");
  for (const t of copyable) console.log(`  ${srcAfter[t] === dstAfter[t] ? "✓" : "✗"} ${t.padEnd(28)} ${srcAfter[t]} → ${dstAfter[t]}`);
  if (diff.length) {
    console.error(`\n${diff.length} table(s) differ. Rows written to the source during the copy are picked up by re-running (top-up).`);
    process.exit(1);
  }
  console.log("\nAll tables match.");
} finally {
  await src.end().catch(() => {});
  await dst.end().catch(() => {});
}
