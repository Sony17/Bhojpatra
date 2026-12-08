"use client";

import { LineIcon } from "@/components/glyphs";
import type { VendorDietaryOffering } from "@/lib/vendorMenus";
import { cn } from "@/components/ui/cn";
import { DietMark, R } from "../ui";
import { useLang } from "@/lib/i18n";

interface DietaryOfferingSelectorProps {
  value?: VendorDietaryOffering;
  onChange: (value: VendorDietaryOffering) => void;
  error?: string;
  disabled?: boolean;
  /** DOM id of the section (scroll target for validation). */
  id?: string;
  /** Not required yet (the vendor hasn't picked services — Event Essentials
   *  alone needs no kitchen declaration). Drops the asterisk, adds a hint. */
  optional?: boolean;
}

/** Each card's copy as English + Hindi pairs (`[en, hi]`). */
const OPTIONS: {
  id: VendorDietaryOffering;
  title: [string, string];
  sub: [string, string];
  mSub: [string, string];
}[] = [
  {
    id: "veg",
    title: ["Pure Vegetarian", "शुद्ध शाकाहारी"],
    sub: [
      "100% vegetarian kitchen with strictly no meat or egg handling.",
      "100% शाकाहारी किचन — मांस या अंडा बिल्कुल नहीं बनता।",
    ],
    mSub: ["100% vegetarian kitchen", "100% शाकाहारी किचन"],
  },
  {
    id: "non-veg",
    title: ["Non-Vegetarian Only", "सिर्फ़ नॉन-वेज"],
    sub: [
      "Specialized non-vegetarian kitchen focusing on authentic meat preparations.",
      "नॉन-वेज किचन, जो असली मांसाहारी पकवानों में माहिर है।",
    ],
    mSub: ["Specialized non-veg kitchen", "नॉन-वेज में माहिर किचन"],
  },
  {
    id: "both",
    title: ["Both Veg & Non-Veg", "वेज और नॉन-वेज दोनों"],
    sub: [
      "Strictly separate preparation areas, dedicated fryers, and color-coded utensils.",
      "बनाने की जगह बिल्कुल अलग, अलग फ्रायर और अलग रंग के बर्तन।",
    ],
    mSub: ["Separated prep zones", "बनाने की जगह अलग-अलग"],
  },
];

/** Prototype emoji marks swapped for the brand FSSAI marks (veg = black, non-veg = red). */
function DietIcon({ id }: { id: VendorDietaryOffering }) {
  if (id === "both") return <span style={{ fontSize: 24, lineHeight: 1, display: "inline-flex" }} aria-hidden><LineIcon name="scale" className="h-[1em] w-[1em] text-maroon" /></span>;
  // Scaled up to the prototype's 24px emoji footprint.
  return (
    <span style={{ display: "inline-flex", height: 24, alignItems: "center", transform: "scale(1.5)", transformOrigin: "left center" }}>
      <DietMark diet={id} />
    </span>
  );
}

/** Handover `.diet-selection-section` — "Kitchen Dietary Offering *", mandatory gate on Step 1. */
export default function DietaryOfferingSelector({ value, onChange, error, disabled, id, optional }: DietaryOfferingSelectorProps) {
  const { t } = useLang();
  const heading = t("Kitchen Dietary Offering", "किचन का भोजन प्रकार");
  return (
    <div
      className={cn("diet-selection-section", error && !value && "pulse-error")}
      id={id}
      style={{ marginBottom: 22, paddingBottom: 18, borderBottom: "1px solid var(--color-cream-30)" }}
    >
      <div className="card-title-row vob-d-flex" style={{ marginBottom: 6 }}>
        <span className="card-title">
          {heading} {!optional && <span className="required">*</span>}
        </span>
      </div>
      <span className="form-label vob-m-flex" style={{ marginBottom: 6, gap: 4 }}>
        {heading} {!optional && <span className="required">*</span>}
      </span>
      {optional && (
        <p className="field-hint" style={{ marginBottom: 8 }}>
          {t(
            "Required if you sell food. Skip it if you only provide Event Essentials (service crew, tableware).",
            "खाना बेचते हैं तो ज़रूरी है। सिर्फ़ इवेंट एसेंशियल्स (सर्विस स्टाफ़, बर्तन) देते हैं तो छोड़ दें।",
          )}
        </p>
      )}
      <p className="field-hint vob-d" style={{ marginBottom: 12 }}>
        {t(
          "Choose your kitchen's core dietary classification. This determines your catalog classification across all services.",
          "चुनें कि आपका किचन वेज है, नॉन-वेज है या दोनों। इसी से सभी सेवाओं में आपके कैटलॉग की श्रेणी तय होती है।",
        )}
      </p>
      <div className="diet-choice-grid" role="radiogroup" aria-label={heading}>
        {OPTIONS.map((o) => {
          const active = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(o.id)}
              className={cn("diet-choice-card", active && "active")}
              data-diet-value={o.id}
              style={{ textAlign: "left", font: "inherit", color: "inherit" }}
            >
              <div className="diet-card-top">
                <DietIcon id={o.id} />
                <div className="diet-choice-radio" />
              </div>
              <div className="diet-choice-label">{t(...o.title)}</div>
              <div className="diet-choice-sub">
                <R d={t(...o.sub)} m={t(...o.mSub)} />
              </div>
            </button>
          );
        })}
      </div>
      {error && !value && (
        <div
          className="diet-validation-error"
          role="alert"
          style={{ marginTop: 10, fontSize: 12, color: "var(--color-red)", fontWeight: 700 }}
        >
          <LineIcon name="alert" className="mr-1 inline-block h-[1em] w-[1em] align-[-0.125em]" />
          <R
            d={t(
              "Please select your kitchen's dietary offering before proceeding.",
              "आगे बढ़ने से पहले कृपया अपने किचन का भोजन प्रकार चुनें।",
            )}
            m={t(
              "Please select dietary offering before proceeding.",
              "आगे बढ़ने से पहले भोजन प्रकार चुनें।",
            )}
          />
        </div>
      )}
    </div>
  );
}
