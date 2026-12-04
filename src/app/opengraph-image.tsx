import { brandCard } from "@/lib/ogCard";
import { DEFAULT_OG_HEADING, DEFAULT_TITLE, OG_IMAGE_SIZE } from "@/lib/siteMetadata";

/**
 * Default share preview for every page without its own opengraph-image.
 * Static: rendered at build time, no DB, so a DB outage can't break previews.
 */
export const alt = DEFAULT_TITLE;
export const size = OG_IMAGE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return brandCard(DEFAULT_OG_HEADING);
}
