/**
 * Pure, client-safe vendor listing rules shared by the onboarding wizard (a
 * client component) and the server (`vendorMenus.ts`). No store / Node
 * imports here — `vendorMenus.ts` loads the database and must stay
 * type-only on the client.
 */

/** A Google Maps / Business profile https link, or undefined. */
export function cleanGooglePlaceUrl(v: unknown): string | undefined {
  if (typeof v !== "string" || !v.trim() || v.length > 500) return undefined;
  try {
    const u = new URL(v.trim());
    const host = u.hostname.toLowerCase();
    const google =
      host === "maps.app.goo.gl" ||
      host === "goo.gl" ||
      host === "g.page" ||
      /(^|\.)google\.(com|co\.in|in)$/.test(host);
    return u.protocol === "https:" && google && !u.username && !u.password
      ? u.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Service categories implied by data a vendor already has but never declared
 * as its own service (records from before Live Counters / Essentials could be
 * picked on their own). Onboarding adds these on load, so a stall-only vendor
 * with counters keeps them instead of losing them on their next save.
 */
export function impliedServiceCategories(
  r: { serviceCategories?: string[]; counters?: unknown[]; essentialService?: unknown },
): string[] {
  const declared = r.serviceCategories ?? [];
  if (!declared.length || declared.includes("full-catering")) return declared;
  const out = [...declared];
  if ((r.counters ?? []).length && !out.includes("live-stall")) out.push("live-stall");
  if (r.essentialService && !out.includes("essential")) out.push("essential");
  return out;
}

/** Service-package id for "this stall vendor's own crew & setup" in the
 *  Single Stall wizard — priced from the vendor's Event Essentials rate
 *  (`essentialService.perGuest`), re-priced the same way on the server. */
export const VENDOR_ESSENTIAL_SERVICE_ID = "vendor-essential";

/** The shape of a service package the wizards price (a subset of
 *  `ServicePackage` from `@/lib/data`, so this module stays import-free). */
export interface VendorEssentialPackage {
  id: string;
  badge: string;
  name: string;
  nameHi: string;
  subtitle: string;
  subtitleHi: string;
  icon: string;
  includes: string[];
  notIncluded: string[];
  bestFor: string[];
  priceMin: number;
  priceMax: number;
  perPlate: boolean;
  /** The vendor's own per-guest price per admin guest band, when set. */
  guestTiers?: { minGuests: number; maxGuests: number | null; price: number }[];
}

/**
 * A vendor's own Event Essentials offer as a bookable service package, or
 * null when it can't be booked at a fixed price (no offer, "Rate on request",
 * or ₹0 "included with feast" — the platform packages cover those).
 */
export function vendorEssentialPackage(
  vendorName: string,
  e:
    | {
        perGuest: number;
        includes: string[];
        onRequest?: boolean;
        guestTiers?: { minGuests: number; maxGuests: number | null; price: number }[];
      }
    | null
    | undefined,
): VendorEssentialPackage | null {
  if (!e || e.onRequest || !(e.perGuest > 0) || !e.includes.length) return null;
  const rate = Math.round(e.perGuest);
  return {
    id: VENDOR_ESSENTIAL_SERVICE_ID,
    badge: "From your caterer",
    name: `${vendorName} crew & setup`,
    nameHi: `${vendorName} स्टाफ और सेटअप`,
    subtitle: "Served by the same team as your stall",
    subtitleHi: "आपके स्टॉल की ही टीम द्वारा",
    icon: "chef",
    includes: e.includes,
    notIncluded: [],
    bestFor: [],
    priceMin: rate,
    priceMax: e.guestTiers?.length ? Math.max(rate, ...e.guestTiers.map((t) => t.price)) : rate,
    perPlate: true,
    // Priced per head-count band by lib/servicePricing (wizard AND server).
    ...(e.guestTiers?.length ? { guestTiers: e.guestTiers } : {}),
  };
}

/** The services that put food on a plate — any of these needs an FSSAI
 *  licence and a kitchen dietary declaration. Event Essentials (service crew,
 *  tableware) is the only non-food service. */
export const FOOD_SERVICE_IDS = ["full-catering", "single-stall", "live-stall", "baina-box"] as const;

/** True when the vendor's declared services include a food service. */
export function sellsFood(serviceCategories: readonly string[] | undefined): boolean {
  return (serviceCategories ?? []).some((id) => (FOOD_SERVICE_IDS as readonly string[]).includes(id));
}
