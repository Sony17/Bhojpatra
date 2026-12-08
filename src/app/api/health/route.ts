import { dbDriver, pingDatabase } from "@/lib/store";
import { objectBackend } from "@/lib/objectStore";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — liveness + which backends this deployment uses.
 *
 * The AWS migration swarm (lane M4) reads `db` and `storage` to prove
 * production runs on RDS + S3 rather than Neon + Vercel Blob. Never returns
 * hosts, URLs or secrets.
 *
 * GET /api/health?live=1 — liveness only (no database round trip). The ECS
 * load balancer checks this, so a short database blip does not make ECS kill
 * and replace every healthy app container.
 */
export async function GET(req: Request) {
  if (new URL(req.url).searchParams.has("live")) {
    return Response.json({ ok: true, live: true }, { headers: { "cache-control": "no-store" } });
  }
  // HOSTING is set explicitly on the AWS service; the others are inferred.
  const host =
    process.env.HOSTING?.trim() ||
    (process.env.VERCEL ? "vercel" : process.env.AWS_REGION ? "aws" : "other");
  let dbOk = false;
  let dbMs: number | null = null;
  try {
    dbMs = await pingDatabase();
    dbOk = true;
  } catch {
    dbOk = false;
  }
  return Response.json(
    {
      ok: dbOk,
      host,
      db: { driver: dbDriver(), ok: dbOk, ms: dbMs },
      storage: objectBackend(),
    },
    { status: dbOk ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
