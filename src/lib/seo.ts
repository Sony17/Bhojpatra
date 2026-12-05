/**
 * Search-engine notes — what `/robots.txt` and `/sitemap.xml` tell crawlers.
 *
 * Pure and server-safe (no "use client", no DB import) so the robots/sitemap
 * routes and the unit tests share one source of truth.
 *
 * Run tests with `npx tsx --test src/lib/seo.test.ts`.
 */
import type { MetadataRoute } from "next";
import { isVenuePublic, type VenueRecord } from "@/lib/venues";

/** Canonical public origin. Hard-coded on purpose: `SITE_URL` /
 *  `VERCEL_PROJECT_PRODUCTION_URL` can resolve to a `*.vercel.app` host. */
export const SITE_ORIGIN = "https://www.bhojpatra.co.in";

/** Private areas crawlers are asked not to visit. No trailing slash, so
 *  `/admin` also covers `/admin/login` and `/bookings` covers invoices. */
export const DISALLOWED_PATHS = [
  "/admin",
  "/api",
  "/account",
  "/partner/dashboard",
  "/vendor/dashboard",
  "/cart",
  "/wishlist",
  "/bookings",
  "/ui-backup",
  "/home-recreate",
  "/dashboard",
] as const;

/** Public marketing pages listed in the sitemap. */
export const SITEMAP_STATIC_PATHS = [
  "/",
  "/catering",
  "/baina-gifts",
  "/event-venues",
  "/partners",
  "/venues",
  "/baina-box",
  "/about",
  "/contact",
  "/careers",
  "/terms",
  "/privacy",
  "/refund",
  "/delete-account",
] as const;

export function buildRobots(origin: string = SITE_ORIGIN): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...DISALLOWED_PATHS],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}

/** The few venue columns the sitemap reads — never the full JSON blob. */
export interface VenueSitemapRow {
  id: string;
  updatedAt?: string | Date | null;
  status?: string | null;
  deleted?: unknown;
  createdAt?: string | null;
}

export interface VenueSitemapEntry {
  id: string;
  updatedAt: string | null;
}

function toIso(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Keep only customer-visible venues (same rule as `isVenuePublic`). */
export function publicVenueSitemapEntries(
  rows: VenueSitemapRow[],
): VenueSitemapEntry[] {
  return rows
    .filter((r) => r.id)
    .filter((r) =>
      isVenuePublic({
        deleted: r.deleted === true || r.deleted === "true",
        status: (r.status ?? undefined) as VenueRecord["status"],
      } as Pick<VenueRecord, "deleted" | "status"> as VenueRecord),
    )
    .map((r) => ({
      id: String(r.id),
      updatedAt: toIso(r.updatedAt) ?? toIso(r.createdAt),
    }));
}

export function buildSitemap(
  origin: string,
  venues: VenueSitemapEntry[],
): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = SITEMAP_STATIC_PATHS.map((path) => ({
    url: path === "/" ? origin : `${origin}${path}`,
  }));
  const venuePages: MetadataRoute.Sitemap = venues.map((v) => ({
    url: `${origin}/venues/${encodeURIComponent(v.id)}`,
    ...(v.updatedAt ? { lastModified: v.updatedAt } : {}),
  }));
  return [...pages, ...venuePages];
}

/** Sitemap with venues, falling back to the static pages if loading fails
 *  (DB down, Neon quota, no connection string) — never throws. */
export async function sitemapWithFallback(
  origin: string,
  loadVenues: () => Promise<VenueSitemapEntry[]>,
): Promise<MetadataRoute.Sitemap> {
  let venues: VenueSitemapEntry[] = [];
  try {
    venues = await loadVenues();
  } catch (err) {
    console.error("Sitemap: could not load venues, listing static pages only", err);
  }
  return buildSitemap(origin, venues);
}
