"use client";

import { useHomeContent } from "@/lib/homeContent";

/**
 * A package tier's per-plate price, read from the admin-editable home content,
 * which is the same override /book applies. This keeps every page showing the
 * price the booking flow will charge. Falls back to the `lib/data` price when
 * no override is stored.
 */
export default function TierPrice({ id, fallback }: { id: string; fallback: string }) {
  const { packages } = useHomeContent();
  return <>{packages.tiers.find((t) => t.id === id)?.price || fallback}</>;
}
