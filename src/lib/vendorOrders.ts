/**
 * Helper utilities for vendor order querying and matching.
 *
 * Bridges the central `bookings` store (`StoredOrder`) into vendor-scoped order
 * projections for the Vendor Dashboard Orders & Pipeline workflows.
 */
import type { BookingStatus } from "@/lib/data";
import type { InvoiceData } from "@/lib/invoice";
import type { LiveVendorRecord } from "@/lib/vendorMenus";
import type { StoredOrder } from "@/app/api/bookings/route";

export interface VendorOrderSummary {
  id: string;
  customer: string;
  phone: string;
  email?: string;
  occasion: string;
  date: string;
  eventDateISO?: string;
  mealTime?: string;
  eventTime?: string;
  foodPreference?: string;
  guests: number;
  vegGuests?: number;
  nonVegGuests?: number;
  city: string;
  venue?: string;
  amount: number;
  paid: number;
  paymentMethod: string;
  status: BookingStatus;
  createdAt: string;
  service?: { id: string; name: string; price: number };
  note?: string;
  receipt?: string;
  invoice?: InvoiceData;
  vendorAcknowledged?: boolean;
  acknowledgedAt?: string;
  vendorDeclined?: boolean;
  declinedAt?: string;
  vendorNotes?: string;
}

/**
 * Does a stored order belong to this live vendor? Matched on the vendor's own
 * id only: the booking wizards store each booked vendor as `{ id, name }`, and
 * a live vendor's catalogue id is its record id. Names are never used — a
 * business name is free text, so name matching would let a vendor who
 * registers under another caterer's name read that caterer's customers.
 */
export function orderMatchesVendor(
  order: StoredOrder,
  vendor: LiveVendorRecord,
): boolean {
  const vendorId = vendor?.id?.trim();
  if (!vendorId || !Array.isArray(order?.vendors)) return false;
  return order.vendors.some((v) => v?.id?.trim() === vendorId);
}

/** Map a stored order to the vendor order summary projection. */
export function toVendorOrderSummary(order: StoredOrder): VendorOrderSummary {
  return {
    id: order.id,
    customer: order.customer,
    phone: order.phone,
    email: order.email,
    occasion: order.occasion,
    date: order.date,
    eventDateISO: order.eventDateISO,
    mealTime: order.mealTime,
    eventTime: order.eventTime,
    foodPreference: order.foodPreference,
    guests: order.guests,
    vegGuests: order.vegGuests,
    nonVegGuests: order.nonVegGuests,
    city: order.city,
    venue: order.venue,
    amount: order.amount,
    paid: order.paid,
    paymentMethod: order.paymentMethod,
    status: order.status,
    createdAt: order.createdAt,
    service: order.service,
    note: order.note,
    receipt: order.receipt,
    invoice: order.invoice,
    vendorAcknowledged: order.vendorAcknowledged,
    acknowledgedAt: order.acknowledgedAt,
    vendorDeclined: order.vendorDeclined,
    declinedAt: order.declinedAt,
    vendorNotes: order.vendorNotes,
  };
}

/* ── Vendor pipeline buckets ─────────────────────────────────────────────── */

export interface VendorOrderBuckets {
  pending: VendorOrderSummary[];
  confirmed: VendorOrderSummary[];
  completed: VendorOrderSummary[];
  cancelled: VendorOrderSummary[];
}

/**
 * Bucket orders by the VENDOR'S response, not `status` (which tracks payment:
 * Pending = advance not yet in, Confirmed = advance received). Shared by
 * GET /api/vendor/orders and the dashboard's local update after accept /
 * decline, so the two can never disagree.
 */
export function bucketVendorOrders(list: readonly VendorOrderSummary[]): VendorOrderBuckets {
  const active = (o: VendorOrderSummary) =>
    (o.status === "Pending" || o.status === "Confirmed") && !o.vendorDeclined;
  return {
    pending: list.filter((o) => active(o) && !o.vendorAcknowledged),
    confirmed: list.filter((o) => active(o) && Boolean(o.vendorAcknowledged)),
    completed: list.filter((o) => o.status === "Completed"),
    cancelled: list.filter(
      (o) => o.status === "Cancelled" || (o.vendorDeclined && o.status !== "Completed"),
    ),
  };
}

/**
 * Re-bucket after the vendor answered one order: `updated` (the PATCH
 * response's `order`) replaces its old copy wherever it was, so the dashboard
 * moves it from "new request" to "confirmed" (or out, on decline) at once —
 * without waiting for a refetch.
 */
export function applyVendorOrderUpdate<T extends VendorOrderBuckets>(
  buckets: T,
  updated: VendorOrderSummary,
): T {
  const seen = new Set<string>();
  const all: VendorOrderSummary[] = [];
  for (const o of [...buckets.pending, ...buckets.confirmed, ...buckets.completed, ...(buckets.cancelled ?? [])]) {
    if (seen.has(o.id)) continue;
    seen.add(o.id);
    all.push(o.id === updated.id ? updated : o);
  }
  if (!seen.has(updated.id)) all.unshift(updated);
  return { ...buckets, ...bucketVendorOrders(all) };
}

/**
 * The vendor-side status label. Accept is flag-only: `status` stays Pending
 * until the customer's advance lands, so an accepted-but-unpaid order must not
 * read "Confirmed" while the customer still sees "Pending".
 */
export function vendorOrderStatusLabel(o: Pick<VendorOrderSummary, "status" | "vendorAcknowledged" | "vendorDeclined">): string {
  if (o.status === "Completed") return "Completed";
  if (o.status === "Cancelled") return "Cancelled";
  if (o.vendorDeclined) return "Declined";
  if (!o.vendorAcknowledged) return "Awaiting your confirmation";
  return o.status === "Confirmed" ? "Confirmed" : "Accepted · awaiting advance";
}

/* ── Kitchen brief (Review Order / Prep sheet) ───────────────────────────── */

export interface VendorOrderBriefLine {
  /** Item name without the rate suffix ("Mocktail & Juice Bar — QA Caterers"). */
  name: string;
  /** Unit rate (₹) when the line is per plate / per guest. */
  rate?: number;
  unit?: "plate" | "guest";
  /** Line total (₹). */
  total: number;
}

export interface VendorOrderBrief {
  /** What was booked: "Single Stall — Chaat", "Silver Feast"… */
  packageName: string;
  /** The package's own per-plate rate (₹), when the order says. */
  perPlate?: number;
  /** Dishes the customer picked, grouped as the order stores them. */
  menu: { heading: string; dishes: string[] }[];
  /** Per-plate / flat extras (counters, beverage bars, menu add-ons). */
  extras: VendorOrderBriefLine[];
  /** Feast-wide service packages (Essentials) — priced per guest or flat. */
  services: VendorOrderBriefLine[];
}

const RATE_RE = /^(.*?)\s*\(\s*(?:₹|Rs\.?\s?)\s*([\d,]+(?:\.\d+)?)\s*\/\s*(plate|guest)\s*[×x]\s*\d+\s*\)\s*$/i;

function parseLine(label: string, amount: number): VendorOrderBriefLine {
  const m = RATE_RE.exec(label.trim());
  if (!m) return { name: label.trim(), total: amount };
  return {
    name: m[1].trim(),
    rate: Number(m[2].replace(/,/g, "")),
    unit: m[3].toLowerCase() as "plate" | "guest",
    total: amount,
  };
}

/**
 * What the kitchen needs from an order, read from the itemised invoice the
 * booking wizards store on it. `order.service` is the Essentials package and
 * its `price` is that package's TOTAL for the event (rate × guests), never a
 * per-plate rate — it is reported under `services`, not as the package.
 */
export function vendorOrderBrief(
  o: Pick<VendorOrderSummary, "invoice" | "service" | "guests">,
): VendorOrderBrief {
  const inv = o.invoice;
  const lines = inv?.lines ?? [];
  const services: VendorOrderBriefLine[] = [];
  const extras: VendorOrderBriefLine[] = [];
  let base: VendorOrderBriefLine | undefined;
  lines.forEach((l, i) => {
    const label = String(l?.label ?? "");
    const amount = Number(l?.amount) || 0;
    if (/^service\s*[—-]/i.test(label)) {
      const p = parseLine(label.replace(/^service\s*[—-]\s*/i, ""), amount);
      services.push(p);
    } else if (/venue booking fee/i.test(label)) {
      // Venue fee isn't the kitchen's business.
    } else if (i === 0) {
      base = parseLine(label, amount);
    } else {
      extras.push(parseLine(label, amount));
    }
  });
  // An order without an itemised service line still names its package.
  if (!services.length && o.service?.name) {
    services.push({ name: o.service.name, total: Number(o.service.price) || 0 });
  }
  const menu = (inv?.menu ?? [])
    .map((g) => ({
      heading: String(g?.heading ?? ""),
      dishes: String(g?.items ?? "")
        .split(/\s*[,·]\s*/)
        .map((d) => d.trim())
        .filter(Boolean),
    }))
    .filter((g) => g.dishes.length);
  const pkgName = inv?.packageName && inv.packageName !== "-" ? inv.packageName : "";
  return {
    packageName: pkgName || base?.name || "",
    perPlate: base?.unit === "plate" ? base.rate : undefined,
    menu,
    extras,
    services,
  };
}
