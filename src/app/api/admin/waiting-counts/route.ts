import { requireRole } from "@/lib/auth";
import { adminWaitingCounts } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Accept only a real ISO timestamp; anything else counts from "now" (0 new). */
function isoOrNow(value: string | null): string {
  if (value && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value) && !Number.isNaN(Date.parse(value))) {
    return value;
  }
  return new Date().toISOString();
}

// GET /api/admin/waiting-counts?leadsSince=<iso>&enquiriesSince=<iso>
// → counts behind the sidebar's Inbox / Approvals badges.
export async function GET(request: Request) {
  const guard = await requireRole("admin");
  if (guard instanceof Response) return guard;

  const url = new URL(request.url);
  try {
    const counts = await adminWaitingCounts({
      leads: isoOrNow(url.searchParams.get("leadsSince")),
      enquiries: isoOrNow(url.searchParams.get("enquiriesSince")),
    });
    return Response.json(counts, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Failed to count waiting items", err);
    return Response.json(
      { error: "Couldn't load counts." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
