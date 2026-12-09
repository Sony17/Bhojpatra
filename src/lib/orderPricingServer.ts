// Server-side data for re-pricing an order (see `orderPricing` for the pure
// ladder). Everything here reads OUR copy of the catalogue — the live menu
// roster, the admin service packages, the caterer's public rates, the venue
// record, the sweet house's published boxes — never the client's.

import type { VendorTier } from "@/lib/admin/types";
import {
  assembleMenuCategories,
  effectiveGstRateOf,
  findVendorById,
  publishedView,
  sellerDetailsOf,
  toPublicVendorProfile,
  type LiveVendorRecord,
} from "@/lib/vendorMenus";
import { readVendorApplications } from "@/lib/vendorApplications";
import { essentialsGuestBands } from "@/lib/servicePricing";
import type { SellerDetails } from "@/lib/sellerDetails";
import { readServices } from "@/lib/stallOrderPricing";
import { vendorEssentialPackage } from "@/lib/vendorListingRules";
import { bainaProductsFromVendorBoxes } from "@/lib/bainaBoxData";
import { createStore } from "@/lib/store";
import {
  isVenuePublic,
  publicSampleVenues,
  recordToBookable,
  type BookableVenue,
  type VenueRecord,
} from "@/lib/venues";
import {
  serviceBandTable,
  serviceNoticeDays,
  type FeastCatalog,
  type ServiceVendorBrief,
} from "@/lib/orderPricing";

/** The `?caterer=` vendor's public profile — the same one `/api/vendors/[id]`
 *  serves the wizard. Null when there is no caterer or no public profile. */
async function catererProfile(id: string) {
  if (!id) return null;
  const record = await findVendorById(id);
  return record ? toPublicVendorProfile(record, []) : null;
}

type CatererProfile = Awaited<ReturnType<typeof catererProfile>>;

function ratesOf(profile: CatererProfile): Partial<Record<VendorTier, number>> {
  if (!profile) return {};
  return {
    ...(profile.priceFrom ? { Silver: profile.priceFrom } : {}),
    ...(profile.goldRate ? { Gold: profile.goldRate } : {}),
  };
}

/** The `?caterer=` vendor's own rates per band, exactly as the wizard reads
 *  them from `/api/vendors/[id]` (Silver = `priceFrom`, Gold = `goldRate`). */
export async function catererRatesFor(
  id: string,
): Promise<Partial<Record<VendorTier, number>>> {
  return ratesOf(await catererProfile(id));
}

/** Everything a feast claim is priced against. A feast booked from a
 *  caterer's page may also pick that caterer's own crew & setup package
 *  (`vendor-essential`), offered ahead of the admin packages as the wizard
 *  shows them. */
export async function loadFeastCatalog(catererId: string): Promise<FeastCatalog> {
  const [categories, services, profile] = await Promise.all([
    assembleMenuCategories(),
    readServices(),
    catererProfile(catererId),
  ]);
  const crew = profile ? vendorEssentialPackage(profile.business, profile.essentialService) : null;
  return {
    categories,
    services: crew ? [crew, ...services] : services,
    catererRates: ratesOf(profile),
  };
}

const venueStore = createStore<VenueRecord>({ table: "venues", idField: "id" });

/** A venue as its public page books it: an owner record that is live
 *  (approved, not deleted), else the public sample seed. Null when neither. */
export async function resolveBookableVenue(id: string): Promise<BookableVenue | null> {
  if (!id) return null;
  const record = await venueStore.get(id).catch(() => null);
  if (record && isVenuePublic(record)) return recordToBookable(record);
  return publicSampleVenues.find((v) => v.id === id) ?? null;
}

/** The sweet house's published box sizes → price, or null when the vendor
 *  isn't on the published roster at all. */
export async function bainaPricesFor(
  vendorId: string,
): Promise<Map<string, number> | null> {
  const record = vendorId ? await findVendorById(vendorId) : null;
  const view = record ? publishedView(record) : null;
  if (!view) return null;
  return new Map(
    bainaProductsFromVendorBoxes(view.bainaBoxes ?? []).map((p) => [p.id, p.price]),
  );
}

/** A vendor's own service as the standalone service flow books it — read
 *  from the customer-visible profile (published view only), priced on the
 *  admin's Essentials guest bands, with the vendor's effective GST rate (No
 *  GST until their GSTIN is verified) — plus the live record's calendar for
 *  the booking POST's slot checks. Null when the vendor isn't public. */
export async function loadServiceVendor(id: string): Promise<{
  brief: ServiceVendorBrief;
  record: LiveVendorRecord;
  seller?: SellerDetails;
} | null> {
  if (!id) return null;
  const record = await findVendorById(id);
  const profile = record ? toPublicVendorProfile(record, []) : null;
  if (!record || !profile) return null;
  const [services, apps] = await Promise.all([
    readServices(),
    readVendorApplications().catch(() => []),
  ]);
  const essential = profile.essentialService;
  const brief: ServiceVendorBrief = {
    id: profile.id,
    business: profile.business,
    city: profile.city,
    ...(profile.logo || profile.image ? { image: profile.logo || profile.image } : {}),
    includes: essential?.includes ?? [],
    table: serviceBandTable(essential, essentialsGuestBands(services)),
    gstRate: effectiveGstRateOf(apps, record),
    noticeDays: serviceNoticeDays(profile.leadHours),
    ...(profile.minPax ? { minPax: profile.minPax } : {}),
  };
  const seller = sellerDetailsOf(apps, record);
  return { brief, record, ...(seller ? { seller } : {}) };
}
