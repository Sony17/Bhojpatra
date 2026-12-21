import { requireRole } from "@/lib/auth";
import { adminWaitingCounts, type WaitingItem } from "@/lib/store";
import { dataViewIndex } from "@/lib/testDataServer";
import type { TestIndex } from "@/lib/testData";

/** Is this waiting item test data? Same rules as the console lists. */
function isTestItem(t: TestIndex, i: WaitingItem): boolean {
  switch (i.kind) {
    case "application":
      return t.application({ ownerUserId: i.userId, email: i.email });
    case "venue":
      return t.venue({ id: i.id, ownerCode: i.ownerCode });
    case "vendor":
      return t.vendor({ id: i.id, ownerUserId: i.userId, ownerEmail: i.email });
    case "ticket":
      return t.email(i.email) || t.bookingId(i.bookingId);
    default:
      return t.email(i.email);
  }
}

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
    // Badges follow the header's Prod / Test view, like the lists they lead to.
    const { view, index } = await dataViewIndex();
    const wantTest = view === "test";
    const counts = await adminWaitingCounts(
      {
        leads: isoOrNow(url.searchParams.get("leadsSince")),
        enquiries: isoOrNow(url.searchParams.get("enquiriesSince")),
      },
      (item) => (index ? isTestItem(index, item) === wantTest : !wantTest),
    );
    return Response.json(counts, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Failed to count waiting items", err);
    return Response.json(
      { error: "Couldn't load counts." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
