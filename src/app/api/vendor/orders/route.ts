import { requireRole } from "@/lib/auth";
import { createStore } from "@/lib/store";
import { findVendorByOwner } from "@/lib/vendorMenus";
import type { StoredOrder } from "@/app/api/bookings/route";
import { bucketVendorOrders, orderMatchesVendor, toVendorOrderSummary } from "@/lib/vendorOrders";
import { effectiveCommissionPercent, pendingPayoutFor } from "@/lib/settlements";
import { findApplicationForOwner } from "@/lib/vendorApplications";

export const dynamic = "force-dynamic";

const bookingStore = createStore<StoredOrder>({
  table: "bookings",
  idField: "id",
});

/**
 * GET /api/vendor/orders
 * Returns all bookings associated with the authenticated vendor,
 * categorized into pending and confirmed/upcoming pipelines.
 */
export async function GET() {
  const guard = await requireRole("vendor");
  if (guard instanceof Response) return guard;

  try {
    const vendor = await findVendorByOwner(guard.id);
    if (!vendor) {
      return Response.json({
        pending: [],
        confirmed: [],
        completed: [],
        cancelled: [],
        orders: [],
        pendingPayout: 0,
      });
    }

    // Only this vendor's orders leave Postgres (the id filter below still
    // runs, so the match rule stays orderMatchesVendor's).
    const allBookings = (
      await bookingStore.listWithItem("vendors", "id", vendor.id)
    ).reverse();
    // An order that's only an open checkout (nothing paid or reported yet)
    // isn't the vendor's business until the customer actually places it.
    const vendorBookings = allBookings.filter(
      (b) => !b.awaitingPayment && orderMatchesVendor(b, vendor),
    );
    const mapped = vendorBookings.map(toVendorOrderSummary);

    // Buckets follow the vendor's response, not `status` (which tracks payment:
    // Pending = advance not yet in, Confirmed = advance received).
    const { pending, confirmed, completed, cancelled } = bucketVendorOrders(mapped);

    // Settlements are paid per booking, not split between vendors, so only
    // bookings this vendor served alone count towards their payout.
    const [pendingPayout, commission] = await Promise.all([
      pendingPayoutFor(vendorBookings.filter((b) => b.vendors?.length === 1)),
      // The vendor's own Bhojpatra commission % (read-only on their
      // dashboard). Best-effort: unknown → omitted, never guessed.
      findApplicationForOwner(guard)
        .then((app) => effectiveCommissionPercent(app))
        .catch(() => null),
    ]);

    return Response.json({
      pending,
      confirmed,
      completed,
      cancelled,
      orders: mapped,
      pendingPayout,
      ...(commission ? { commissionPercent: commission.percent } : {}),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Failed to load vendor orders", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
