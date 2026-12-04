"use client";

import { useHomeContent } from "@/lib/homeContent";

/**
 * The Signature Baina Box "from" price as set in Admin → Content Control (the
 * same value the home page's Baina card shows). Renders `fallback` when no
 * price is stored, so the page never invents a number.
 */
export default function CmsBainaPrice({ fallback }: { fallback: string }) {
  const { services } = useHomeContent();
  const price = services.bainaBox?.priceFrom?.trim().replace(/^from\s+/i, "");
  return <>{price ? `From ${price}` : fallback}</>;
}
