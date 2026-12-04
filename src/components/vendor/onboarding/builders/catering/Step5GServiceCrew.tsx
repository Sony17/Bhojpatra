"use client";

import { useState } from "react";
import BuilderNav from "../common/BuilderNav";
import type { VendorEssentialService } from "@/lib/vendorMenus";
import { CardTitle, ChoiceChip, ContentCard, FieldError, FieldHint, FormLabel, R, StepHeading } from "../../ui";

type HeadingCopy = {
  eyebrow: string;
  heading: string;
  subtext: string;
  mEyebrow: string;
  mHeading: string;
};

/** How the vendor prices their crew & setup. */
export type EssentialPricing = "per-guest" | "included" | "on-request";

export function essentialPricingOf(e?: VendorEssentialService): EssentialPricing {
  if (!e) return "per-guest";
  if (e.perGuest > 0) return "per-guest";
  return e.onRequest ? "on-request" : "included";
}

interface Step5GServiceCrewProps {
  essentialService?: VendorEssentialService;
  onChangeEssentialService: (essentialService: VendorEssentialService) => void;
  onBack: () => void;
  onContinue: () => void;
  onSaveDraft?: () => void;
  saving?: boolean;
  /** Stand-alone "Event Essentials" service (no feast): its own heading, and
   *  "included" isn't offered — there's no package to bundle it into. */
  standalone?: boolean;
  heading?: HeadingCopy;
}

/** Handover: Essential Hospitality & Service Inclusions (value, mobile label, legacy ids). */
export const ESSENTIAL_CHIPS: { value: string; short: string; legacy: string[] }[] = [
  { value: "Uniformed Stewards & Service Captain", short: "Stewards", legacy: ["Uniformed Stewards"] },
  { value: "Designer Buffet Tables & Linens", short: "Tables", legacy: ["Buffet Tables & Linens"] },
  { value: "Acrylic Bilingual Food Labels", short: "Labels", legacy: ["Acrylic Food Labels"] },
  { value: "Handwash Station & Sanitizers", short: "Handwash", legacy: ["Handwash Station"] },
  { value: "Dustbins & Waste Management Crew", short: "Dustbins", legacy: ["Waste Bins"] },
  { value: "Continuous Cleaning & Hygiene Crew", short: "Cleaners", legacy: ["Hygiene Crew"] },
];

export function hasEssential(includes: string[], chip: (typeof ESSENTIAL_CHIPS)[number]) {
  return includes.includes(chip.value) || chip.legacy.some((l) => includes.includes(l));
}

export default function Step5GServiceCrew({
  essentialService = { perGuest: 0, includes: [] },
  onChangeEssentialService,
  onBack,
  onContinue,
  onSaveDraft,
  saving = false,
  standalone = false,
  heading,
}: Step5GServiceCrewProps) {
  const includes = essentialService.includes || [];
  const [error, setError] = useState("");
  const [pricing, setPricing] = useState<EssentialPricing>(() => {
    const p = essentialPricingOf(essentialService);
    return standalone && p === "included" && includes.length === 0 ? "per-guest" : p;
  });

  const pick = (p: EssentialPricing) => {
    setPricing(p);
    setError("");
    onChangeEssentialService({
      ...essentialService,
      perGuest: p === "per-guest" ? essentialService.perGuest : 0,
      onRequest: p === "on-request" ? true : undefined,
    });
  };

  const handleContinue = () => {
    if (includes.length === 0) {
      setError("Select at least one inclusion your crew provides.");
      return;
    }
    if (pricing === "per-guest" && !(essentialService.perGuest > 0)) {
      setError("Enter your rate per guest, or choose another pricing option.");
      return;
    }
    setError("");
    onContinue();
  };

  const toggle = (chip: (typeof ESSENTIAL_CHIPS)[number]) => {
    const on = hasEssential(includes, chip);
    const without = includes.filter((i) => i !== chip.value && !chip.legacy.includes(i));
    onChangeEssentialService({ ...essentialService, includes: on ? without : [...without, chip.value] });
  };

  return (
    <div>
      <StepHeading
        eyebrow={heading?.eyebrow ?? "Feast Menu Builder · Service Essentials"}
        heading={heading?.heading ?? "Configure feast crew & hygiene essentials"}
        subtext={
          heading?.subtext ??
          "Specify standard inclusions for uniformed banquet stewards, buffet setups, bilingual food labels, and waste management."
        }
        mEyebrow={heading?.mEyebrow ?? "Feast Essentials"}
        mHeading={heading?.mHeading ?? "Service Crew"}
        mSubtext={null}
      />

      <ContentCard>
        <div>
          <CardTitle>
            <R d="🧑‍🍳 Essential Hospitality & Service Inclusions" m="🧑‍🍳 Service Crew" />
          </CardTitle>
          <div className="review-pills-row">
            {ESSENTIAL_CHIPS.map((chip) => (
              <ChoiceChip
                key={chip.value}
                active={hasEssential(includes, chip)}
                onClick={() => {
                  toggle(chip);
                  setError("");
                }}
              >
                <R d={chip.value} m={chip.short} />
              </ChoiceChip>
            ))}
          </div>
        </div>

        <div
          className="form-group"
          style={{ marginTop: 16, paddingTop: 12, borderTop: "1px dashed var(--color-cream-30)" }}
        >
          <FormLabel required>How do you price this?</FormLabel>
          <div className="review-pills-row" role="radiogroup" aria-label="Essentials pricing">
            <ChoiceChip active={pricing === "per-guest"} onClick={() => pick("per-guest")}>
              <R d="Rate per guest" m="Per guest" />
            </ChoiceChip>
            {!standalone && (
              <ChoiceChip active={pricing === "included"} onClick={() => pick("included")}>
                <R d="Included in my package rates" m="Included" />
              </ChoiceChip>
            )}
            <ChoiceChip active={pricing === "on-request"} onClick={() => pick("on-request")}>
              <R d="Rate on request" m="On request" />
            </ChoiceChip>
          </div>
          {pricing === "per-guest" && (
            <div style={{ maxWidth: 320, marginTop: 10 }}>
              <FormLabel required htmlFor="crewRate">
                Service Crew Rate (₹/guest)
              </FormLabel>
              <input
                id="crewRate"
                type="number"
                inputMode="numeric"
                min={1}
                value={essentialService.perGuest || ""}
                placeholder="e.g. 60"
                onChange={(e) => {
                  setError("");
                  onChangeEssentialService({
                    ...essentialService,
                    perGuest: Math.max(0, parseInt(e.target.value, 10) || 0),
                    onRequest: undefined,
                  });
                }}
                className="form-input"
              />
            </div>
          )}
          <FieldHint>
            {pricing === "per-guest"
              ? "Customers see this rate on your storefront and pay it when they book your crew."
              : pricing === "included"
                ? "Shown as included — your Silver/Gold rates already cover the crew."
                : "Shown as “Rate on request” — customers contact you for a quote."}
          </FieldHint>
        </div>
        {error && <FieldError>{error}</FieldError>}
      </ContentCard>

      <BuilderNav onBack={onBack} onContinue={handleContinue} onSaveDraft={onSaveDraft} saving={saving} />
    </div>
  );
}
