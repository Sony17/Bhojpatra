/**
 * What a /vendors catalog card advertises about tiers and prices.
 *
 * The card used to show exactly one tier tag (`tiers[0]`) and one price — the
 * thing its CTA sells. So a caterer the admin placed in Silver AND Gold read
 * as "Silver" only, and a vendor selling both a Single Stall (₹199/plate) and
 * Feast (Silver ₹799) showed just "Single Stall from ₹199": the feast offer
 * was invisible on the card even though `/api/vendors` sends `tiers` and
 * `priceFrom` for it.
 *
 * Pure / client-safe; unit-tested in `adminVendorDisplay.test.ts`.
 */
import { listingCateringCategories, type VendorListing } from "@/lib/data";

export type CardTier = VendorListing["tiers"][number];

const TIER_IDS: readonly string[] = ["Silver", "Gold", "Platinum"];

/**
 * Tier tags for a card. A tier lens pins the searched band (a Gold search
 * never shows Silver); another service lens (stalls, Baina…) shows none — the
 * lens names the offering instead; browsing with no lens shows EVERY band the
 * caterer serves, in Silver → Gold → Platinum order.
 */
export function cardTiers(
  listing: Pick<VendorListing, "tiers">,
  lens: string,
): CardTier[] {
  const tiers = listing.tiers ?? [];
  if (TIER_IDS.includes(lens)) {
    return tiers.includes(lens as CardTier) ? [lens as CardTier] : [];
  }
  if (lens) return [];
  return (TIER_IDS as CardTier[]).filter((t) => tiers.includes(t));
}

/**
 * The feast starting rate (₹/plate) to show as a second price line, or null.
 * Shown when the vendor sells Feast (Full Catering, with at least one band)
 * and the card's main price is something else (a Single Stall rate, boxes…)
 * — a feast CTA already prints this number as its main price.
 */
export function cardFeastFrom(
  listing: VendorListing,
  ctaKind: string,
): number | null {
  if (ctaKind === "feast") return null;
  if (!listing.tiers?.length) return null;
  if (!(listing.priceFrom > 0)) return null;
  if (!listingCateringCategories(listing).includes("full-catering")) return null;
  return listing.priceFrom;
}
