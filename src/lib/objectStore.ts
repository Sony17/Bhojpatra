/**
 * Object storage for uploaded bytes (vendor / venue / dish photos, review
 * photos, KYC documents, enquiry PDFs) — one place that knows WHERE the bytes
 * live, so the AWS migration is a config change instead of four code changes.
 *
 * Writes go to:
 *   1. Amazon S3 when `S3_BUCKET` is set (credentials from the standard AWS
 *      chain: the App Runner / ECS task role in production, `aws login` or
 *      AWS_* env locally). Region: `S3_REGION`, else `AWS_REGION`, else
 *      ap-south-1.
 *   2. otherwise Vercel Blob when `BLOB_READ_WRITE_TOKEN` holds a token
 *      (the pre-migration setup);
 *   3. otherwise nothing is configured and callers use their local-disk
 *      fallback (dev only).
 *
 * Every stored object is identified by the reference `putObject` returns, and
 * records keep it in their existing `blobUrl` field:
 *   - `s3://<bucket>/<key>`                      → read from S3
 *   - `https://….blob.vercel-storage.com/…`      → read from Vercel Blob
 * Reads dispatch on the reference, not on the current write target, so rows
 * written before the switch keep working until scripts/aws/copy-blobs.mjs has
 * copied them to S3 and rewritten their reference. Once no row points at
 * Vercel Blob any more, the Blob branch and the `@vercel/blob` dependency can
 * be deleted (migration step M6).
 *
 * Everything is private: S3 objects are never public; bytes are always served
 * back through the app's own same-origin `/api/...` routes.
 */
import { randomUUID } from "crypto";

const BLOB_TOKEN =
  (process.env.BLOB_READ_WRITE_TOKEN ?? "").match(/vercel_blob_rw_\S+/)?.[0] ??
  undefined;

const S3_BUCKET = (process.env.S3_BUCKET ?? "").trim() || undefined;
const S3_REGION =
  (process.env.S3_REGION ?? process.env.AWS_REGION ?? "").trim() || "ap-south-1";

export type ObjectBackend = "s3" | "vercel-blob" | "none";

/** Where NEW uploads are written. */
export function objectBackend(): ObjectBackend {
  if (S3_BUCKET) return "s3";
  if (BLOB_TOKEN) return "vercel-blob";
  return "none";
}

/** True when uploads have a real store (S3 or Blob) — false means callers
 *  should use their local-disk fallback. */
export function objectStoreConfigured(): boolean {
  return objectBackend() !== "none";
}

export function isS3Ref(ref: string): boolean {
  return ref.startsWith("s3://");
}

/** `s3://bucket/a/b.jpg` → { bucket, key }. */
export function parseS3Ref(ref: string): { bucket: string; key: string } | null {
  const m = /^s3:\/\/([^/]+)\/(.+)$/.exec(ref);
  return m ? { bucket: m[1], key: m[2] } : null;
}

// Lazily created so importing this module never needs AWS config (the build
// evaluates route modules) and the SDK only loads on the S3 path.
let s3Client: import("@aws-sdk/client-s3").S3Client | null = null;
async function s3() {
  const mod = await import("@aws-sdk/client-s3");
  if (!s3Client) s3Client = new mod.S3Client({ region: S3_REGION });
  return { client: s3Client, mod };
}

/** `vendor-photos/abc.jpg` → `vendor-photos/abc-<8 random hex>.jpg`, the same
 *  unguessable-suffix behaviour as Blob's `addRandomSuffix`. */
function withRandomSuffix(pathname: string): string {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 8);
  const dot = pathname.lastIndexOf(".");
  const slash = pathname.lastIndexOf("/");
  return dot > slash
    ? `${pathname.slice(0, dot)}-${suffix}${pathname.slice(dot)}`
    : `${pathname}-${suffix}`;
}

/** Store bytes privately. Returns the reference to record. Throws when no
 *  store is configured — check `objectStoreConfigured()` first. */
export async function putObject(
  pathname: string,
  bytes: Buffer,
  contentType: string,
): Promise<string> {
  const backend = objectBackend();
  if (backend === "s3") {
    const { client, mod } = await s3();
    const key = withRandomSuffix(pathname.replace(/^\/+/, ""));
    await client.send(
      new mod.PutObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
        Body: bytes,
        ContentType: contentType,
      }),
    );
    return `s3://${S3_BUCKET}/${key}`;
  }
  if (backend === "vercel-blob") {
    const { put } = await import("@vercel/blob");
    const { url } = await put(pathname, bytes, {
      access: "private",
      contentType,
      addRandomSuffix: true,
      token: BLOB_TOKEN,
    });
    return url;
  }
  throw new Error("No object store configured (set S3_BUCKET).");
}

/** Read an object back as a web stream, or null when it does not exist.
 *  Throws when the store itself is unreachable. */
export async function getObject(ref: string): Promise<ReadableStream | null> {
  const s3ref = parseS3Ref(ref);
  if (s3ref) {
    const { client, mod } = await s3();
    try {
      const out = await client.send(
        new mod.GetObjectCommand({ Bucket: s3ref.bucket, Key: s3ref.key }),
      );
      return out.Body ? out.Body.transformToWebStream() : null;
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === "NoSuchKey" || name === "NotFound") return null;
      throw err;
    }
  }
  const { get } = await import("@vercel/blob");
  const result = await get(ref, { access: "private", token: BLOB_TOKEN });
  return result ? result.stream : null;
}

/** Best-effort delete. */
export async function deleteObject(ref: string): Promise<void> {
  const s3ref = parseS3Ref(ref);
  if (s3ref) {
    const { client, mod } = await s3();
    await client
      .send(new mod.DeleteObjectCommand({ Bucket: s3ref.bucket, Key: s3ref.key }))
      .catch(() => {});
    return;
  }
  if (!BLOB_TOKEN) return;
  const { del } = await import("@vercel/blob");
  await del(ref, { token: BLOB_TOKEN }).catch(() => {});
}
