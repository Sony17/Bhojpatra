"use client";

import type { VendorCounter, VendorDietaryOffering } from "@/lib/vendorMenus";
import CatalogBuilderStep, { type CatalogIdea } from "./CatalogBuilderStep";
import { isLiveCounterOffering } from "./CounterModal";

interface Step5ELiveCountersProps {
  counters: VendorCounter[];
  onChangeCounters: (counters: VendorCounter[]) => void;
  onBack: () => void;
  onContinue: () => void;
  onSaveDraft?: () => void;
  saving?: boolean;
  /** Kitchen dietary offering — pure-veg kitchens get no non-veg suggestions. */
  dietaryOffering?: VendorDietaryOffering;
  /** Stand-alone Live Counters service (no feast) — its own heading. */
  heading?: { eyebrow: string; heading: string; subtext: string; mEyebrow: string; mHeading: string };
}

/** Handover: "Popular Station Ideas". */
const NV = "non-veg" as const;
const IDEAS: CatalogIdea[] = [
  { id: "chaat", icon: "bowl", name: "Chaat Station", mName: "Chaat Station", rate: 80, desc: "Live Golgappa, Aloo Tikki, Papdi Chaat & Dahi Bhalla.", mDesc: "Golgappa, Aloo Tikki, Papdi Chaat", spread: [{ name: "Golgappa / Pani Puri" }, { name: "Aloo Tikki Chaat" }, { name: "Papdi Chaat" }, { name: "Dahi Bhalla" }] },
  { id: "live", icon: "chef", name: "Live Tandoor & Wok", mName: "Live Tandoor & Wok", rate: 120, desc: "Seekh Kebab, Charcoal Paneer Tikka, Chicken Tikka, Tandoori Roti.", mDesc: "Seekh Kebab, Paneer Tikka", spread: [{ name: "Seekh Kebab", diet: NV }, { name: "Tandoori Paneer Tikka" }, { name: "Chicken Tikka", diet: NV }, { name: "Tandoori Roti Basket" }] },
  { id: "pan", icon: "leaf", name: "Banarasi Paan Bar", mName: "Banarasi Paan Bar", rate: 40, desc: "Live meetha paan, chocolate paan, silver warq & mukhwas.", mDesc: "Meetha paan, chocolate paan, mukhwas", spread: [{ name: "Banarasi Meetha Paan" }, { name: "Chocolate Paan" }, { name: "Silver Warq Paan" }, { name: "Mukhwas & Saunf Tray" }] },
  { id: "pizza", icon: "flame", name: "Wood-Fired Pizza", mName: "Wood-Fired Pizza", rate: 120, desc: "Hand-tossed thin crust artisanal pizzas baked live.", mDesc: "Artisanal pizzas baked in live oven", spread: [{ name: "Margherita" }, { name: "Farmhouse Veg" }, { name: "Paneer Tikka Pizza" }] },
  { id: "noodle", icon: "noodles", name: "Chinese Live Wok", mName: "Chinese Live Wok", rate: 85, desc: "Wok-tossed Hakka noodles, Manchurian & spicy Schezwan.", mDesc: "Hakka noodles, Manchurian, Chilli Paneer", spread: [{ name: "Hakka Noodles" }, { name: "Veg Manchurian" }, { name: "Chilli Paneer" }, { name: "Schezwan Fried Rice" }] },
  { id: "dessert", icon: "cupcake", name: "Dessert Studio", mName: "Dessert Studio", rate: 70, desc: "Live hot jalebi with rabri, malpua & seasonal halwas.", mDesc: "Hot jalebi with rabri, malpua, halwa", spread: [{ name: "Live Jalebi with Rabri" }, { name: "Malpua" }, { name: "Moong Dal Halwa" }] },
];

export default function Step5ELiveCounters({ heading, ...props }: Step5ELiveCountersProps) {
  return (
    <CatalogBuilderStep
      {...props}
      mode="counter"
      belongs={isLiveCounterOffering}
      // A custom heading = the stand-alone Live Counters builder (no feast).
      standalone={Boolean(heading)}
      heading={heading ?? {
        eyebrow: "Feast Menu Builder · Live Food Counters",
        heading: "Configure live food & beverage counters",
        subtext: "Build and manage the live cooking stations and beverage counters you provide for feast bookings.",
        mEyebrow: "Live Counters",
        mHeading: "Live stations",
      }}
      catalogTitle="Your Live Counters Catalog"
      mCatalogTitle="Your Live Counters"
      catalogSub="Stations you set up, staff, and prepare on-site during the celebration."
      addLabel="＋ Add Live Counter"
      mAddLabel="＋ Add Counter"
      ideasTitle="Popular Station Ideas (Click to customize & add to your catalog):"
      mIdeasTitle="Popular Ideas (Tap to customize):"
      ideas={IDEAS}
    />
  );
}
