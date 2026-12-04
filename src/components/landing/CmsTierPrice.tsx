"use client";

import { useHomeContent } from "@/lib/homeContent";
import { formatTierPrice } from "@/lib/tierPrice";

/**
 * A package tier's "from" price, read from the same admin-editable Content
 * Control row the booking wizard (/book) uses, so the landing page and /book
 * never disagree. Falls back to the static lib/data price until it loads.
 */
export default function CmsTierPrice({ id, fallback }: { id: string; fallback: string }) {
  const { packages } = useHomeContent();
  const meta = packages.tiers.find((t) => t.id === id);
  return <>{formatTierPrice(meta?.price || fallback)}</>;
}
