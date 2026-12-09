import { requireRole } from "@/lib/auth";
import { getFastTrackFile, readFastTrackFileBytes } from "@/lib/vendorFastTrackFiles";

export const dynamic = "force-dynamic";

// GET /api/vendor/fast-track/file/[id] → an attachment from the no-login
// vendor form. Admin only (Vendor Approvals opens it from the application).
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;
  const { id } = await ctx.params;
  const rec = await getFastTrackFile(id);
  if (!rec) return Response.json({ error: "File not found." }, { status: 404 });
  const body = await readFastTrackFileBytes(rec);
  if (!body) return Response.json({ error: "File is no longer available." }, { status: 404 });
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": rec.mimeType,
      "Content-Disposition": `inline; filename="${rec.fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
