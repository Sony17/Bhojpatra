/**
 * Everything the homepage, landing pages and ads promise customers that is NOT
 * one of the five bookable services (Feast, Single Stall, Live Counters, Event
 * Essentials, Baina). Vendor onboarding's "What you sell" step lists these as
 * "Also supply" chips so any vendor — not only a Feast vendor — can say they
 * provide them. They are quoted per event and stored as the listing's
 * `customOfferings` (id `also-<slug>`), which already flow to Review, the
 * admin application and the storefront's extras.
 *
 * Names are the customer-facing ones (audit of 8 Dec 2026):
 * Event Rentals → components/collections/EventEssentialsExplorer.tsx;
 * drinks/decor/tableware → lib/data.ts addOns + DiscoverOfferings;
 * counters → components/sections/LiveCounters.tsx;
 * service styles / premium crew → ServiceStyles + lib/data.ts servicePackages;
 * gifting → components/landing/BainaLanding.tsx.
 */
import type { VendorCustomOffering } from "@/lib/vendorMenus";

export interface AdvertisedItem {
  id: string;
  title: string;
}

export interface AdvertisedGroup {
  id: string;
  title: string;
  hi: string;
  items: AdvertisedItem[];
}

const item = (title: string): AdvertisedItem => ({
  id: `also-${title.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
  title,
});

export const ADVERTISED_GROUPS: AdvertisedGroup[] = [
  {
    id: "rentals",
    title: "Event rentals",
    hi: "इवेंट रेंटल",
    items: [
      "Cutlery & Crockery",
      "Glassware",
      "Tables & Chairs",
      "Linen & Table Covers",
      "Buffet & Chafing Setup",
      "Beverage Dispensers",
      "Tent & Shamiana",
      "Lighting",
      "Stage & Backdrop",
      "Sound, Screen & AV",
    ].map(item),
  },
  {
    id: "drinks-decor",
    title: "Drinks, decor & tableware",
    hi: "ड्रिंक्स, सजावट और टेबलवेयर",
    items: ["Mocktail & Juice Bar", "Coffee & Chai Bar", "Hi-tea", "Decoration", "Premium Tableware"].map(item),
  },
  {
    id: "counters",
    title: "More counters",
    hi: "और काउंटर",
    items: ["Pav Bhaji Counter", "Dosa Counter", "Pasta Counter", "BBQ & Grill", "Kulfi Counter", "Cakes & Desserts"].map(item),
  },
  {
    id: "service",
    title: "Service styles & hospitality",
    hi: "सर्विस और मेहमाननवाज़ी",
    items: [
      "Plated Service",
      "Thali Service",
      "Butler Service",
      "Valet Coordination",
      "Guest Hospitality Desk",
      "Chocolate Fountain",
      "Luxury Lounge Setup",
      "Scent & Ambience",
    ].map(item),
  },
  {
    id: "gifting",
    title: "Gifting",
    hi: "गिफ्टिंग",
    items: ["Corporate Gifting", "Dry Fruit Boxes", "Gift Hampers"].map(item),
  },
];

const ALL = new Map(ADVERTISED_GROUPS.flatMap((g) => g.items.map((i) => [i.id, i] as const)));

/** Is this custom offering one of the advertised "Also supply" items? */
export function isAdvertisedOffering(id: string): boolean {
  return ALL.has(id);
}

/** Tick / untick an advertised item in the listing's custom offerings
 *  (the vendor's own free-text offerings are kept as they are). */
export function toggleAdvertised(list: readonly VendorCustomOffering[], id: string): VendorCustomOffering[] {
  const found = ALL.get(id);
  if (!found) return [...list];
  if (list.some((o) => o.id === id)) return list.filter((o) => o.id !== id);
  return [...list, { id, title: found.title, blurb: "Quoted per event" }];
}
