// Server-side data for re-pricing an order (see `orderPricing` for the pure
// ladder). Everything here reads OUR copy of the catalogue — the live menu
// roster, the admin service packages, the caterer's public rates, the venue
// record, the sweet house's published boxes — never the client's.

import type { VendorTier } from "@/lib/admin/types";
import {
  assembleMenuCategories,
  findVendorById,
  publishedView,
  toPublicVendorProfile,
} from "@/lib/vendorMenus";
import { readServices } from "@/lib/stallOrderPricing";
import { bainaProductsFromVendorBoxes } from "@/lib/bainaBoxData";
import { createStore } from "@/lib/store";
import {
  isVenuePublic,
  publicSampleVenues,
  recordToBookable,
  type BookableVenue,
  type VenueRecord,
} from "@/lib/venues";
import type { FeastCatalog } from "@/lib/orderPricing";

/** The `?caterer=` vendor's own rates per band, exactly as the wizard reads
 *  them from `/api/vendors/[id]` (Silver = `priceFrom`, Gold = `goldRate`). */
export async function catererRatesFor(
  id: string,
): Promise<Partial<Record<VendorTier, number>>> {
  if (!id) return {};
  const record = await findVendorById(id);
  const profile = record ? toPublicVendorProfile(record, []) : null;
  if (!profile) return {};
  return {
    ...(profile.priceFrom ? { Silver: profile.priceFrom } : {}),
    ...(profile.goldRate ? { Gold: profile.goldRate } : {}),
  };
}

/** Everything a feast claim is priced against. */
export async function loadFeastCatalog(catererId: string): Promise<FeastCatalog> {
  const [categories, services, catererRates] = await Promise.all([
    assembleMenuCategories(),
    readServices(),
    catererRatesFor(catererId),
  ]);
  return { categories, services, catererRates };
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
