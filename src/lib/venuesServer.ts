/**
 * Server-side reads of owner-registered venues — shared by `/api/venues` and
 * the /venues page, which renders the live catalogue on its first frame
 * instead of the static seed swapping to it after a client fetch.
 */
import { unstable_rethrow } from "next/navigation";
import { createStore, venueSitemapRows } from "@/lib/store";
import { publicVenueSitemapEntries, type VenueSitemapEntry } from "@/lib/seo";
import {
  sanitizeVenueImage,
  isServableVenueImage,
  isVenuePublic,
  type VenueRecord,
} from "@/lib/venues";
import { testIndex, forDataView } from "@/lib/testDataServer";

const store = createStore<VenueRecord>({
  table: "venues",
  idField: "id",
});

/** Every non-deleted venue, images sanitised so a stored non-servable URL can
 *  never reach `next/image` and crash the page. */
export async function listVenueRecords(): Promise<VenueRecord[]> {
  return (await store.list())
    .filter((v) => !v.deleted)
    .map((v) => ({
      ...v,
      image: sanitizeVenueImage(v.image),
      ...(v.images
        ? { images: v.images.filter((s) => isServableVenueImage(s)) }
        : {}),
    }));
}

/** The public catalogue: approved (and grandfathered legacy) venues, newest
 *  first. Null if the DB is unavailable — the client then fetches as before. */
export async function listPublicVenueRecords(): Promise<VenueRecord[] | null> {
  try {
    const venues = (await listVenueRecords()).filter(isVenuePublic).reverse();
    return await forDataView(venues, (t, v) => t.venue(v));
  } catch (err) {
    unstable_rethrow(err); // the view cookie's per-request signal, not a DB error
    console.error("Failed to list public venues", err);
    return null;
  }
}

/** Approved venues for the sitemap, from a narrow query (no image JSON).
 *  Throws if the DB is unavailable — `sitemap.ts` falls back to static pages. */
export async function listPublicVenueSitemapEntries(): Promise<VenueSitemapEntry[]> {
  const entries = publicVenueSitemapEntries(await venueSitemapRows());
  // Search engines only ever get real venues.
  const t = await testIndex();
  return t ? entries.filter((e) => !t.venueId(e.id)) : entries;
}
