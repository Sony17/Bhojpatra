import { dbDriver, pingDatabase } from "@/lib/store";
import { objectBackend } from "@/lib/objectStore";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — liveness + which backends this deployment uses.
 *
 * Load balancers / App Runner health checks can point here. The AWS migration
 * swarm (lane M4) reads `db` and `storage` to prove production runs on RDS +
 * S3 rather than Neon + Vercel Blob. Never returns hosts, URLs or secrets.
 */
export async function GET() {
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
