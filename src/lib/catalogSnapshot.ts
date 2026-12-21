/**
 * Server-side snapshot of what `/api/menu` + `/api/vendors` return, for pages
 * that render vendor/stall data — so they paint the real roster on the first
 * frame instead of an empty or fixture state that swaps a second later, and the
 * client skips those two fetches entirely.
 *
 * `cache()` dedupes within one request (both payloads share the same
 * `assembleMenuCategories()` read). Returns null if the DB is unavailable; the
 * client hooks then fetch as before.
 */
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { vendorListings } from "@/lib/data";
import {
  assembleMenuCategories,
  listLiveVendorListings,
  seedStallsHidden,
} from "@/lib/vendorMenus";
import { collectStalls, stallBriefsFor } from "@/lib/vendorStorefront";
import { forDataView, forDataViewCategories } from "@/lib/testDataServer";
import type { VendorsPayload } from "@/lib/useAllVendors";
import type { MenuCategory } from "@/lib/data";

export interface CatalogSnapshot {
  /** `/api/menu` → categories */
  categories: MenuCategory[];
  /** `/api/vendors` payload */
  vendors: VendorsPayload;
}

export const loadCatalogSnapshot = cache(
  async (): Promise<CatalogSnapshot | null> => {
    try {
      const [allVendors, allCategories, samplesHidden] = await Promise.all([
        listLiveVendorListings(),
        assembleMenuCategories(),
        seedStallsHidden(),
      ]);
      // Same Prod / Test view filter as /api/vendors and /api/menu.
      const vendors = await forDataView(allVendors, (t, v) => t.vendorId(v.id));
      const categories = await forDataViewCategories(allCategories);
      const stalls = stallBriefsFor(
        [...(samplesHidden ? [] : vendorListings), ...vendors],
        collectStalls(categories),
      );
      return { categories, vendors: { vendors, stalls, samplesHidden } };
    } catch (err) {
      // The Prod / Test view reads a cookie: let Next's "render this per
      // request" signal through instead of treating it as a DB failure.
      unstable_rethrow(err);
      console.error("Failed to load catalog snapshot", err);
      return null;
    }
  },
);
