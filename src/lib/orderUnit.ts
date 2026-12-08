/**
 * The unit an order is priced in. Feasts bill per plate (headcount = guests);
 * a Baina (sweet box) order is placed with occasion "Baina Box" and stores its
 * box count in `guests` (see BainaBoxOrderPanel), so it bills per box. A venue
 * booking is priced by the spaces hired, not per head — its guest count is
 * only the headcount, so it carries no per-unit line at all. A vendor's own
 * service booked on its own bills per guest.
 */
export interface OrderUnit {
  /** Singular unit — "plate" / "box" / "booking". */
  unit: { en: string; hi: string };
  /** "Per plate" / "Per box". */
  per: { en: string; hi: string };
  /** What the `guests` count means — "Guests" / "Boxes". */
  count: { en: string; hi: string };
  /** Whether a "≈ ₹X / unit" line means anything for this order. */
  perUnit: boolean;
}

/** What an order sells — stored as `kind` on venue orders and on a vendor's
 *  own service booked on its own (and on their invoices). */
export type OrderKind = "venue" | "service";

/** How a standalone service order names what was booked ("Utsav Decor crew &
 *  setup") — the order's `service.name`, invoice package and receipts. */
export function serviceOrderName(vendorName: string): string {
  return `${vendorName.trim() || "Vendor"} crew & setup`;
}

export function isBainaOrder(occasion?: string | null): boolean {
  return /\bbaina\b/i.test(occasion ?? "");
}

const PLATE: OrderUnit = {
  unit: { en: "plate", hi: "प्लेट" },
  per: { en: "Per plate", hi: "प्रति प्लेट" },
  count: { en: "Guests", hi: "मेहमान" },
  perUnit: true,
};

const BOX: OrderUnit = {
  unit: { en: "box", hi: "बॉक्स" },
  per: { en: "Per box", hi: "प्रति बॉक्स" },
  count: { en: "Boxes", hi: "बॉक्स" },
  perUnit: true,
};

const VENUE: OrderUnit = {
  unit: { en: "booking", hi: "बुकिंग" },
  per: { en: "Venue booking", hi: "वेन्यू बुकिंग" },
  count: { en: "Guests", hi: "मेहमान" },
  perUnit: false,
};

/** A vendor's service, priced per guest on the guest band. */
const GUEST: OrderUnit = {
  unit: { en: "guest", hi: "मेहमान" },
  per: { en: "Per guest", hi: "प्रति मेहमान" },
  count: { en: "Guests", hi: "मेहमान" },
  perUnit: true,
};

export function orderUnit(occasion?: string | null, kind?: string | null): OrderUnit {
  if (kind === "venue") return VENUE;
  if (kind === "service") return GUEST;
  return isBainaOrder(occasion) ? BOX : PLATE;
}
