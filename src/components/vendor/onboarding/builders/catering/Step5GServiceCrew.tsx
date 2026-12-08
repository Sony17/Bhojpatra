"use client";

import { useEffect, useState } from "react";
import BuilderNav from "../common/BuilderNav";
import type { VendorEssentialService } from "@/lib/vendorMenus";
import { toggleWithAliases, type Update } from "@/lib/vendorOnboardingWizard";
import { CardTitle, ChoiceChip, ContentCard, FieldError, FieldHint, FormLabel, R, StepHeading } from "../../ui";

type HeadingCopy = {
  eyebrow: string;
  heading: string;
  subtext: string;
  mEyebrow: string;
  mHeading: string;
};

/** One of the admin's Essentials guest bands (Admin → Service Packages). */
type GuestBand = { minGuests: number; maxGuests: number | null };
const bandKey = (b: GuestBand) => `${b.minGuests}-${b.maxGuests ?? "up"}`;
const bandLabel = (b: GuestBand) => (b.maxGuests === null ? `${b.minGuests}+ guests` : `${b.minGuests}–${b.maxGuests} guests`);

/** How the vendor prices their crew & setup. */
export type EssentialPricing = "per-guest" | "included" | "on-request";

export function essentialPricingOf(e?: VendorEssentialService): EssentialPricing {
  if (!e) return "per-guest";
  if (e.perGuest > 0) return "per-guest";
  return e.onRequest ? "on-request" : "included";
}

/** Next essentials value, or an updater applied to the LATEST stored value.
 *  Multi-select chips must use the updater: several quick taps can land
 *  before this component re-renders with the new props, and a value built
 *  from the rendered (stale) props would drop the earlier picks. */
export type EssentialServiceUpdate = Update<VendorEssentialService>;

interface Step5GServiceCrewProps {
  essentialService?: VendorEssentialService;
  onChangeEssentialService: (update: EssentialServiceUpdate) => void;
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

  // The admin's guest bands (the "essential" package's, else the first
  // package that has a table) — a vendor may price their crew per band.
  const [bands, setBands] = useState<GuestBand[]>([]);
  useEffect(() => {
    let live = true;
    fetch("/api/admin/services")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { services?: { id: string; guestTiers?: GuestBand[] }[] } | null) => {
        const list = d?.services ?? [];
        const pkg =
          list.find((x) => x.id === "essential" && x.guestTiers?.length) ?? list.find((x) => x.guestTiers?.length);
        if (live && pkg?.guestTiers) {
          setBands(pkg.guestTiers.map(({ minGuests, maxGuests }) => ({ minGuests, maxGuests })));
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  /** Band prices the vendor typed (blank = their per-guest rate). */
  const [bandInputs, setBandInputs] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (essentialService.guestTiers ?? [])
        .filter((t) => t.price !== essentialService.perGuest)
        .map((t) => [bandKey(t), String(t.price)]),
    ),
  );
  /** Every admin band priced — typed price, else the per-guest rate — or
   *  nothing when no band price was typed (one rate for every head-count). */
  const tiersFrom = (perGuest: number, inputs: Record<string, string>) => {
    if (!bands.length || !(perGuest > 0) || !Object.values(inputs).some((v) => Number(v) > 0)) return undefined;
    return bands.map((b) => {
      const typed = Math.round(Number(inputs[bandKey(b)]));
      return { ...b, price: typed > 0 ? typed : perGuest };
    });
  };

  const pick = (p: EssentialPricing) => {
    setPricing(p);
    setError("");
    onChangeEssentialService((prev) => ({
      ...prev,
      perGuest: p === "per-guest" ? prev.perGuest : 0,
      onRequest: p === "on-request" ? true : undefined,
      guestTiers: p === "per-guest" ? prev.guestTiers : undefined,
    }));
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

  // Functional update: built from the LATEST stored value, never from this
  // render's props — quick successive taps all stick.
  const toggle = (chip: (typeof ESSENTIAL_CHIPS)[number]) => {
    onChangeEssentialService((prev) => ({
      ...prev,
      includes: toggleWithAliases(prev.includes || [], chip.value, chip.legacy),
    }));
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
            <R d="Essential Hospitality & Service Inclusions" m="Service Crew" />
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
                  const perGuest = Math.max(0, parseInt(e.target.value, 10) || 0);
                  onChangeEssentialService((prev) => ({
                    ...prev,
                    perGuest,
                    onRequest: undefined,
                    guestTiers: tiersFrom(perGuest, bandInputs),
                  }));
                }}
                className="form-input"
              />
            </div>
          )}
          {pricing === "per-guest" && bands.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <FormLabel>Price by guest count (optional)</FormLabel>
              <FieldHint>
                Bhojpatra&apos;s guest bands. Leave a band blank to charge your rate above for it.
              </FieldHint>
              <div className="form-grid-2" style={{ marginTop: 6 }}>
                {bands.map((b) => (
                  <div key={bandKey(b)} className="form-group">
                    <label className="form-label" htmlFor={`crew-band-${bandKey(b)}`}>
                      {bandLabel(b)} (₹/guest)
                    </label>
                    <input
                      id={`crew-band-${bandKey(b)}`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={bandInputs[bandKey(b)] ?? ""}
                      placeholder={essentialService.perGuest ? String(essentialService.perGuest) : "—"}
                      onChange={(e) => {
                        const next = { ...bandInputs, [bandKey(b)]: e.target.value.replace(/\D/g, "") };
                        setBandInputs(next);
                        onChangeEssentialService((prev) => ({
                          ...prev,
                          guestTiers: tiersFrom(prev.perGuest, next),
                        }));
                      }}
                      className="form-input"
                    />
                  </div>
                ))}
              </div>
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
