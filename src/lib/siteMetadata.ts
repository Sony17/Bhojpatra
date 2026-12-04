/**
 * Site-wide share-preview (Open Graph / Twitter) and title settings.
 *
 * Pure module — no Next or React imports — so it can be unit-tested and reused
 * by the root layout, the share buttons and the `opengraph-image` routes.
 */

/**
 * Canonical public origin. Every absolute link we hand out (share deep-links,
 * `og:image`, `twitter:image`) points here — never localhost or a preview
 * deployment. Mirrors `contact.website` in sitePagesData.
 */
export const SITE_URL = "https://www.bhojpatra.co.in";

/** Brand name shown in tab titles and as `og:site_name`. */
export const SITE_NAME = "Bhojpatra";

/** Home-page tab title (also the root default for pages without a title). */
export const DEFAULT_TITLE = "Bhojpatra — India's Feast Booking Platform";

/** Every page title becomes "<page> | Bhojpatra". Page titles must not repeat the brand. */
export const TITLE_TEMPLATE = `%s | ${SITE_NAME}`;

export const SITE_DESCRIPTION =
  "Plan your perfect celebration with the best feast specialists from your city, state, or across India. Verified specialists, transparent pricing, easy booking.";

/**
 * Root Open Graph defaults. Next merges `openGraph` shallowly, so a page that
 * sets its own `openGraph` must spread this first or it loses site name/locale.
 * Previews are English-only (both brand fonts lack Devanagari), hence en_IN.
 */
export const baseOpenGraph = {
  siteName: SITE_NAME,
  locale: "en_IN",
  type: "website",
} as const;

/** Standard share-card size (1200×630) used by every `opengraph-image`. */
export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/** Heading on the site-wide default card (src/app/opengraph-image.tsx). */
export const DEFAULT_OG_HEADING = "Feast booking for every celebration";

/**
 * Landing pages with their own photo share card. The card is a static
 * `src/app/<route>/opengraph-image.jpg` (+ `.alt.txt`) rendered from this list
 * by `npx tsx scripts/og-images.ts` — JPEG because a full-frame photo as PNG
 * is ~1.5 MB, far over WhatsApp's ~300 KB preview limit.
 * Headings must stay inside Ananda Neptouch 2's glyphs: A–Z a–z 0–9 and `!? (),.`
 */
export const OG_PAGES = [
  { route: "catering", photo: "landing/catering/hero_hd.jpg", heading: "Catering for every celebration" },
  { route: "baina-gifts", photo: "landing/baina/hero.jpg", heading: "Baina and gift boxes" },
  { route: "event-venues", photo: "landing/venue/hero.jpg", heading: "Find the perfect venue" },
  { route: "partners", photo: "landing/partners/hero.jpg", heading: "Grow your business with us" },
] as const;

/** `og:image:alt` for a card heading. */
export function ogAlt(heading: string): string {
  return `${heading} — ${SITE_NAME}`;
}
