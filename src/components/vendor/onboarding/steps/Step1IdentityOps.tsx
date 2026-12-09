"use client";

import { useState, type ReactNode } from "react";
import { indianStates } from "@/lib/data";
import {
  FIXED_PRIMARY_KITCHEN_CITY,
  SHOW_COVERAGE_CITIES_FIELD,
  SHOW_CUISINES_FIELD,
} from "@/lib/vendorDashboardFlags";
import { normalizePhone } from "@/lib/validate";
import { firstErrorKey, isValidMobile } from "@/lib/vendorOnboardingWizard";
import type { VendorDietaryOffering } from "@/lib/vendorMenus";
import { cleanGooglePlaceUrl } from "@/lib/vendorListingRules";
import { useLang } from "@/lib/i18n";
import DietaryOfferingSelector from "../components/DietaryOfferingSelector";
import { DIETARY_SPECIALITIES } from "@/lib/dietarySpecialities";
import { ChipAddInput, ChoiceChip, ContentCard, FieldError, FieldHint, FlowFooter, R, StepHeading } from "../ui";
import PhotoUploadButton from "../builders/common/PhotoUploadButton";

export interface Step1Data {
  ownerName: string;
  businessName: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  serviceCities: string[];
  cuisines: string[];
  dietaryOffering?: VendorDietaryOffering;
  /** Special diets the kitchen cooks (lib/dietarySpecialities ids). */
  dietarySpecialities?: string[];
  googleRating?: number;
  googleReviews?: number;
  /** Google Maps / Business profile link backing the rating. */
  googlePlaceUrl?: string;
  /** Brand logo for the storefront hero. */
  logo?: string;
  /** The submitted application id, when there is one. */
  accountId?: string;
  /** Storefront cover photo (catalog card + detail hero). Upload or https link. */
  image?: string;
}

interface Step1IdentityOpsProps {
  data: Step1Data;
  /** Whether the vendor's chosen services include food — undefined until
   *  they've picked services (Step 3). Dietary offering is required for food,
   *  hidden for Essentials-only, and optional (enforced at Step 3) before. */
  foodServices?: boolean;
  onChange: (updated: Partial<Step1Data>) => void;
  onContinue: () => void;
  saving?: boolean;
  /** Continue label override — "Save & return to Review" when editing from Review. */
  continueLabel?: string;
}

/** Step 1 fields in on-screen order (Continue scrolls to the first error). */
const STEP1_FIELD_ORDER = [
  "dietaryOffering",
  "businessName",
  "phone",
  "city",
  "state",
  "cuisines",
  "serviceCities",
  "googlePlaceUrl",
];

/** Handover: Primary Kitchen City options. */
export const KITCHEN_CITIES = [
  "Lucknow", "Kanpur", "Varanasi", "Prayagraj", "Ayodhya", "Gorakhpur", "Noida", "Ghaziabad", "Agra",
  "Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Kolkata", "Chennai", "Pune", "Ahmedabad", "Jaipur",
  "Chandigarh", "Indore", "Bhopal", "Patna", "Dehradun",
];

/** Handover: Primary Culinary Specialties & Cuisines chips. */
const CUISINE_CHIPS = [
  "Awadhi", "Mughlai", "North Indian", "Tandoori & Grills", "Indo-Chinese", "South Indian",
  "Artisanal Sweets", "Banarasi Chaat",
];

/** Handover: Serviceable Coverage Cities chips (all shown on phone too — full parity with desktop). */
const COVERAGE_CHIPS = [
  "Lucknow", "Kanpur", "Ayodhya", "Varanasi", "Prayagraj", "Gorakhpur", "Agra", "Delhi NCR", "Noida",
  "Mumbai", "Bengaluru", "Hyderabad", "Kolkata", "Jaipur", "Pune",
];

function withExtras(base: string[], selected: string[]) {
  const extra = selected.filter((s) => !base.some((b) => b.toLowerCase() === s.toLowerCase()));
  return [...base, ...extra];
}

export default function Step1IdentityOps({
  data,
  foodServices,
  onChange,
  onContinue,
  saving = false,
  continueLabel,
}: Step1IdentityOpsProps) {
  const { t } = useLang();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [customCuisine, setCustomCuisine] = useState("");
  const [customCity, setCustomCity] = useState("");
  // Values carried over from signup render read-only. A value the signup did
  // not capture (business name / mobile) is asked here once, inline.
  const [editingBiz, setEditingBiz] = useState(!data.businessName);
  // An invalid stored number (e.g. a truncated one) opens for correction —
  // it is never shown read-only as if it were fine.
  const [editingPhone, setEditingPhone] = useState(!isValidMobile(data.phone));

  const toggle = (key: "cuisines" | "serviceCities", value: string) => {
    const list = data[key] || [];
    onChange({ [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
    if (errors[key]) setErrors((p) => ({ ...p, [key]: "" }));
  };

  const addCustom = (key: "cuisines" | "serviceCities", raw: string, reset: () => void) => {
    const v = raw.trim();
    if (!v) return;
    const list = data[key] || [];
    if (!list.some((i) => i.toLowerCase() === v.toLowerCase())) onChange({ [key]: [...list, v] });
    reset();
  };

  const handleContinue = () => {
    const e: Record<string, string> = {};
    if (foodServices === true && !data.dietaryOffering) e.dietaryOffering = t(
        "Please select your kitchen's dietary offering before proceeding.",
        "आगे बढ़ने से पहले कृपया अपने किचन का भोजन प्रकार चुनें।",
      );
    if (!data.businessName.trim()) e.businessName = t("Registered Business Name is required.", "रजिस्टर्ड बिज़नेस का नाम ज़रूरी है।");
    if (!isValidMobile(data.phone)) e.phone = t("Enter a valid 10-digit WhatsApp mobile number.", "सही 10-अंकों का व्हाट्सएप मोबाइल नंबर डालें।");
    if (!data.city.trim()) e.city = t("Primary Kitchen City is required.", "प्राथमिक किचन शहर ज़रूरी है।");
    if (!data.state.trim()) e.state = t("State is required.", "राज्य ज़रूरी है।");
    // Hidden fields are never required — a vendor can't fix what isn't shown.
    if (SHOW_COVERAGE_CITIES_FIELD && !data.serviceCities?.length)
      e.serviceCities = t(
        "Select at least one serviceable coverage city.",
        "कम से कम एक शहर चुनें जहाँ आप कैटरिंग करते हैं।",
      );
    if (SHOW_CUISINES_FIELD && !data.cuisines?.length) e.cuisines = t("Select at least one cuisine.", "कम से कम एक व्यंजन चुनें।");
    if (data.googlePlaceUrl?.trim() && !cleanGooglePlaceUrl(data.googlePlaceUrl))
      e.googlePlaceUrl = t(
        "Paste your Google Maps link (https://maps.app.goo.gl/… or https://www.google.com/maps/…).",
        "अपना गूगल मैप्स लिंक पेस्ट करें (https://maps.app.goo.gl/… या https://www.google.com/maps/…)।",
      );
    if (data.googleRating && !data.googlePlaceUrl?.trim())
      e.googlePlaceUrl = t(
        "Add your Google Maps link so our team can confirm your rating.",
        "अपना गूगल मैप्स लिंक जोड़ें ताकि हमारी टीम आपकी रेटिंग जाँच सके।",
      );
    setErrors(e);
    if (e.businessName) setEditingBiz(true);
    if (e.phone) setEditingPhone(true);
    const first = firstErrorKey(e, STEP1_FIELD_ORDER);
    if (first) {
      // Phone + business name live in the account card (field-businessName).
      const anchor = first === "phone" ? "field-businessName" : `field-${first}`;
      document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    onContinue();
  };

  const editBiz = (v: string) => {
    onChange({ businessName: v });
    if (errors.businessName) setErrors((p) => ({ ...p, businessName: "" }));
  };
  // Keep what the vendor types (digits, spaces, +91) — no live stripping, so
  // a number is never cut down mid-typing. It is normalised to 10 digits on
  // blur once valid (and again when saved / submitted).
  const editPhone = (v: string) => {
    onChange({ phone: v.replace(/[^\d+\s-]/g, "").slice(0, 16) });
    if (errors.phone) setErrors((p) => ({ ...p, phone: "" }));
  };
  const settlePhone = () => {
    if (isValidMobile(data.phone)) {
      const n = normalizePhone(data.phone);
      if (n !== data.phone) onChange({ phone: n });
    }
  };

  const cuisineChips = withExtras(CUISINE_CHIPS, data.cuisines || []);
  const coverageChips = withExtras(COVERAGE_CHIPS, data.serviceCities || []);

  /* Editable account values (business name / WhatsApp mobile). */
  const bizInput = (compact: boolean, id?: string) => (
    <input
      id={id}
      type="text"
      className="form-input"
      value={data.businessName}
      autoComplete="off"
      onChange={(e) => editBiz(e.target.value)}
      placeholder={t("e.g. Royal Awadh Caterers", "उदा. रॉयल अवध कैटरर्स")}
      aria-label={t("Registered Business Name", "रजिस्टर्ड बिज़नेस का नाम")}
      style={compact ? { maxWidth: "60%", padding: "6px 10px" } : { padding: "6px 10px" }}
    />
  );
  const phoneInput = (compact: boolean, id?: string) => (
    <div className="input-with-prefix" style={compact ? { maxWidth: "60%" } : undefined}>
      <span className="input-prefix" style={{ padding: "6px 8px", whiteSpace: "nowrap", flexShrink: 0 }}>
        +91
      </span>
      <input
        id={id}
        type="tel"
        className="form-input"
        value={data.phone}
        autoComplete="off"
        onChange={(e) => editPhone(e.target.value)}
        onBlur={settlePhone}
        inputMode="tel"
        maxLength={16}
        aria-invalid={Boolean(errors.phone) || undefined}
        placeholder={t("10-digit mobile number", "10-अंकों का मोबाइल नंबर")}
        aria-label={t("Registered WhatsApp Mobile", "रजिस्टर्ड व्हाट्सएप मोबाइल")}
        style={{ padding: "6px 10px" }}
      />
    </div>
  );
  const editLink = (onClick: () => void, label: string) => (
    <button
      type="button"
      className="btn-badge-toggle-req"
      onClick={onClick}
      aria-label={t(`Edit ${label}`, `${label} बदलें`)}
      style={{ fontSize: 11, minHeight: 24 }}
    >
      {t("Edit ✎", "बदलें ✎")}
    </button>
  );
  const phoneDisplay = data.phone ? `+91 ${isValidMobile(data.phone) ? normalizePhone(data.phone) : data.phone}` : "—";

  return (
    <div className="animate-in fade-in duration-200">
      {/* Kitchen dietary classification — first field in onboarding; required
          for food services, not shown to an Essentials-only vendor. */}
      {foodServices !== false && (
        <DietaryOfferingSelector
          id="field-dietaryOffering"
          value={data.dietaryOffering}
          optional={foodServices === undefined}
          onChange={(diet) => {
            onChange({ dietaryOffering: diet });
            if (errors.dietaryOffering) setErrors((p) => ({ ...p, dietaryOffering: "" }));
          }}
          error={errors.dietaryOffering}
        />
      )}

      {/* The homepage's "Catering for Every Preference" diets — so customers
          searching Jain / Vegan / … find this kitchen. */}
      {foodServices !== false && (
        <div className="special-diets" data-testid="special-diets">
          <div className="also-supply-group-title">
            {t("Special diets you can cook", "आप कौन-सी खास डाइट बना सकते हैं")}{" "}
            <span className="vob-badge">{t("Optional", "वैकल्पिक")}</span>
          </div>
          <p className="field-hint" style={{ margin: "2px 0 8px" }}>
            {t(
              "Customers search for these on Bhojpatra. Tick only what your kitchen really makes.",
              "ग्राहक Bhojpatra पर इन्हें खोजते हैं। सिर्फ़ वही चुनें जो आपका किचन सच में बनाता है।",
            )}
          </p>
          <div className="also-supply-chips">
            {DIETARY_SPECIALITIES.filter((d) => !(d.vegOnly && data.dietaryOffering === "non-veg")).map((d) => {
              const on = (data.dietarySpecialities ?? []).includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  className="also-chip"
                  aria-pressed={on}
                  data-diet-id={d.id}
                  onClick={() => {
                    const cur = data.dietarySpecialities ?? [];
                    onChange({ dietarySpecialities: on ? cur.filter((x) => x !== d.id) : [...cur, d.id] });
                  }}
                >
                  {on ? "✓ " : ""}
                  {t(d.en, d.hi)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <StepHeading
        eyebrow={t("Step 1 of 4", "चरण 1 / 4")}
        heading={t("About you", "आपके बारे में")}
        subtext={t(
          "Tell us about your business. You only fill this in once. KYC and bank details come later, after you submit.",
          "अपने बिज़नेस के बारे में बताएँ। यह एक ही बार भरना है। KYC और बैंक जानकारी बाद में, सबमिट करने के बाद।",
        )}
        mEyebrow={t("Step 1 of 4", "चरण 1 / 4")}
        mHeading={t("About you", "आपके बारे में")}
        mSubtext={t("Filled in once. KYC comes after you submit.", "एक बार भरें। KYC सबमिट के बाद।")}
      />

      <ContentCard>
        <div id="field-businessName">
          {/* Verified Vendor Account Details — desktop */}
          <div className="vendor-account-reused-card vob-d-flex" style={{ flexDirection: "column" }}>
            <div className="account-reused-header">
              <div className="account-reused-title">
                <span className="account-verified-icon">✓</span>
                <span>{t("Verified Vendor Account Details", "वेरिफ़ाइड वेंडर खाते का विवरण")}</span>
                <span className="vob-badge">{t("Reused from Signup", "साइनअप से लिया गया")}</span>
              </div>
              {data.accountId && (
                <span style={{ fontSize: 11.5, color: "var(--color-black-60)" }}>
                  {t("Application ID:", "आवेदन ID:")} <strong>{data.accountId}</strong>
                </span>
              )}
            </div>
            <div className="account-reused-grid">
              <AccountItem label={t("Primary Account Holder", "मुख्य खाताधारक")} value={data.ownerName || "—"} />
              <AccountItem
                label={t("Registered Business Name", "रजिस्टर्ड बिज़नेस का नाम")}
                labelFor="d-biz-name"
                value={
                  editingBiz ? (
                    bizInput(false, "d-biz-name")
                  ) : (
                    <>
                      {data.businessName} {editLink(() => setEditingBiz(true), t("Registered Business Name", "रजिस्टर्ड बिज़नेस का नाम"))}
                    </>
                  )
                }
              />
              <AccountItem
                label={t("Registered WhatsApp Mobile", "रजिस्टर्ड व्हाट्सएप मोबाइल")}
                labelFor="d-phone"
                value={
                  editingPhone ? (
                    phoneInput(false, "d-phone")
                  ) : (
                    <>
                      {phoneDisplay} {editLink(() => setEditingPhone(true), t("Registered WhatsApp Mobile", "रजिस्टर्ड व्हाट्सएप मोबाइल"))}
                    </>
                  )
                }
              />
              <AccountItem label={t("Registered Account Email", "रजिस्टर्ड खाता ईमेल")} value={data.email || "—"} />
            </div>
            <FieldError>{errors.businessName}</FieldError>
            <FieldError>{errors.phone}</FieldError>
            <div className="account-reused-hint">
              ℹ️{" "}
              {t(
                "Linked directly to your active Bhojpatra vendor login. These credentials are automatically preserved and never requested again.",
                "यह आपके चालू भोजपत्र वेंडर लॉगिन से जुड़ा है। ये जानकारी अपने-आप सुरक्षित रहती है और दोबारा नहीं माँगी जाएगी।",
              )}
            </div>
          </div>

          {/* Verified Vendor Account Details — phone */}
          <div
            className="vendor-account-reused-card mobile-reused-card vob-m-flex"
            style={{ flexDirection: "column" }}
          >
            <div className="account-reused-header">
              <div className="account-reused-title">
                <span className="account-verified-icon">✓</span>
                <span style={{ fontSize: 12, fontWeight: 800 }}>{t("Signup Details Linked", "साइनअप विवरण जुड़ गया")}</span>
              </div>
              <span className="vob-badge" style={{ fontSize: 10 }}>
                {t("Reused", "पहले से भरा")}
              </span>
            </div>
            <div className="mobile-account-list">
              <MobileRow label={t("Owner:", "मालिक:")} value={data.ownerName || "—"} />
              <MobileRow
                label={t("Business:", "बिज़नेस:")}
                labelFor="m-biz-name"
                editing={editingBiz}
                input={bizInput(true, "m-biz-name")}
                value={data.businessName}
                onEdit={() => setEditingBiz(true)}
              />
              <MobileRow
                label={t("Mobile:", "मोबाइल:")}
                labelFor="m-phone"
                editing={editingPhone}
                input={phoneInput(true, "m-phone")}
                value={phoneDisplay}
                onEdit={() => setEditingPhone(true)}
              />
              <MobileRow label={t("Email:", "ईमेल:")} value={data.email || "—"} />
            </div>
            <FieldError>{errors.businessName}</FieldError>
            <FieldError>{errors.phone}</FieldError>
            <div className="account-reused-hint" style={{ fontSize: 11 }}>
              ℹ️ {t("Reused from active signup account. No re-entry required.", "साइनअप खाते से लिया गया। दोबारा भरने की ज़रूरत नहीं।")}
            </div>
          </div>
        </div>

        <div className="card-title-row vob-d-flex">
          <span className="card-title">{t("Commercial Kitchen Operations", "किचन का कामकाज")}</span>
        </div>

        <div className="form-grid-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div className="form-group" id="field-city">
            <label className="form-label" htmlFor="d-city">
              <R d={t("Primary Kitchen City", "प्राथमिक किचन शहर")} m={t("City", "शहर")} /> <span className="required">*</span>
            </label>
            {/* Launch scope: primary kitchen city is always Lucknow (read-only).
                More cities are coming soon. */}
            <input
              id="d-city"
              type="text"
              className="form-input"
              value={FIXED_PRIMARY_KITCHEN_CITY}
              readOnly
              aria-readonly="true"
              style={{
                cursor: "not-allowed",
                background: "var(--color-cream-10)",
                color: "var(--color-black-60)",
              }}
            />
            <span
              aria-disabled="true"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                width: "fit-content",
                marginTop: 6,
                padding: "3px 10px",
                border: "1px dashed var(--color-cream-30)",
                borderRadius: 9999,
                fontSize: 11,
                fontWeight: 600,
                color: "var(--color-black-40)",
                cursor: "not-allowed",
                userSelect: "none",
              }}
            >
              + {t("Add more cities", "और शहर जोड़ें")} — <em>{t("coming soon", "जल्द आ रहा है")}</em>
            </span>
            <FieldError>{errors.city}</FieldError>
          </div>

          <div className="form-group" id="field-state">
            <label className="form-label" htmlFor="d-state">
              {t("State", "राज्य")} <span className="required">*</span>
            </label>
            <select
              id="d-state"
              className="form-select"
              value={data.state}
              onChange={(e) => onChange({ state: e.target.value })}
            >
              {!data.state && <option value="">{t("Select state", "राज्य चुनें")}</option>}
              {indianStates.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <FieldError>{errors.state}</FieldError>
          </div>
        </div>

        {/* Cuisines Multi-Select — hidden for launch (SHOW_CUISINES_FIELD);
            saved cuisines still travel untouched in the draft payload. */}
        {SHOW_CUISINES_FIELD && (
        <div className="form-group" id="field-cuisines" style={{ marginTop: 10 }}>
          <span className="form-label">
            <R d={t("Primary Culinary Specialties & Cuisines", "मुख्य व्यंजन और ख़ासियत")} m={t("Cuisines", "व्यंजन")} />
          </span>
          <div className="chip-grid" data-chip-type="cuisine">
            {cuisineChips.map((c) => (
              <ChoiceChip key={c} active={data.cuisines.includes(c)} onClick={() => toggle("cuisines", c)}>
                {c}
              </ChoiceChip>
            ))}
            <span className="vob-d">
              <ChipAddInput
                id="input-custom-cuisine"
                value={customCuisine}
                onChange={setCustomCuisine}
                onAdd={() => addCustom("cuisines", customCuisine, () => setCustomCuisine(""))}
                placeholder={t("+ Custom cuisine", "+ अपना व्यंजन")}
              />
            </span>
            <span className="vob-m">
              <ChipAddInput
                id="m-input-custom-cuisine"
                value={customCuisine}
                onChange={setCustomCuisine}
                onAdd={() => addCustom("cuisines", customCuisine, () => setCustomCuisine(""))}
                placeholder={t("+ Custom", "+ अपना")}
              />
            </span>
          </div>
          <FieldError>{errors.cuisines}</FieldError>
        </div>
        )}

        {/* Serviceable Cities Multi-Select — hidden for launch
            (SHOW_COVERAGE_CITIES_FIELD); saved serviceCities still travel
            untouched in the draft payload. */}
        {SHOW_COVERAGE_CITIES_FIELD && (
        <div className="form-group full-width" id="field-serviceCities" style={{ marginTop: 10 }}>
          <span className="form-label">
            <R d={t("Serviceable Coverage Cities", "सेवा योग्य शहर")} m={t("Coverage Cities", "सेवा के शहर")} /> <span className="required">*</span>{" "}
            <span className="form-label-sub vob-d">{t("Where can your team travel to cater?", "आपकी टीम कैटरिंग के लिए कहाँ-कहाँ जा सकती है?")}</span>
          </span>
          <div className="chip-grid" data-chip-type="city">
            {coverageChips.map((c) => {
              const active = data.serviceCities.includes(c);
              return (
                <ChoiceChip
                  key={c}
                  active={active}
                  onClick={() => toggle("serviceCities", c)}
                >
                  {c}
                </ChoiceChip>
              );
            })}
            <span className="vob-d">
              <ChipAddInput
                id="input-custom-city"
                value={customCity}
                onChange={setCustomCity}
                onAdd={() => addCustom("serviceCities", customCity, () => setCustomCity(""))}
                placeholder={t("+ Other city", "+ दूसरा शहर")}
              />
            </span>
            <span className="vob-m">
              <ChipAddInput
                id="m-input-custom-city"
                value={customCity}
                onChange={setCustomCity}
                onAdd={() => addCustom("serviceCities", customCity, () => setCustomCity(""))}
                placeholder={t("+ City", "+ शहर")}
              />
            </span>
          </div>
          <span className="field-hint vob-d">
            {t(
              "Customers in these regional cities will see your kitchen listing in search results.",
              "इन शहरों के ग्राहकों को सर्च में आपका किचन दिखेगा।",
            )}
          </span>
          <FieldError>{errors.serviceCities}</FieldError>
        </div>
        )}

        {/* Google Reviews & Reputation */}
        <div
          className="form-grid-2"
          style={{ marginTop: 10, paddingTop: 12, borderTop: "1px dashed var(--color-cream-30)" }}
        >
          <div className="form-group">
            <label className="form-label" htmlFor="d-google-rating">
              {t("Google Rating", "गूगल रेटिंग")}
            </label>
            <input
              id="d-google-rating"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="1"
              max="5"
              className="form-input"
              value={data.googleRating ?? ""}
              onChange={(e) => onChange({ googleRating: e.target.value ? Number(e.target.value) : undefined })}
              placeholder={t("e.g. 4.8", "उदा. 4.8")}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="d-google-reviews">
              {t("Total Google Reviews Count", "गूगल रिव्यू की कुल संख्या")}
            </label>
            <input
              id="d-google-reviews"
              type="number"
              inputMode="numeric"
              min="0"
              className="form-input"
              value={data.googleReviews ?? ""}
              onChange={(e) => onChange({ googleReviews: e.target.value ? Number(e.target.value) : undefined })}
              placeholder={t("e.g. 142", "उदा. 142")}
            />
          </div>
        </div>
        <div className="form-group" id="field-googlePlaceUrl" style={{ marginTop: 4 }}>
          <label className="form-label" htmlFor="d-google-place">
            <R
              d={t("Google Maps / Business Profile Link", "गूगल मैप्स / बिज़नेस प्रोफ़ाइल लिंक")}
              m={t("Google Maps Link", "गूगल मैप्स लिंक")}
            />
          </label>
          <input
            id="d-google-place"
            type="url"
            inputMode="url"
            className="form-input"
            value={data.googlePlaceUrl ?? ""}
            onChange={(e) => {
              onChange({ googlePlaceUrl: e.target.value });
              if (errors.googlePlaceUrl) setErrors((p) => ({ ...p, googlePlaceUrl: "" }));
            }}
            placeholder="https://maps.app.goo.gl/…"
          />
          <FieldHint>
            {t(
              "Needed when you add a Google rating — our team checks it while reviewing your registration.",
              "गूगल रेटिंग जोड़ने पर यह ज़रूरी है — रजिस्ट्रेशन जाँचते समय हमारी टीम इसे देखती है।",
            )}
          </FieldHint>
          <FieldError>{errors.googlePlaceUrl}</FieldError>
        </div>

        <div style={{ marginTop: 10, paddingTop: 12, borderTop: "1px dashed var(--color-cream-30)" }}>
          <label className="form-label" style={{ marginBottom: 8, display: "block" }}>
            <R d={t("Storefront Cover Photo", "स्टोरफ़्रंट कवर फ़ोटो")} m={t("Cover Photo", "कवर फ़ोटो")} />
          </label>
          <PhotoUploadButton
            currentPhoto={data.image}
            kind="card"
            allowLink
            aspectRatio="landscape"
            label={t("Change Photo", "फ़ोटो बदलें")}
            helperText={t(
              "Shown on your catalog card and storefront. Upload a photo of your food or stall, or paste an image link. Without one, a stock photo is used.",
              "यह आपके कैटलॉग कार्ड और स्टोरफ़्रंट पर दिखेगी। अपने खाने या स्टॉल की फ़ोटो अपलोड करें, या फ़ोटो का लिंक पेस्ट करें। फ़ोटो न होने पर एक स्टॉक फ़ोटो लगेगी।",
            )}
            onPhotoUploaded={(url) => onChange({ image: url })}
            onPhotoRemoved={() => onChange({ image: undefined })}
          />
        </div>

        <div style={{ marginTop: 10, paddingTop: 12, borderTop: "1px dashed var(--color-cream-30)" }}>
          <label className="form-label" style={{ marginBottom: 8, display: "block" }}>
            <R d={t("Brand Logo", "ब्रांड लोगो")} m={t("Logo", "लोगो")} />
          </label>
          <PhotoUploadButton
            currentPhoto={data.logo}
            kind="logo"
            allowLink
            aspectRatio="square"
            label={t("Upload Logo", "लोगो अपलोड करें")}
            helperText={t(
              "Shown beside your name at the top of your storefront. A square logo on a plain background works best. Without one, your cover photo is used.",
              "यह आपके स्टोरफ़्रंट में सबसे ऊपर आपके नाम के पास दिखेगा। सादे बैकग्राउंड पर चौकोर लोगो सबसे अच्छा लगता है। लोगो न होने पर आपकी कवर फ़ोटो लगेगी।",
            )}
            onPhotoUploaded={(url) => onChange({ logo: url })}
            onPhotoRemoved={() => onChange({ logo: undefined })}
          />
        </div>
      </ContentCard>

      <FlowFooter onContinue={handleContinue} saving={saving} hideBack continueLabel={continueLabel} />
    </div>
  );
}

function AccountItem({ label, value, labelFor }: { label: string; value: ReactNode; labelFor?: string }) {
  return (
    <div className="account-field-item">
      {labelFor ? (
        <label className="account-field-label" htmlFor={labelFor}>
          {label}
        </label>
      ) : (
        <span className="account-field-label">{label}</span>
      )}
      <span className="account-field-val">{value}</span>
    </div>
  );
}

function MobileRow({
  label,
  value,
  labelFor,
  editing,
  input,
  onEdit,
}: {
  label: string;
  value: string;
  labelFor?: string;
  editing?: boolean;
  input?: ReactNode;
  onEdit?: () => void;
}) {
  const { t } = useLang();
  const name = label.replace(":", "");
  return (
    <div className="mobile-account-row" style={{ gap: 8 }}>
      {labelFor ? (
        <label className="account-field-label" htmlFor={labelFor}>
          {label}
        </label>
      ) : (
        <span className="account-field-label">{label}</span>
      )}
      {editing && input ? (
        input
      ) : (
        <strong className="account-field-val" style={{ textAlign: "right" }}>
          {value || "—"}
          {onEdit && (
            <>
              {" "}
              <button
                type="button"
                className="btn-badge-toggle-req"
                onClick={onEdit}
                aria-label={t(`Edit ${name}`, `${name} बदलें`)}
                style={{ fontSize: 11, minHeight: 24 }}
              >
                ✎
              </button>
            </>
          )}
        </strong>
      )}
    </div>
  );
}
