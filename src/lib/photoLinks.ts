/**
 * Dish / box photos are either the vendor's own upload (`/api/vendor/photo/<id>`)
 * or an image LINK they pasted (any https URL). Client-safe: the onboarding
 * modals, the menu route and every renderer share this one rule.
 */

const MAX_LINK_LENGTH = 600;

/** The Bhojpatra logo on brand red: what a missing photo shows. Single Stall
 *  keeps its three image kinds apart — stall-type tiles (admin), stall covers
 *  (the brand's own) and dishes (the vendor's own) — so a missing one shows
 *  the logo, never a photo borrowed from another kind. */
const NO_PHOTO_PLACEHOLDER = "/placeholders/no-photo.svg";
export const DISH_PLACEHOLDER = NO_PHOTO_PLACEHOLDER;
export const STALL_PLACEHOLDER = NO_PHOTO_PLACEHOLDER;

/** Cover stored for a vendor who hasn't set one: the logo placeholder. It is
 *  diet-neutral, so it is right for a Pure Veg kitchen too. Never shown back to
 *  the vendor as "their" photo. */
export const DEFAULT_VENDOR_IMAGE = NO_PHOTO_PLACEHOLDER;

/** The stock cover the menu route stored before Dec 2026 — a grilled meat &
 *  chicken skewer platter, which put meat on Pure Veg kitchens' cards, the
 *  storefront hero and admin Menu Moderation. Records saved back then still
 *  carry it; it is read as "no cover" everywhere. */
export const LEGACY_DEFAULT_VENDOR_IMAGES: readonly string[] = [
  "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=500&q=70",
];

/** True for the platform's own "no cover" value (current or legacy). */
export function isStockVendorImage(src: string | undefined | null): boolean {
  return src === DEFAULT_VENDOR_IMAGE || (!!src && LEGACY_DEFAULT_VENDOR_IMAGES.includes(src));
}

/** A vendor cover as stored-or-read: the vendor's own image, else the
 *  diet-neutral logo placeholder (an empty or legacy stock cover never
 *  survives a read). */
export function normalizeVendorImage(src: string | undefined | null): string {
  return !src || isStockVendorImage(src) ? DEFAULT_VENDOR_IMAGE : src;
}

/** True when the vendor set a cover of their own (not the platform default). */
export function hasOwnVendorPhoto(src: string | undefined | null): boolean {
  return !!src && !isStockVendorImage(src);
}

/** A catalogue card's photo: the vendor's own cover, or the logo placeholder
 *  when they have none. */
export function vendorCardPhoto(src: string | undefined | null): string {
  return normalizeVendorImage(src);
}

/**
 * A stall's cover photo: the brand's own upload or pasted link. Stock Unsplash
 * art (the seed set, which the tile defaults share) and any photo the admin
 * uses on a stall-type tile read as "no cover", so a stall never wears the
 * same picture as a tile.
 */
export function stallCoverPhoto(
  src: string | undefined | null,
  tileImages?: Record<string, string>,
): string {
  if (!src || /^https:\/\/(images|plus)\.unsplash\.com\//.test(src)) {
    return STALL_PLACEHOLDER;
  }
  if (tileImages && Object.values(tileImages).includes(src)) return STALL_PLACEHOLDER;
  return src;
}

/** True for a pasted https image link (no credentials, sane length). */
export function isLinkedPhotoUrl(v: unknown): v is string {
  if (typeof v !== "string" || !v || v.length > MAX_LINK_LENGTH) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && Boolean(u.hostname) && !u.username && !u.password;
  } catch {
    return false;
  }
}

/**
 * `next/image` only optimizes allow-listed hosts and throws on anything else,
 * so a pasted link renders unoptimized (the browser loads it directly).
 */
export function photoNeedsUnoptimized(src: string | undefined | null): boolean {
  return isLinkedPhotoUrl(src) && !/^https:\/\/(images|plus)\.unsplash\.com\//.test(src);
}
