import type { MetadataRoute } from "next";
import { SITE_ORIGIN, sitemapWithFallback } from "@/lib/seo";
import { listPublicVenueSitemapEntries } from "@/lib/venuesServer";

// Regenerate at most hourly: new approved venues appear within ~1 hour and
// crawlers can't drive DB load.
export const revalidate = 3600;

export default function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapWithFallback(SITE_ORIGIN, listPublicVenueSitemapEntries);
}
