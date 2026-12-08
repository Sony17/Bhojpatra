#!/usr/bin/env node
/**
 * Copy uploaded files from Vercel Blob to S3 and repoint the database rows.
 *
 *   DATABASE_URL=<the database the app will use — RDS after copy-db>   \
 *   BLOB_READ_WRITE_TOKEN=vercel_blob_rw_…  S3_BUCKET=bhojpatra-uploads-…  \
 *   AWS_REGION=ap-south-1                                                \
 *   node scripts/aws/copy-blobs.mjs           # DRY RUN: lists what would move
 *   node scripts/aws/copy-blobs.mjs --apply   # copy bytes, then rewrite blobUrl
 *
 * Rows that hold a file: vendor_photos (vendor/dish/gallery/venue photos and
 * enquiry PDFs), review_photos, kyc_documents. Each keeps its file reference in
 * data.blobUrl. For every row still pointing at *.blob.vercel-storage.com, the
 * bytes are read from the private Blob store, written to
 * s3://$S3_BUCKET/<same pathname>, and only then is the row's blobUrl replaced
 * with the s3:// reference. Re-running skips rows already on S3, so it is safe
 * to repeat; a row whose blob cannot be read is reported and left untouched.
 * The Blob store is never deleted from — that is a manual step at M6.
 */
import { get } from "@vercel/blob";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { connect, hostOf } from "./pg.mjs";

const APPLY = process.argv.includes("--apply");
const TABLES = ["vendor_photos", "review_photos", "kyc_documents"];
const token = (process.env.BLOB_READ_WRITE_TOKEN ?? "").match(/vercel_blob_rw_\S+/)?.[0];
const bucket = (process.env.S3_BUCKET ?? "").trim();
const region = process.env.S3_REGION || process.env.AWS_REGION || "ap-south-1";
if (!token) throw new Error("BLOB_READ_WRITE_TOKEN is required (read the old files).");
if (APPLY && !bucket) throw new Error("S3_BUCKET is required with --apply.");

const db = connect(process.env.DATABASE_URL, "DATABASE_URL");
const s3 = new S3Client({ region });
console.log(`Database: ${hostOf(process.env.DATABASE_URL)}\nBucket:   ${bucket || "(unset)"} (${region})\nMode:     ${APPLY ? "APPLY" : "DRY RUN"}\n`);

let moved = 0;
let failed = 0;
let pending = 0;
try {
  for (const table of TABLES) {
    const { rows } = await db
      .query(`select id, data->>'blobUrl' as url from "${table}" where data->>'blobUrl' like 'https://%blob.vercel-storage.com/%'`)
      .catch((err) => {
        if (/does not exist/.test(err.message)) return { rows: [] };
        throw err;
      });
    console.log(`${table}: ${rows.length} file(s) on Vercel Blob`);
    pending += rows.length;
    if (!APPLY) continue;
    for (const row of rows) {
      try {
        const key = decodeURIComponent(new URL(row.url).pathname.replace(/^\/+/, ""));
        const blob = await get(row.url, { access: "private", token });
        if (!blob) throw new Error("blob not found");
        const bytes = Buffer.from(await new Response(blob.stream).arrayBuffer());
        await s3.send(
          new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: blob.blob?.contentType || undefined }),
        );
        const ref = `s3://${bucket}/${key}`;
        await db.query(
          `update "${table}" set data = jsonb_set(data, '{blobUrl}', to_jsonb($2::text)) where id = $1 and data->>'blobUrl' = $3`,
          [row.id, ref, row.url],
        );
        moved++;
        console.log(`  ✓ ${row.id} → ${ref}`);
      } catch (err) {
        failed++;
        console.log(`  ✗ ${row.id}: ${err.message}`);
      }
    }
  }
} finally {
  await db.end().catch(() => {});
}
console.log(APPLY ? `\nMoved ${moved}, failed ${failed}.` : `\n${pending} file(s) would move. Re-run with --apply.`);
process.exit(failed ? 1 : 0);
