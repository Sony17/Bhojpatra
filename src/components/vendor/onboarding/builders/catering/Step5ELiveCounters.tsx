"use client";

import type { VendorCounter, VendorDietaryOffering } from "@/lib/vendorMenus";
import CatalogBuilderStep from "./CatalogBuilderStep";
import { LIVE_STATION_IDEAS, stationIdeasFor } from "@/lib/stationIdeas";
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
      // Pure Veg kitchens get the veg variant of each idea (no Seekh Kebab /
      // Chicken Tikka chips, descriptions or pre-filled dishes).
      ideas={stationIdeasFor(LIVE_STATION_IDEAS, props.dietaryOffering)}
    />
  );
}
