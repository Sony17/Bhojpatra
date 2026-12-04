"use client";

import { useState, type ReactNode } from "react";
import { indianStates } from "@/lib/data";
import {
  FIXED_PRIMARY_KITCHEN_CITY,
  SHOW_COVERAGE_CITIES_FIELD,
  SHOW_CUISINES_FIELD,
} from "@/lib/vendorDashboardFlags";
import { normalizePhone, PHONE_RE } from "@/lib/validate";
import type { VendorDietaryOffering } from "@/lib/vendorMenus";
import { cleanGooglePlaceUrl } from "@/lib/vendorListingRules";
import DietaryOfferingSelector from "../components/DietaryOfferingSelector";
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
  googleRating?: number;
  googleReviews?: number;
  /** Google Maps / Business profile link backing the rating. */
  googlePlaceUrl?: string;
  /** Brand logo for the storefront hero. */
  logo?: string;
  accountId?: string;
  /** Storefront cover photo (catalog card + detail hero). Upload or https link. */
  image?: string;
}

interface Step1IdentityOpsProps {
  data: Step1Data;
  onChange: (updated: Partial<Step1Data>) => void;
  onContinue: () => void;
  saving?: boolean;
}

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
  onChange,
  onContinue,
  saving = false,
}: Step1IdentityOpsProps) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [customCuisine, setCustomCuisine] = useState("");
  const [customCity, setCustomCity] = useState("");
  // Values carried over from signup render read-only. A value the signup did
  // not capture (business name / mobile) is asked here once, inline.
  const [editingBiz, setEditingBiz] = useState(!data.businessName);
  const [editingPhone, setEditingPhone] = useState(!data.phone);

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
    if (!data.dietaryOffering) e.dietaryOffering = "Please select your kitchen's dietary offering before proceeding.";
    if (!data.businessName.trim()) e.businessName = "Registered Business Name is required.";
    if (!PHONE_RE.test(normalizePhone(data.phone || ""))) e.phone = "Enter a valid 10-digit WhatsApp mobile number.";
    if (!data.city.trim()) e.city = "Primary Kitchen City is required.";
    if (!data.state.trim()) e.state = "State is required.";
    // Hidden fields are never required — a vendor can't fix what isn't shown.
    if (SHOW_COVERAGE_CITIES_FIELD && !data.serviceCities?.length)
      e.serviceCities = "Select at least one serviceable coverage city.";
    if (SHOW_CUISINES_FIELD && !data.cuisines?.length) e.cuisines = "Select at least one cuisine.";
    if (data.googlePlaceUrl?.trim() && !cleanGooglePlaceUrl(data.googlePlaceUrl))
      e.googlePlaceUrl = "Paste your Google Maps link (https://maps.app.goo.gl/… or https://www.google.com/maps/…).";
    if (data.googleRating && !data.googlePlaceUrl?.trim())
      e.googlePlaceUrl = "Add your Google Maps link so our team can confirm your rating.";
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      if (first === "businessName") setEditingBiz(true);
      if (first === "phone") setEditingPhone(true);
      document.getElementById(`field-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    onContinue();
  };

  const editBiz = (v: string) => {
    onChange({ businessName: v });
    if (errors.businessName) setErrors((p) => ({ ...p, businessName: "" }));
  };
  const editPhone = (v: string) => {
    onChange({ phone: v });
    if (errors.phone) setErrors((p) => ({ ...p, phone: "" }));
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
      placeholder="e.g. Royal Awadh Caterers"
      aria-label="Registered Business Name"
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
        placeholder="10-digit mobile number"
        aria-label="Registered WhatsApp Mobile"
        style={{ padding: "6px 10px" }}
      />
    </div>
  );
  const editLink = (onClick: () => void, label: string) => (
    <button
      type="button"
      className="btn-badge-toggle-req"
      onClick={onClick}
      aria-label={`Edit ${label}`}
      style={{ fontSize: 11, minHeight: 24 }}
    >
      Edit ✎
    </button>
  );
  const phoneDisplay = data.phone ? `+91 ${data.phone}` : "—";

  return (
    <div className="animate-in fade-in duration-200">
      {/* Kitchen dietary classification — first field in onboarding (mandatory). */}
      <DietaryOfferingSelector
        id="field-dietaryOffering"
        value={data.dietaryOffering}
        onChange={(diet) => {
          onChange({ dietaryOffering: diet });
          if (errors.dietaryOffering) setErrors((p) => ({ ...p, dietaryOffering: "" }));
        }}
        error={errors.dietaryOffering}
      />

      <StepHeading
        eyebrow="Vendor Identity & Operations"
        heading="Your business identity"
        subtext="Enter your business identity once. It will be reused across all your feast packages, stalls, and gifting storefronts."
        mEyebrow="Vendor Identity"
        mHeading="Business details"
        mSubtext="Collected once and reflected everywhere."
      />

      <ContentCard>
        <div id="field-businessName">
          {/* Verified Vendor Account Details — desktop */}
          <div className="vendor-account-reused-card vob-d-flex" style={{ flexDirection: "column" }}>
            <div className="account-reused-header">
              <div className="account-reused-title">
                <span className="account-verified-icon">✓</span>
                <span>Verified Vendor Account Details</span>
                <span className="vob-badge">Reused from Signup</span>
              </div>
              {data.accountId && (
                <span style={{ fontSize: 11.5, color: "var(--color-black-60)" }}>
                  Account ID: <strong>{data.accountId}</strong>
                </span>
              )}
            </div>
            <div className="account-reused-grid">
              <AccountItem label="Primary Account Holder" value={data.ownerName || "—"} />
              <AccountItem
                label="Registered Business Name"
                labelFor="d-biz-name"
                value={
                  editingBiz ? (
                    bizInput(false, "d-biz-name")
                  ) : (
                    <>
                      {data.businessName} {editLink(() => setEditingBiz(true), "Registered Business Name")}
                    </>
                  )
                }
              />
              <AccountItem
                label="Registered WhatsApp Mobile"
                labelFor="d-phone"
                value={
                  editingPhone ? (
                    phoneInput(false, "d-phone")
                  ) : (
                    <>
                      {phoneDisplay} {editLink(() => setEditingPhone(true), "Registered WhatsApp Mobile")}
                    </>
                  )
                }
              />
              <AccountItem label="Registered Account Email" value={data.email || "—"} />
            </div>
            <FieldError>{errors.businessName}</FieldError>
            <FieldError>{errors.phone}</FieldError>
            <div className="account-reused-hint">
              ℹ️ Linked directly to your active Bhojpatra vendor login. These credentials are automatically preserved
              and never requested again.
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
                <span style={{ fontSize: 12, fontWeight: 800 }}>Signup Details Linked</span>
              </div>
              <span className="vob-badge" style={{ fontSize: 10 }}>
                Reused
              </span>
            </div>
            <div className="mobile-account-list">
              <MobileRow label="Owner:" value={data.ownerName || "—"} />
              <MobileRow
                label="Business:"
                labelFor="m-biz-name"
                editing={editingBiz}
                input={bizInput(true, "m-biz-name")}
                value={data.businessName}
                onEdit={() => setEditingBiz(true)}
              />
              <MobileRow
                label="Mobile:"
                labelFor="m-phone"
                editing={editingPhone}
                input={phoneInput(true, "m-phone")}
                value={phoneDisplay}
                onEdit={() => setEditingPhone(true)}
              />
              <MobileRow label="Email:" value={data.email || "—"} />
            </div>
            <FieldError>{errors.businessName}</FieldError>
            <FieldError>{errors.phone}</FieldError>
            <div className="account-reused-hint" style={{ fontSize: 11 }}>
              ℹ️ Reused from active signup account. No re-entry required.
            </div>
          </div>
        </div>

        <div className="card-title-row vob-d-flex">
          <span className="card-title">Commercial Kitchen Operations</span>
        </div>

        <div className="form-grid-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div className="form-group" id="field-city">
            <label className="form-label" htmlFor="d-city">
              <R d="Primary Kitchen City" m="City" /> <span className="required">*</span>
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
              + Add more cities — <em>coming soon</em>
            </span>
            <FieldError>{errors.city}</FieldError>
          </div>

          <div className="form-group" id="field-state">
            <label className="form-label" htmlFor="d-state">
              State <span className="required">*</span>
            </label>
            <select
              id="d-state"
              className="form-select"
              value={data.state}
              onChange={(e) => onChange({ state: e.target.value })}
            >
              {!data.state && <option value="">Select state</option>}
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
            <R d="Primary Culinary Specialties & Cuisines" m="Cuisines" />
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
                placeholder="+ Custom cuisine"
              />
            </span>
            <span className="vob-m">
              <ChipAddInput
                id="m-input-custom-cuisine"
                value={customCuisine}
                onChange={setCustomCuisine}
                onAdd={() => addCustom("cuisines", customCuisine, () => setCustomCuisine(""))}
                placeholder="+ Custom"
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
            <R d="Serviceable Coverage Cities" m="Coverage Cities" /> <span className="required">*</span>{" "}
            <span className="form-label-sub vob-d">Where can your team travel to cater?</span>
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
                placeholder="+ Other city"
              />
            </span>
            <span className="vob-m">
              <ChipAddInput
                id="m-input-custom-city"
                value={customCity}
                onChange={setCustomCity}
                onAdd={() => addCustom("serviceCities", customCity, () => setCustomCity(""))}
                placeholder="+ City"
              />
            </span>
          </div>
          <span className="field-hint vob-d">
            Customers in these regional cities will see your kitchen listing in search results.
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
              Google Rating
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
              placeholder="e.g. 4.8"
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="d-google-reviews">
              Total Google Reviews Count
            </label>
            <input
              id="d-google-reviews"
              type="number"
              inputMode="numeric"
              min="0"
              className="form-input"
              value={data.googleReviews ?? ""}
              onChange={(e) => onChange({ googleReviews: e.target.value ? Number(e.target.value) : undefined })}
              placeholder="e.g. 142"
            />
          </div>
        </div>
        <div className="form-group" id="field-googlePlaceUrl" style={{ marginTop: 4 }}>
          <label className="form-label" htmlFor="d-google-place">
            <R d="Google Maps / Business Profile Link" m="Google Maps Link" />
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
          <FieldHint>Needed when you add a Google rating — our team checks it while reviewing your registration.</FieldHint>
          <FieldError>{errors.googlePlaceUrl}</FieldError>
        </div>

        <div style={{ marginTop: 10, paddingTop: 12, borderTop: "1px dashed var(--color-cream-30)" }}>
          <label className="form-label" style={{ marginBottom: 8, display: "block" }}>
            <R d="Storefront Cover Photo" m="Cover Photo" />
          </label>
          <PhotoUploadButton
            currentPhoto={data.image}
            kind="card"
            allowLink
            aspectRatio="landscape"
            label="Change Photo 📷"
            helperText="Shown on your catalog card and storefront. Upload a photo of your food or stall, or paste an image link. Without one, a stock photo is used."
            onPhotoUploaded={(url) => onChange({ image: url })}
            onPhotoRemoved={() => onChange({ image: undefined })}
          />
        </div>

        <div style={{ marginTop: 10, paddingTop: 12, borderTop: "1px dashed var(--color-cream-30)" }}>
          <label className="form-label" style={{ marginBottom: 8, display: "block" }}>
            <R d="Brand Logo" m="Logo" />
          </label>
          <PhotoUploadButton
            currentPhoto={data.logo}
            kind="logo"
            allowLink
            aspectRatio="square"
            label="Upload Logo 🏷️"
            helperText="Shown beside your name at the top of your storefront. A square logo on a plain background works best. Without one, your cover photo is used."
            onPhotoUploaded={(url) => onChange({ logo: url })}
            onPhotoRemoved={() => onChange({ logo: undefined })}
          />
        </div>
      </ContentCard>

      <FlowFooter onContinue={handleContinue} saving={saving} hideBack />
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
                aria-label={`Edit ${label.replace(":", "")}`}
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
