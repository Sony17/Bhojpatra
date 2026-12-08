/* ─── Single Stall extras ────────────────────────────────────────────────
 * Which counters / services a Single Stall order's Extras step sells, and at
 * what price. Shared by the wizard (what the guest sees and is billed) and the
 * server's re-pricing (`stallOrderPricing`), so the two read ONE rule:
 *
 *   • The stall's vendor declared their own counters / extras at onboarding
 *     (their `counters`, resolved through `resolveVendorCounters`, hidden ones
 *     already dropped) → ONLY those are offered, at the vendor's own name and
 *     price. The stall vendor cooks them; no other caterer is involved.
 *   • The vendor declared none (a curated seed, a vendor who skipped the step)
 *     → the platform's generic `addOns` at platform prices, each run by a
 *     catalogue vendor the guest picks — the pre-existing behaviour.
 *
 * Pure (no server imports) so the client bundle and node:test can use it.
 */

import { addOns, type AddOn } from "@/lib/data";

/** One of the stall vendor's declared counters, as `resolveVendorCounters`
 *  (and so `/api/vendors/[id]`'s `counters`) returns it. Only the fields the
 *  extras step needs. */
export interface VendorExtraRow {
  id: string;
  name?: string;
  nameHi?: string;
  price?: number;
}

export interface StallExtras {
  /** What the Extras step lists and the bill prices. */
  items: AddOn[];
  /** true = these are the stall vendor's own extras (run by the stall vendor
   *  itself); false = the platform fallback list. */
  own: boolean;
}

/** The vendor's own price when it is a real one, else the platform default. */
function vendorPrice(price: unknown, fallback: number): number {
  const n = typeof price === "number" ? price : Number(price);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

/** The Extras list for a stall whose vendor declared `vendorCounters`
 *  (null / undefined / empty = none → the platform list). Vendor rows keep the
 *  platform card's photo, description, search keywords and per-plate flag, but
 *  carry the vendor's own station name and price. Unknown ids and duplicates
 *  are dropped (the vendor menu API only stores platform offering ids). */
export function stallExtrasFor(
  vendorCounters: readonly VendorExtraRow[] | null | undefined,
): StallExtras {
  const items: AddOn[] = [];
  const seen = new Set<string>();
  for (const row of vendorCounters ?? []) {
    if (!row || typeof row.id !== "string" || seen.has(row.id)) continue;
    const base = addOns.find((a) => a.id === row.id);
    if (!base) continue;
    seen.add(row.id);
    const name = row.name?.trim() || base.name;
    items.push({
      ...base,
      name,
      // A vendor-named station has no translation — it reads the same in Hindi.
      nameHi: row.nameHi?.trim() || (row.name?.trim() ? name : base.nameHi),
      price: vendorPrice(row.price, base.price),
    });
  }
  return items.length ? { items, own: true } : { items: addOns, own: false };
}

/** The extras line of the bill: each picked extra that is actually on offer
 *  (ids not in `items` count for nothing), per plate × guests or flat. */
export function stallExtrasTotal(
  items: readonly AddOn[],
  pickedIds: readonly string[],
  guests: number,
): number {
  return items
    .filter((a) => pickedIds.includes(a.id))
    .reduce((sum, a) => sum + (a.perPlate ? a.price * guests : a.price), 0);
}

/** What the wizard learned from `/api/vendors/[id]` about the stall vendor's
 *  own extras — read with the same rule the server re-prices by:
 *   • 200 with a vendor → their `counters` (empty = none → platform list);
 *   • 404 → no public profile (`toPublicVendorProfile` null — the gate the
 *     server's `stallVendorView` applies too) → platform list;
 *   • anything else (5xx, network, unreadable body) → "error": the list is
 *     NOT known, so nothing may be priced or picked until a retry answers —
 *     never a silent switch to the platform price list. */
export type StallVendorExtrasLoad =
  | { state: "ready"; counters: VendorExtraRow[] }
  | { state: "error" };

export function readStallVendorExtras(
  status: number,
  body: unknown,
): StallVendorExtrasLoad {
  if (status === 404) return { state: "ready", counters: [] };
  if (status < 200 || status >= 300) return { state: "error" };
  const vendor =
    body && typeof body === "object"
      ? (body as { vendor?: { counters?: unknown } }).vendor
      : undefined;
  if (!vendor || typeof vendor !== "object") return { state: "error" };
  return {
    state: "ready",
    counters: Array.isArray(vendor.counters) ? (vendor.counters as VendorExtraRow[]) : [],
  };
}
