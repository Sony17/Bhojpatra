// Order pricing shared by the booking UIs and `POST /api/bookings`.
//
// The server never stores a client's `amount` on trust: every order type is
// re-priced here from the same inputs the customer's screen used —
//   • a fixed-tier feast (Silver / Gold / Platinum) from its package base, the
//     band rate of each vendor billed on a course (or a single caterer's own
//     tier rate), add-on counters, the service package, the venue fee, a
//     coupon / referral discount and GST at the highest vendor rate,
//   • a venue booking from the venue's own space prices × units + 18% GST,
//   • a Baina Box order from the sweet house's published box prices × qty.
// (Single Stall orders have their own module, `stallOrderPricing`, built on the
// same `computeOrderTotals` ladder.)
//
// This module is pure — no database — so the wizard runs the very same
// functions to show its totals, and the server runs them against what it read
// from Postgres. The two can then only disagree when the request was tampered
// with or a price changed under the guest.

import {
  addOns as addOnCatalog,
  packageBasePerPlate,
  packageCategories,
  packages,
  vendorListings,
  type AddOn,
  type MenuCategory,
  type ServicePackage,
} from "@/lib/data";
import type { VendorTier } from "@/lib/admin/types";
import { tierRate } from "@/lib/tiers";
import {
  computeOrderTotals,
  DEFAULT_VENDOR_GST_RATE,
  MAX_GUESTS,
  MIN_GUESTS,
  type OrderTotals,
  type VendorGstRate,
} from "@/lib/bookingPricing";
import { serviceTotal as serviceChargeFor } from "@/lib/servicePricing";
import {
  venueGuestRange,
  venueQuote,
  venueSpaceOptions,
  VENUE_GST_RATE,
  type BookableVenue,
} from "@/lib/venues";

/** Rupee tolerance between a client's total and the server's — rounding only. */
export const PRICE_TOLERANCE = 1;

/** The customer-facing rejection for a total that doesn't re-price. */
export const PRICE_CHANGED_MESSAGE =
  "Price changed — please review your booking again.";

/** True when the client's figure is the server's total, give or take rounding. */
export function amountMatches(claimed: number, server: number): boolean {
  return (
    Number.isFinite(claimed) &&
    Math.abs(Math.round(claimed) - Math.round(server)) <= PRICE_TOLERANCE
  );
}

/* ── Fixed-tier feast ─────────────────────────────────────────────────── */

export type FixedTierId = "silver" | "gold" | "platinum";

/** The vendor band each fixed package bills its caterers at. */
export const TIER_BAND: Record<FixedTierId, VendorTier> = {
  silver: "Silver",
  gold: "Gold",
  platinum: "Platinum",
};

export function isFixedTier(id: unknown): id is FixedTierId {
  return id === "silver" || id === "gold" || id === "platinum";
}

/** A package's guest range — Silver 50–300, Gold 150–10k, Platinum 50–50k. */
export function packageGuestRange(packageId: string): [number, number] {
  const p = packages.find((x) => x.id === packageId);
  return [p?.minPax ?? MIN_GUESTS, p?.maxPax ?? MAX_GUESTS];
}

/** What the feast wizard billed — sent alongside its total on the order POST. */
export interface FeastPricingClaim {
  packageId: FixedTierId;
  /** course id → the vendor ids billed on it (the wizard's `vendorsFor`). */
  courses: Record<string, string[]>;
  /** add-on id → the vendor ids cooking it. */
  addOns: Record<string, string[]>;
  serviceId: string;
  /** The `?caterer=` vendor whose own tier rate applies while every course is
   *  theirs alone. Empty when the feast wasn't booked from a caterer's page. */
  catererId: string;
  /** Venue booking fee quoted on the venue's page. Only ever adds to the bill,
   *  so it is taken as claimed (clamped to ≥ 0) — as on a Single Stall order. */
  venueFee: number;
  couponCode: string;
}

const strings = (v: unknown, max = 50): string[] =>
  Array.isArray(v)
    ? Array.from(
        new Set(v.filter((x): x is string => typeof x === "string" && !!x.trim())),
      ).slice(0, max)
    : [];

function idMap(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 50)) {
    const ids = strings(v);
    if (ids.length) out[k] = ids;
  }
  return out;
}

/** Narrow an untrusted body field to a feast claim, or null when it isn't one. */
export function parseFeastPricingClaim(raw: unknown): FeastPricingClaim | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isFixedTier(r.packageId)) return null;
  const fee = Number(r.venueFee);
  return {
    packageId: r.packageId,
    courses: idMap(r.courses),
    addOns: idMap(r.addOns),
    serviceId: typeof r.serviceId === "string" ? r.serviceId.trim() : "",
    catererId: typeof r.catererId === "string" ? r.catererId.trim() : "",
    venueFee: Number.isFinite(fee) && fee > 0 ? Math.round(fee) : 0,
    couponCode: typeof r.couponCode === "string" ? r.couponCode.trim() : "",
  };
}

/** One course as billed: the vendors on it, each at their band rate. */
export interface BilledCourse {
  vendors: { id: string; perPlate: number }[];
}

/**
 * The feast's per-plate: the package base plus each billed course vendor's
 * band uplift — or, when a `?caterer=` vendor serves every filled course alone
 * and has a rate for this band, that caterer's own all-in rate instead.
 */
export function feastPerPlate(input: {
  packageId: string;
  courses: BilledCourse[];
  catererId?: string;
  catererRate?: number;
}): { basePerPlate: number; menuAddTotal: number; perPlate: number; catererOnly: boolean } {
  const { packageId, courses, catererId, catererRate = 0 } = input;
  const catererOnly =
    !!catererId &&
    catererRate > 0 &&
    courses.some((c) => c.vendors.length > 0) &&
    courses.every(
      (c) =>
        c.vendors.length === 0 ||
        (c.vendors.length === 1 && c.vendors[0].id === catererId),
    );
  const basePerPlate = catererOnly ? catererRate : (packageBasePerPlate[packageId] ?? 0);
  const menuAddTotal = catererOnly
    ? 0
    : courses.reduce(
        (sum, c) => sum + c.vendors.reduce((s, v) => s + v.perPlate, 0),
        0,
      );
  return { basePerPlate, menuAddTotal, perPlate: basePerPlate + menuAddTotal, catererOnly };
}

/** Selected add-on counters: per-plate ones scale with the head-count. */
export function addOnsTotalFor(
  addOnIds: readonly string[],
  guests: number,
  catalog: readonly AddOn[] = addOnCatalog,
): number {
  return catalog
    .filter((a) => addOnIds.includes(a.id))
    .reduce((sum, a) => sum + (a.perPlate ? a.price * guests : a.price), 0);
}

/** GST on a multi-vendor feast: the HIGHEST rate among the vendors on it that
 *  published one — never under-collecting. None known → the platform default. */
export function feastGstRate(
  vendorIds: readonly string[],
  rateById: ReadonlyMap<string, VendorGstRate>,
): VendorGstRate {
  const rates = vendorIds.flatMap((id) => {
    const r = rateById.get(id);
    return r === undefined ? [] : [r];
  });
  return rates.length ? (Math.max(...rates) as VendorGstRate) : DEFAULT_VENDOR_GST_RATE;
}

/** Every menu vendor's GST rate, from the live roster (`/api/menu`). */
export function gstRatesFromMenu(
  categories: readonly MenuCategory[],
): Map<string, VendorGstRate> {
  return new Map(
    categories.flatMap((c) =>
      c.vendors.map((v) => [v.id, v.gstRate ?? DEFAULT_VENDOR_GST_RATE] as const),
    ),
  );
}

export interface FeastQuote extends OrderTotals {
  perPlate: number;
  subtotal: number;
  addOnsTotal: number;
  serviceTotal: number;
  foodGstRate: VendorGstRate;
  catererOnly: boolean;
}

/** The whole feast ladder — what the wizard shows and the server charges. */
export function quoteFeast(input: {
  packageId: string;
  guests: number;
  courses: BilledCourse[];
  catererId?: string;
  catererRate?: number;
  addOnIds: readonly string[];
  /** Every vendor on the order (course + counter) — for the GST rate. */
  vendorIds: readonly string[];
  gstRates: ReadonlyMap<string, VendorGstRate>;
  serviceTotal: number;
  venueFee: number;
  coupon?: { percent: number; cap: number } | null;
  referralPercent?: number;
}): FeastQuote {
  const menu = feastPerPlate(input);
  const subtotal = menu.perPlate * input.guests;
  const addOnsTotal = addOnsTotalFor(input.addOnIds, input.guests);
  const foodGstRate = feastGstRate(input.vendorIds, input.gstRates);
  const totals = computeOrderTotals({
    subtotal,
    addOnsTotal,
    venueFee: input.venueFee,
    serviceTotal: input.serviceTotal,
    coupon: input.coupon ?? null,
    referralPercent: input.referralPercent ?? 0,
    foodGstRate,
  });
  return {
    ...totals,
    perPlate: menu.perPlate,
    subtotal,
    addOnsTotal,
    serviceTotal: input.serviceTotal,
    foodGstRate,
    catererOnly: menu.catererOnly,
  };
}

/** What the server read to re-price a feast claim. */
export interface FeastCatalog {
  /** The live booking roster — `assembleMenuCategories()`, as `/api/menu`. */
  categories: readonly MenuCategory[];
  /** Admin service packages (the `services` singleton, or the seed). */
  services: readonly ServicePackage[];
  /** The claimed caterer's own rates per band (`priceFrom` = Silver,
   *  `goldRate` = Gold), from their public profile. Absent = none. */
  catererRates?: Partial<Record<VendorTier, number>>;
}

export type FeastPricingResult =
  | { ok: true; quote: FeastQuote; vendorIds: string[] }
  | { ok: false; reason: string };

/**
 * Re-price a feast claim from the server's own catalogue. Fails (with a
 * reason for the log) when the claim names a course the package doesn't
 * have, a vendor that isn't on that course's roster, an unknown counter or an
 * unknown service package — any of which means the screen it came from is
 * stale or the request was doctored.
 */
export function priceFeastClaim(
  claim: FeastPricingClaim,
  guests: number,
  catalog: FeastCatalog,
  discounts: { coupon?: { percent: number; cap: number } | null; referralPercent?: number } = {},
): FeastPricingResult {
  const band = TIER_BAND[claim.packageId];
  const allowed = packageCategories[claim.packageId] ?? [];
  const courses: BilledCourse[] = [];
  const vendorIds: string[] = [];
  for (const [catId, ids] of Object.entries(claim.courses)) {
    if (!allowed.includes(catId)) return { ok: false, reason: `course ${catId} not on ${claim.packageId}` };
    const cat = catalog.categories.find((c) => c.id === catId);
    if (!cat) return { ok: false, reason: `course ${catId} not on the roster` };
    const vendors: BilledCourse["vendors"] = [];
    for (const id of ids) {
      const v = cat.vendors.find((x) => x.id === id);
      if (!v) return { ok: false, reason: `vendor ${id} not on course ${catId}` };
      vendors.push({ id, perPlate: tierRate(v, band) });
      vendorIds.push(id);
    }
    courses.push({ vendors });
  }

  const addOnIds = Object.keys(claim.addOns);
  for (const id of addOnIds) {
    if (!addOnCatalog.some((a) => a.id === id)) return { ok: false, reason: `unknown add-on ${id}` };
    for (const vId of claim.addOns[id]) {
      if (!vendorListings.some((l) => l.id === vId)) {
        return { ok: false, reason: `unknown counter vendor ${vId}` };
      }
      vendorIds.push(vId);
    }
  }

  let serviceTotal = 0;
  if (claim.serviceId) {
    const svc = catalog.services.find((s) => s.id === claim.serviceId);
    if (!svc) return { ok: false, reason: `unknown service ${claim.serviceId}` };
    serviceTotal = serviceChargeFor(svc, guests);
  }

  const catererRate = claim.catererId ? (catalog.catererRates?.[band] ?? 0) : 0;
  const uniqueIds = Array.from(new Set(vendorIds));
  const quote = quoteFeast({
    packageId: claim.packageId,
    guests,
    courses,
    catererId: claim.catererId || undefined,
    catererRate,
    addOnIds,
    vendorIds: uniqueIds,
    gstRates: gstRatesFromMenu(catalog.categories),
    serviceTotal,
    venueFee: claim.venueFee,
    coupon: discounts.coupon ?? null,
    referralPercent: discounts.referralPercent ?? 0,
  });
  return { ok: true, quote, vendorIds: uniqueIds };
}

/**
 * The least a fixed-tier order can legitimately cost when it arrives WITHOUT a
 * pricing claim (the mobile app, which bills the package alone): the package
 * base × guests, less any referral discount, plus GST at the named caterer's
 * rate (or the platform default). Such an order is stored at no less than this.
 */
export function feastPackageFloor(input: {
  packageId: FixedTierId;
  guests: number;
  vendorIds: readonly string[];
  gstRates: ReadonlyMap<string, VendorGstRate>;
  referralPercent?: number;
}): FeastQuote {
  return quoteFeast({
    packageId: input.packageId,
    guests: input.guests,
    courses: [],
    addOnIds: [],
    vendorIds: input.vendorIds,
    gstRates: input.gstRates,
    serviceTotal: 0,
    venueFee: 0,
    referralPercent: input.referralPercent ?? 0,
  });
}

/* ── Venue ────────────────────────────────────────────────────────────── */

/** What the venue page billed: the space instances picked + guest rooms. */
export interface VenuePricingClaim {
  spaceIds: string[];
  roomCount: number;
}

export function parseVenuePricingClaim(raw: unknown): VenuePricingClaim | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const rooms = Math.round(Number(r.roomCount));
  return {
    spaceIds: strings(r.spaceIds, 20),
    roomCount: Number.isFinite(rooms) && rooms > 0 ? rooms : 0,
  };
}

export type VenuePricingResult =
  | { ok: true; subtotal: number; gst: number; total: number }
  | { ok: false; reason: string };

/** A venue booking's total: the picked spaces' fees (+ rooms × nightly rate,
 *  capped at the venue's inventory) and 18% GST — `venueQuote`, as the page. */
export function priceVenueClaim(
  venue: BookableVenue,
  claim: VenuePricingClaim,
): VenuePricingResult {
  const spaces = venueSpaceOptions(venue);
  for (const id of claim.spaceIds) {
    if (!spaces.some((s) => s.id === id && !s.subject)) {
      return { ok: false, reason: `unknown space ${id}` };
    }
  }
  const subtotal = venueQuote(spaces, claim.spaceIds, claim.roomCount);
  if (subtotal <= 0) return { ok: false, reason: "nothing booked" };
  const gst = subtotal * VENUE_GST_RATE;
  return { ok: true, subtotal, gst, total: Math.round(subtotal + gst) };
}

/** The venue's own guest range, from its capacity line ("200 – 800"). */
export function venueGuestBounds(venue: BookableVenue): [number, number] | null {
  return venueGuestRange(venue.capacity);
}

/* ── Baina Box ────────────────────────────────────────────────────────── */

export type BainaPricingResult =
  | { ok: true; total: number }
  | { ok: false; reason: "empty" | "unknown-box" | "bad-qty" };

/** A Baina Box order's total: every line names one of the sweet house's box
 *  sizes (`bainaProductsFromVendorBoxes` ids) with a quantity of 1–200. */
export function priceBainaLines(
  prices: ReadonlyMap<string, number>,
  lines: unknown,
): BainaPricingResult {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 100) {
    return { ok: false, reason: "empty" };
  }
  let total = 0;
  for (const raw of lines) {
    const line = (raw ?? {}) as { id?: unknown; qty?: unknown };
    const price = typeof line.id === "string" ? prices.get(line.id) : undefined;
    if (price === undefined) return { ok: false, reason: "unknown-box" };
    const qty = Number(line.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 200) return { ok: false, reason: "bad-qty" };
    total += price * qty;
  }
  return { ok: true, total };
}
