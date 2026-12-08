/**
 * "Popular Station Ideas" — the live-counter suggestions the vendor onboarding
 * wizard offers (Feast Menu Builder → Live Food Counters, and the stand-alone
 * Live Counters builder). Data + the diet rule live here so they are testable
 * and every surface filters the same way.
 *
 * Diet rule: a Pure Veg kitchen (`dietaryOffering === "veg"`) is never
 * suggested meat, fish or egg — not as a chip, not in the description, not as
 * a pre-filled dish. An idea that is meat-led in general ("Live Tandoor")
 * carries its own `veg` variant; otherwise its non-veg dishes are dropped and
 * the description is rebuilt from what is left.
 *
 * Client- and server-safe (type-only imports).
 */
import type { VendorDietaryOffering } from "@/lib/vendorMenus";

export interface StationIdeaDish {
  name: string;
  diet?: "veg" | "non-veg";
}

/** Same shape as the builder's `CatalogIdea` (plus the optional veg variant). */
export interface StationIdea {
  /** Platform offering id; undefined = not yet listable on the platform. */
  id?: string;
  icon: string;
  name: string;
  mName: string;
  rate: number;
  flat?: boolean;
  desc: string;
  mDesc: string;
  spread?: StationIdeaDish[];
  /** What a Pure Veg kitchen sees instead (desc + dishes). */
  veg?: { desc: string; mDesc: string; spread: StationIdeaDish[] };
}

const NV = "non-veg" as const;

/** Handover: "💡 Popular Station Ideas". */
export const LIVE_STATION_IDEAS: StationIdea[] = [
  { id: "chaat", icon: "bowl", name: "Chaat Station", mName: "Chaat Station", rate: 80, desc: "Live Golgappa, Aloo Tikki, Papdi Chaat & Dahi Bhalla.", mDesc: "Golgappa, Aloo Tikki, Papdi Chaat", spread: [{ name: "Golgappa / Pani Puri" }, { name: "Aloo Tikki Chaat" }, { name: "Papdi Chaat" }, { name: "Dahi Bhalla" }] },
  {
    id: "live", icon: "chef", name: "Live Tandoor & Wok", mName: "Live Tandoor & Wok", rate: 120,
    desc: "Seekh Kebab, Charcoal Paneer Tikka, Chicken Tikka, Tandoori Roti.", mDesc: "Seekh Kebab, Paneer Tikka",
    spread: [{ name: "Seekh Kebab", diet: NV }, { name: "Tandoori Paneer Tikka" }, { name: "Chicken Tikka", diet: NV }, { name: "Tandoori Roti Basket" }],
    veg: {
      desc: "Charcoal Paneer Tikka, Tandoori Mushroom, Hara Bhara Kebab, Tandoori Roti.",
      mDesc: "Paneer Tikka, Tandoori Mushroom",
      spread: [{ name: "Tandoori Paneer Tikka" }, { name: "Tandoori Mushroom" }, { name: "Hara Bhara Kebab" }, { name: "Tandoori Roti Basket" }],
    },
  },
  { id: "pan", icon: "leaf", name: "Banarasi Paan Bar", mName: "Banarasi Paan Bar", rate: 40, desc: "Live meetha paan, chocolate paan, silver warq & mukhwas.", mDesc: "Meetha paan, chocolate paan, mukhwas", spread: [{ name: "Banarasi Meetha Paan" }, { name: "Chocolate Paan" }, { name: "Silver Warq Paan" }, { name: "Mukhwas & Saunf Tray" }] },
  { id: "pizza", icon: "flame", name: "Wood-Fired Pizza", mName: "Wood-Fired Pizza", rate: 120, desc: "Hand-tossed thin crust artisanal pizzas baked live.", mDesc: "Artisanal pizzas baked in live oven", spread: [{ name: "Margherita" }, { name: "Farmhouse Veg" }, { name: "Paneer Tikka Pizza" }] },
  { id: "noodle", icon: "noodles", name: "Chinese Live Wok", mName: "Chinese Live Wok", rate: 85, desc: "Wok-tossed Hakka noodles, Manchurian & spicy Schezwan.", mDesc: "Hakka noodles, Manchurian, Chilli Paneer", spread: [{ name: "Hakka Noodles" }, { name: "Veg Manchurian" }, { name: "Chilli Paneer" }, { name: "Schezwan Fried Rice" }] },
  { id: "dessert", icon: "cupcake", name: "Dessert Studio", mName: "Dessert Studio", rate: 70, desc: "Live hot jalebi with rabri, malpua & seasonal halwas.", mDesc: "Hot jalebi with rabri, malpua, halwa", spread: [{ name: "Live Jalebi with Rabri" }, { name: "Malpua" }, { name: "Moong Dal Halwa" }] },
];

/** Words that mark a dish or description as meat / fish / egg. "Veg …" and
 *  "Hara Bhara Kebab"-style veg names are judged by their `diet`, not this. */
export const NON_VEG_WORDS =
  /\b(chicken|mutton|lamb|keema|seekh|fish|prawns?|egg|eggs|omelette|murgh|gosht|meat|galouti|shami)\b/i;

/** True when a free-text line (an idea's description) names a non-veg dish. */
export function mentionsNonVeg(text: string): boolean {
  return NON_VEG_WORDS.test(text);
}

/**
 * The ideas a kitchen is offered. Pure Veg: the veg variant where one exists,
 * else non-veg dishes dropped and — when the description named any of them —
 * the description rebuilt from the remaining dishes. Ideas left with no dishes
 * are not offered. Other kitchens (or no offering picked yet): unchanged.
 * The `veg` variant itself is never passed on.
 */
export function stationIdeasFor(
  ideas: readonly StationIdea[],
  offering: VendorDietaryOffering | undefined,
): StationIdea[] {
  const strip = ({ veg: _veg, ...rest }: StationIdea): StationIdea => rest; // eslint-disable-line @typescript-eslint/no-unused-vars
  if (offering !== "veg") return ideas.map(strip);
  return ideas.flatMap((idea) => {
    const base = strip(idea);
    if (idea.veg) return [{ ...base, ...idea.veg }];
    if (!idea.spread) {
      return mentionsNonVeg(`${idea.desc} ${idea.mDesc}`) ? [] : [base];
    }
    const spread = idea.spread.filter((d) => d.diet !== "non-veg");
    if (spread.length === 0) return [];
    const unchanged = spread.length === idea.spread.length;
    if (unchanged && !mentionsNonVeg(`${idea.desc} ${idea.mDesc}`)) return [base];
    const names = spread.map((d) => d.name).join(", ");
    return [{ ...base, spread, desc: `${names}.`, mDesc: names }];
  });
}
