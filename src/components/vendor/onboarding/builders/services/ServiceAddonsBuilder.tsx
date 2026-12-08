"use client";

/**
 * Stand-alone service builders for vendors who sell Live Counters and / or
 * Event Essentials WITHOUT Feast Booking (e.g. a Single Stall caterer who also
 * runs a paan counter and brings serving crew). A Feast vendor configures the
 * same data inside the Feast builder (5E / 5G); this reuses those screens with
 * their own headings so the storefront's "Live counters" and "Services" tabs
 * can be filled by any vendor.
 */

import { LineIcon } from "@/components/glyphs";
import { useState } from "react";
import type { VendorCounter, VendorDietaryOffering, VendorEssentialService } from "@/lib/vendorMenus";
import Step5ELiveCounters from "../catering/Step5ELiveCounters";
import Step5GServiceCrew from "../catering/Step5GServiceCrew";
import { isLiveCounterOffering } from "../catering/CounterModal";

export type ServiceAddonKind = "counters" | "essentials";

type AddonsPatch = { counters?: VendorCounter[]; essentialService?: VendorEssentialService };

interface ServiceAddonsBuilderProps {
  kind: ServiceAddonKind;
  counters: VendorCounter[];
  essentialService: VendorEssentialService;
  /** A patch, or an updater run against the LATEST values (quick chip taps). */
  onChange: (
    patch:
      | AddonsPatch
      | ((prev: { counters: VendorCounter[]; essentialService: VendorEssentialService }) => AddonsPatch),
  ) => void;
  onBack: () => void;
  onFinish: () => void;
  onSaveDraft?: () => void;
  saving?: boolean;
  dietaryOffering?: VendorDietaryOffering;
}

export default function ServiceAddonsBuilder({
  kind,
  counters,
  essentialService,
  onChange,
  onBack,
  onFinish,
  onSaveDraft,
  saving = false,
  dietaryOffering,
}: ServiceAddonsBuilderProps) {
  const [error, setError] = useState("");

  if (kind === "counters") {
    const finish = () => {
      if (!counters.some((c) => isLiveCounterOffering(c.id))) {
        setError("Add at least one live counter to your catalog — or go back and untick Live Counters.");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setError("");
      onFinish();
    };
    return (
      <div>
        {error && (
          <div role="alert" className="vob-save-error">
            <span><LineIcon name="alert" className="mr-1 inline-block h-[1em] w-[1em] align-[-0.125em]" />{error}</span>
          </div>
        )}
        <Step5ELiveCounters
          dietaryOffering={dietaryOffering}
          counters={counters}
          onChangeCounters={(next) => {
            setError("");
            onChange({ counters: next });
          }}
          onBack={onBack}
          onContinue={finish}
          onSaveDraft={onSaveDraft}
          saving={saving}
          heading={{
            eyebrow: "Live Counters · Your Stations",
            heading: "Configure your live food & beverage counters",
            subtext:
              "Add each live station you run, the items served and your own price. Customers see them on your storefront and can add them to their booking.",
            mEyebrow: "Live Counters",
            mHeading: "Live stations",
          }}
        />
      </div>
    );
  }

  return (
    <Step5GServiceCrew
      essentialService={essentialService}
      onChangeEssentialService={(next) =>
        onChange(
          typeof next === "function"
            ? (prev) => ({ essentialService: next(prev.essentialService) })
            : { essentialService: next },
        )
      }
      onBack={onBack}
      onContinue={onFinish}
      onSaveDraft={onSaveDraft}
      saving={saving}
      standalone
      heading={{
        eyebrow: "Event Essentials · Service Crew",
        heading: "Configure your crew, setup & hygiene essentials",
        subtext:
          "Pick what your team brings to an event and how you price it. This fills the Services tab on your storefront.",
        mEyebrow: "Event Essentials",
        mHeading: "Service Crew",
      }}
    />
  );
}
