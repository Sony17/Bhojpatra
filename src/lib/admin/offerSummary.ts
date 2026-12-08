/**
 * Compact review summary of a vendor's saved (current, possibly pending)
 * listing for the Vendor Approvals console (GET /api/vendors/applications).
 *
 * Two traps this keeps out of the admin's view:
 *   • Single Stall dishes are MIRRORED into `menu[]` (under the stall's booking
 *     course, `stallMenuId`) so the stall wizard can sell them. Listing every
 *     `menu[]` section as "Feast menu" put a Chaat stall's dish under FEAST
 *     MENU. Feast courses and stall menus are split here; stall menus come from
 *     `stallConfig.menus`, their own source.
 *   • `counters[]` holds live counters AND Feast Extras (mocktail bar…). The
 *     count shown is live counters only (`liveCounters`), the same rule the
 *     vendor dashboard / onboarding review use.
 *
 * Pure (no I/O) so it is unit-tested in `offerSummary.test.ts`.
 */
import { cateringCategories, menuCategories, vendorOfferings } from "@/lib/data";
import { PLATFORM_STALL_CATEGORIES, stallMenuId } from "@/lib/stallTypes";
import { offersFeast } from "@/lib/tiers";
import { feastExtraCounters, liveCounters } from "@/lib/vendorCounterKinds";
import type { LiveVendorRecord } from "@/lib/vendorMenus";
import type { VendorOfferSummary } from "@/lib/admin/types";

const SERVICE_NAME = new Map(cateringCategories.map((c) => [c.id, c.name]));
const COURSE_NAME = new Map(menuCategories.map((c) => [c.id, c.name]));
const STALL_NAME = new Map(PLATFORM_STALL_CATEGORIES.map((c) => [c.id, c.name]));
const OFFERING_NAME = new Map(vendorOfferings.map((o) => [o.id, o.name]));

/** The five plated courses a Feast menu is built from (same list the vendor
 *  dashboard counts Feast dishes over). */
export const FEAST_COURSE_IDS: readonly string[] = ["welcome", "starters", "main", "breads", "sweets"];

/** Menu course ids that only exist because a Single Stall mirrors its dishes
 *  there — not Feast courses. A plated Feast course is never one, even if a
 *  stall happens to publish into the same id. */
export function stallMirrorCourseIds(
  v: Pick<LiveVendorRecord, "stallConfig">,
): Set<string> {
  const ids = new Set((v.stallConfig?.categories ?? []).map(stallMenuId));
  for (const c of FEAST_COURSE_IDS) ids.delete(c);
  return ids;
}

type SummaryInput = Pick<
  LiveVendorRecord,
  | "id"
  | "serviceCategories"
  | "priceFrom"
  | "dietaryOffering"
  | "serviceCities"
  | "city"
  | "menu"
  | "stallConfig"
  | "bainaBoxes"
  | "counters"
  | "goldRate"
  | "logo"
  | "googleRating"
  | "googleReviews"
  | "googlePlaceUrl"
  | "essentialService"
  | "stallNoticeDays"
  | "moderation"
  | "gstRate"
>;

export function buildOfferSummary(
  v: SummaryInput,
  gstRateBilled: number,
  app?: { serviceCities?: string[]; city?: string },
): VendorOfferSummary {
  // Where they serve: the listing's own cities, else what the application
  // declared, else their home city — never a bare dash.
  const serviceCities = v.serviceCities?.length
    ? v.serviceCities
    : app?.serviceCities?.length
      ? app.serviceCities
      : [v.city || app?.city || ""].filter(Boolean);
  const mirrors = stallMirrorCourseIds(v);
  // A vendor who declared offerings and left Full Catering out has no Feast
  // courses at all — whatever sits in menu[] is their stalls'.
  const feast = offersFeast(v.serviceCategories);
  const stallMenus = v.stallConfig?.menus ?? {};
  return {
    vendorId: v.id,
    services: (v.serviceCategories ?? []).map((id) => SERVICE_NAME.get(id) ?? id),
    priceFrom: v.priceFrom,
    ...(v.dietaryOffering ? { dietaryOffering: v.dietaryOffering } : {}),
    serviceCities,
    courses: feast
      ? (v.menu ?? [])
          .filter((s) => !s.hidden && s.items.length && !mirrors.has(s.categoryId))
          .map((s) => ({
            name: COURSE_NAME.get(s.categoryId) ?? s.categoryId,
            dishes: s.items.length,
            perPlate: s.perPlate,
          }))
      : [],
    stalls: (v.stallConfig?.categories ?? []).map((c) => {
      const pricing = v.stallConfig?.categoryPricing?.[c];
      const dishes = stallMenus[c] ?? [];
      return {
        name: STALL_NAME.get(c) ?? c,
        dishes: dishes.length,
        ...(dishes.length ? { dishNames: dishes.map((d) => d.name) } : {}),
        ...(pricing?.fixedPerPlate ? { perPlate: pricing.fixedPerPlate } : {}),
        ...(pricing?.minPaxGuarantee ? { minPax: pricing.minPaxGuarantee } : {}),
      };
    }),
    bainaBoxes: (v.bainaBoxes ?? []).map((b) => ({
      name: b.sizeLabel ? `${b.name} (${b.sizeLabel})` : b.name,
      price: b.price,
    })),
    counters: liveCounters(v.counters).length,
    feastExtras: feastExtraCounters(v.counters).map((c) => c.name || OFFERING_NAME.get(c.id) || c.id),
    ...(v.goldRate ? { goldRate: v.goldRate } : {}),
    ...(v.logo ? { logo: v.logo } : {}),
    ...(v.googleRating ? { googleRating: v.googleRating } : {}),
    ...(v.googleReviews !== undefined ? { googleReviews: v.googleReviews } : {}),
    ...(v.googlePlaceUrl ? { googlePlaceUrl: v.googlePlaceUrl } : {}),
    ...(v.essentialService
      ? {
          essentials: {
            includes: v.essentialService.includes,
            pricing:
              v.essentialService.perGuest > 0
                ? `₹${v.essentialService.perGuest} / guest`
                : v.essentialService.onRequest
                  ? "Rate on request"
                  : "Included with feast",
          },
        }
      : {}),
    ...(v.stallNoticeDays != null ? { stallNoticeDays: v.stallNoticeDays } : {}),
    moderation: v.moderation ?? "Pending",
    ...(v.gstRate !== undefined ? { gstRatePicked: v.gstRate } : {}),
    gstRateBilled,
  };
}
