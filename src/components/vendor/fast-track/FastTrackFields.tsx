"use client";

import { useState, type ReactNode } from "react";
import { ChefHat, Gift, HomeIcon, Lantern, Pot, Users } from "@/components/icons";
import DatePicker from "@/components/DatePicker";
import { normalizePhone } from "@/lib/validate";
import { firstErrorKey, isValidMobile } from "@/lib/vendorOnboardingWizard";
import type { VendorDietaryOffering } from "@/lib/vendorMenus";
import { sellsFood } from "@/lib/vendorListingRules";
import { FIXED_PRIMARY_KITCHEN_CITY } from "@/lib/vendorDashboardFlags";
import { SETUP_CALL_MAX_DAYS, SETUP_CALL_SLOTS, type SetupCallSlot } from "@/lib/vendorSetupCall";
import { useLang } from "@/lib/i18n";
import { ChoiceChip, ContentCard, FieldError, FieldHint, FlowFooter, FormLabel, StepHeading } from "../onboarding/ui";

/** The call the vendor is booking (not yet sent). */
export interface SetupCallChoice {
  date: string;
  slot: SetupCallSlot;
}

export interface QuickEnrollData {
  ownerName: string;
  phone: string;
  businessName: string;
  serviceCategories: string[];
  dietaryOffering?: VendorDietaryOffering;
  /** Public fast-track form only (optional): links a later account. */
  contactEmail?: string;
  /** Fast-track only: area / locality in the city (required). */
  locality?: string;
  /** Fast-track only: rough starting price in ₹ (required). */
  startingPrice?: string;
  /** Fast-track only (optional). */
  maxGuests?: string;
  fssaiNumber?: string;
  socialLink?: string;
  heardFrom?: string;
  /** Fast-track only: services typed in under "Something else?". */
  otherOfferings?: string[];
  /** Fast-track only: free-text "anything else" note. */
  notes?: string;
  /** Fast-track only: agreed to be contacted (required). */
  consent?: boolean;
}

/** Fast-track only: a venue / banquet hall (not a wizard service). */
export const VENUE_SERVICE_ID = "venue";

const HEARD_FROM: { id: string; en: string; hi: string }[] = [
  { id: "instagram", en: "Instagram", hi: "इंस्टाग्राम" },
  { id: "facebook", en: "Facebook", hi: "फ़ेसबुक" },
  { id: "google", en: "Google", hi: "गूगल" },
  { id: "whatsapp", en: "WhatsApp", hi: "व्हाट्सएप" },
  { id: "friend", en: "Friend / another vendor", hi: "दोस्त / दूसरे वेंडर" },
  { id: "team", en: "Bhojpatra team", hi: "भोजपत्र टीम" },
  { id: "other", en: "Other", hi: "अन्य" },
];

const GLYPH = "h-[1em] w-[1em] text-maroon";

/** What a vendor can sell — the same service ids the full wizard uses. */
const SERVICES: { id: string; icon: ReactNode; en: string; hi: string; subEn: string; subHi: string }[] = [
  { id: "full-catering", icon: <Pot className={GLYPH} />, en: "Feast / Catering", hi: "दावत / कैटरिंग", subEn: "Work with Bhojpatra multi-brand catering", subHi: "भोजपत्र मल्टी-ब्रांड कैटरिंग के साथ काम करें" },
  { id: "single-stall", icon: <Lantern className={GLYPH} />, en: "Single Stall", hi: "सिंगल स्टॉल", subEn: "Direct to customer", subHi: "सीधे ग्राहक तक" },
  { id: "live-stall", icon: <ChefHat className={GLYPH} />, en: "Live Counters", hi: "लाइव काउंटर", subEn: "For Bhojpatra multi-brand catering, when needed separately", subHi: "भोजपत्र मल्टी-ब्रांड कैटरिंग के लिए, अगर अलग से ज़रूरत हो" },
  { id: "baina-box", icon: <Gift className={GLYPH} />, en: "Baina Gift Boxes", hi: "बैना गिफ़्ट बॉक्स", subEn: "Sweet boxes & hampers", subHi: "मिठाई के डिब्बे और हैम्पर" },
  { id: "essential", icon: <Users className={GLYPH} />, en: "Event Essentials", hi: "इवेंट ज़रूरतें", subEn: "Service, setup, crockery & more", subHi: "सर्विस, सेटअप, क्रॉकरी और भी बहुत कुछ" },
];

const DIETS: { id: VendorDietaryOffering; en: string; hi: string }[] = [
  { id: "veg", en: "Pure Veg", hi: "शुद्ध शाकाहारी" },
  { id: "non-veg", en: "Non-veg only", hi: "सिर्फ़ नॉन-वेज" },
  { id: "both", en: "Veg + Non-veg", hi: "वेज + नॉन-वेज" },
];

/** On-screen order (Join scrolls to the first problem). */
const FIELD_ORDER = [
  "ownerName", "businessName", "phone", "contactEmail", "serviceCategories", "dietaryOffering",
  "locality", "startingPrice", "maxGuests", "fssaiNumber", "socialLink", "setupCall", "consent",
];

/** A local calendar Date → YYYY-MM-DD (the picker hands back local midnight). */
function isoOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Quick enroll — the ONE screen a new vendor fills to join: who they are,
 * what they sell, veg / non-veg, and (optionally) a call with the Bhojpatra
 * team to set up their storefront together. Menu & prices and KYC come after,
 * from "Finish setup"; approval waits for them.
 */
export default function FastTrackFields({
  data,
  email,
  call,
  onChange,
  onCallChange,
  onSubmit,
  saving = false,
  publicForm = false,
  serverError,
  extra,
}: {
  /** Extra cards shown above the footer (the fast-track file uploader). */
  extra?: ReactNode;
  data: QuickEnrollData;
  /** No account (/vendor/fast-track): asks for an optional email and says
   *  the team follows up, instead of "menu, prices & KYC come next". */
  publicForm?: boolean;
  /** Error from the server on submit, shown above the footer. */
  serverError?: string;
  email?: string;
  /** The booked call; null = "I'll set it up myself"; undefined = not chosen. */
  call: SetupCallChoice | null | undefined;
  onChange: (patch: Partial<QuickEnrollData>) => void;
  onCallChange: (call: SetupCallChoice | null | undefined) => void;
  onSubmit: () => void;
  saving?: boolean;
}) {
  const { t } = useLang();
  const [errors, setErrors] = useState<Record<string, string>>({});
  /** "call" opens the date/time pickers; undefined = not chosen yet (the
   *  call is optional — skipping it is the same as "myself"). */
  const [mode, setMode] = useState<"call" | "self" | undefined>(call ? "call" : call === null ? "self" : undefined);
  const wantsCall = mode === "call";
  const [callDate, setCallDate] = useState<string>(call?.date ?? "");
  const [callSlot, setCallSlot] = useState<SetupCallSlot | "">(call?.slot ?? "");

  const food = data.serviceCategories.length ? sellsFood(data.serviceCategories) : false;
  const services = publicForm
    ? [
        ...SERVICES,
        {
          id: VENUE_SERVICE_ID,
          icon: <HomeIcon className={GLYPH} />,
          en: "Venue / Banquet hall",
          hi: "वेन्यू / बैंक्वेट हॉल",
          subEn: "Resorts, lawns, farmhouses",
          subHi: "रिज़ॉर्ट, लॉन, फ़ार्महाउस",
        },
      ]
    : SERVICES;
  /** What the starting price is per, from what they picked. */
  const priceUnit = food
    ? t("per plate", "प्रति प्लेट")
    : data.serviceCategories.includes("baina-box")
      ? t("per box", "प्रति बॉक्स")
      : data.serviceCategories.includes(VENUE_SERVICE_ID)
        ? t("per event", "प्रति इवेंट")
        : t("per guest", "प्रति मेहमान");
  const clear = (key: string) => errors[key] && setErrors((p) => ({ ...p, [key]: "" }));

  const pushCall = (date: string, slot: SetupCallSlot | "") => {
    onCallChange(date && slot ? { date, slot } : undefined);
    if (date && slot) clear("setupCall");
  };

  const [otherDraft, setOtherDraft] = useState("");
  const others = data.otherOfferings ?? [];
  const addOther = () => {
    const v = otherDraft.trim().slice(0, 60);
    if (!v || others.length >= 5 || others.some((o) => o.toLowerCase() === v.toLowerCase())) return;
    onChange({ otherOfferings: [...others, v] });
    setOtherDraft("");
    clear("serviceCategories");
  };

  const toggleService = (id: string) => {
    const cur = data.serviceCategories;
    onChange({ serviceCategories: cur.includes(id) ? cur.filter((s) => s !== id) : [...cur, id] });
    clear("serviceCategories");
  };

  const handleSubmit = () => {
    const e: Record<string, string> = {};
    if (data.ownerName.trim().length < 2) e.ownerName = t("Enter your name.", "अपना नाम लिखें।");
    if (data.businessName.trim().length < 2)
      e.businessName = t("Enter your business or brand name.", "अपने बिज़नेस या ब्रांड का नाम लिखें।");
    if (!isValidMobile(data.phone))
      e.phone = t("Enter a valid 10-digit WhatsApp mobile number.", "सही 10-अंकों का व्हाट्सएप मोबाइल नंबर डालें।");
    if (publicForm && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((data.contactEmail ?? "").trim()))
      e.contactEmail = t("Enter a valid email address.", "सही ईमेल पता डालें।");
    if (publicForm) {
      if ((data.locality ?? "").trim().length < 2)
        e.locality = t("Enter your area or locality.", "अपना इलाका लिखें।");
      if (!(Number(data.startingPrice) > 0))
        e.startingPrice = t("Enter your starting price in ₹.", "अपना शुरुआती दाम ₹ में लिखें।");
      if (data.maxGuests?.trim() && !(Number(data.maxGuests) > 0))
        e.maxGuests = t("Enter a number of guests, or leave it blank.", "मेहमानों की संख्या लिखें, या खाली छोड़ें।");
      if (food && data.fssaiNumber?.trim() && !/^\d{14}$/.test(data.fssaiNumber.trim()))
        e.fssaiNumber = t("FSSAI licence numbers are 14 digits.", "FSSAI लाइसेंस नंबर 14 अंकों का होता है।");
      if (data.socialLink?.trim() && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+\S*$/i.test(data.socialLink.trim()))
        e.socialLink = t("Paste a full link, e.g. instagram.com/yourpage", "पूरा लिंक डालें, जैसे instagram.com/yourpage");
      if (!data.consent)
        e.consent = t("Please agree so our team can contact you.", "कृपया सहमति दें ताकि हमारी टीम आपसे संपर्क कर सके।");
    }
    if (!data.serviceCategories.length && !(publicForm && others.length))
      e.serviceCategories = t("Pick at least one thing you offer.", "कम से कम एक सेवा चुनें।");
    if (food && !data.dietaryOffering)
      e.dietaryOffering = t("Is your kitchen veg, non-veg or both?", "आपका किचन वेज है, नॉन-वेज या दोनों?");
    if (wantsCall && !(callDate && callSlot))
      e.setupCall = t(
        "Pick a date and a time for the call, or choose \"I'll set it up myself\".",
        "कॉल के लिए तारीख और समय चुनें, या \"मैं खुद सेट करूँगा\" चुनें।",
      );
    setErrors(e);
    const first = firstErrorKey(e, FIELD_ORDER);
    if (first) {
      document.getElementById(`field-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    onSubmit();
  };

  return (
    <div className="animate-in fade-in duration-200" data-testid="quick-enroll">
      <StepHeading
        eyebrow={t("Join Bhojpatra · takes 2 minutes", "भोजपत्र से जुड़ें · 2 मिनट लगेंगे")}
        heading={t("Start selling on Bhojpatra", "भोजपत्र पर बेचना शुरू करें")}
        subtext={t(
          "Just the basics to get you in. Menu, prices and KYC come after, and our team can set up your storefront with you.",
          "शुरू करने के लिए बस ज़रूरी जानकारी। मेन्यू, दाम और KYC बाद में, और हमारी टीम आपके साथ आपका स्टोरफ़्रंट सेट कर सकती है।",
        )}
        mEyebrow={t("Takes 2 minutes", "2 मिनट लगेंगे")}
        mHeading={t("Join Bhojpatra", "भोजपत्र से जुड़ें")}
        mSubtext={t("Menu, prices & KYC come later.", "मेन्यू, दाम और KYC बाद में।")}
      />

      <ContentCard>
        <div className="form-grid-2">
          <div className="form-group" id="field-ownerName">
            <FormLabel htmlFor="qe-owner" required>
              {t("Your name", "आपका नाम")}
            </FormLabel>
            <input
              id="qe-owner"
              className="form-input"
              value={data.ownerName}
              autoComplete="name"
              onChange={(e) => {
                onChange({ ownerName: e.target.value.slice(0, 80) });
                clear("ownerName");
              }}
              placeholder={t("e.g. Ramesh Gupta", "उदा. रमेश गुप्ता")}
            />
            <FieldError>{errors.ownerName}</FieldError>
          </div>

          <div className="form-group" id="field-businessName">
            <FormLabel htmlFor="qe-biz" required>
              {t("Business / brand name", "बिज़नेस / ब्रांड का नाम")}
            </FormLabel>
            <input
              id="qe-biz"
              className="form-input"
              value={data.businessName}
              autoComplete="organization"
              onChange={(e) => {
                onChange({ businessName: e.target.value.slice(0, 120) });
                clear("businessName");
              }}
              placeholder={t("e.g. Royal Awadh Caterers", "उदा. रॉयल अवध कैटरर्स")}
            />
            <FieldError>{errors.businessName}</FieldError>
          </div>

          <div className="form-group" id="field-phone">
            <FormLabel htmlFor="qe-phone" required>
              {t("WhatsApp mobile", "व्हाट्सएप मोबाइल")}
            </FormLabel>
            <div className="input-with-prefix">
              <span className="input-prefix" style={{ padding: "6px 8px", flexShrink: 0 }}>
                +91
              </span>
              <input
                id="qe-phone"
                type="tel"
                inputMode="tel"
                className="form-input"
                value={data.phone}
                maxLength={16}
                autoComplete="tel-national"
                aria-invalid={Boolean(errors.phone) || undefined}
                onChange={(e) => {
                  onChange({ phone: e.target.value.replace(/[^\d+\s-]/g, "").slice(0, 16) });
                  clear("phone");
                }}
                onBlur={() => {
                  if (isValidMobile(data.phone)) onChange({ phone: normalizePhone(data.phone) });
                }}
                placeholder={t("10-digit mobile number", "10-अंकों का मोबाइल नंबर")}
              />
            </div>
            <FieldHint className="qe-hint">{t("We send booking requests here.", "बुकिंग की जानकारी यहीं भेजेंगे।")}</FieldHint>
            <FieldError>{errors.phone}</FieldError>
          </div>

          <div className="form-group">
            <FormLabel htmlFor="qe-city">{t("City", "शहर")}</FormLabel>
            <input id="qe-city" className="form-input" value={FIXED_PRIMARY_KITCHEN_CITY} readOnly aria-readonly="true" />
            <FieldHint className="qe-hint">{t("More cities coming soon.", "और शहर जल्द आ रहे हैं।")}</FieldHint>
          </div>
        </div>
        {publicForm && (
          <div className="form-group" id="field-contactEmail" style={{ marginTop: 12 }}>
            <FormLabel htmlFor="qe-email" required>
              {t("Email", "ईमेल")}
            </FormLabel>
            <input
              id="qe-email"
              type="email"
              className="form-input"
              value={data.contactEmail ?? ""}
              autoComplete="email"
              onChange={(e) => {
                onChange({ contactEmail: e.target.value.slice(0, 120) });
                clear("contactEmail");
              }}
              placeholder={t("you@example.com", "you@example.com")}
            />
            <FieldHint className="qe-hint">
              {t(
                "Your vendor login uses this email, so your details carry over when you sign in.",
                "आपका वेंडर लॉगिन इसी ईमेल से होगा, इसलिए आपकी जानकारी अपने आप जुड़ जाएगी।",
              )}
            </FieldHint>
            <FieldError>{errors.contactEmail}</FieldError>
          </div>
        )}
        {email && (
          <FieldHint className="qe-hint">
            {t("Signed in as", "इस खाते से:")} <strong>{email}</strong>
          </FieldHint>
        )}
      </ContentCard>

      <ContentCard id="field-serviceCategories">
        <FormLabel required>{t("What do you offer?", "आप क्या देते हैं?")}</FormLabel>
        <FieldHint className="qe-hint">{t("Tap all that apply.", "जो भी देते हैं, सब चुनें।")}</FieldHint>
        <div className="qe-services" role="group" aria-label={t("What do you offer?", "आप क्या देते हैं?")}>
          {services.map((s) => {
            const on = data.serviceCategories.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                className={`qe-service${on ? " active" : ""}`}
                aria-pressed={on}
                data-offering-key={s.id}
                onClick={() => toggleService(s.id)}
              >
                <span className="qe-service-icon" aria-hidden>
                  {s.icon}
                </span>
                <span className="qe-service-text">
                  <strong>{t(s.en, s.hi)}</strong>
                  <span>{t(s.subEn, s.subHi)}</span>
                </span>
                <span className="qe-service-check" aria-hidden>
                  {on ? "✓" : ""}
                </span>
              </button>
            );
          })}
        </div>
        {publicForm && (
          <div style={{ marginTop: 12 }}>
            <FormLabel htmlFor="qe-other">{t("Something else? Add your own", "कुछ और? खुद जोड़ें")}</FormLabel>
            <div className="flex gap-2">
              <input
                id="qe-other"
                className="form-input"
                value={otherDraft}
                maxLength={60}
                disabled={others.length >= 5}
                onChange={(e) => setOtherDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addOther();
                  }
                }}
                placeholder={t("e.g. Mehendi artist, DJ, Tent house", "उदा. मेहंदी आर्टिस्ट, डीजे, टेंट हाउस")}
              />
              <button
                type="button"
                className="shrink-0 rounded-full border border-maroon px-4 text-sm font-semibold text-maroon"
                onClick={addOther}
                disabled={!otherDraft.trim() || others.length >= 5}
              >
                {t("Add", "जोड़ें")}
              </button>
            </div>
            {others.length > 0 && (
              <div className="also-supply-chips" style={{ marginTop: 8 }} data-testid="fast-track-other-offerings">
                {others.map((o) => (
                  <ChoiceChip
                    key={o}
                    active
                    onClick={() => onChange({ otherOfferings: others.filter((x) => x !== o) })}
                  >
                    {o} ✕
                  </ChoiceChip>
                ))}
              </div>
            )}
            <FieldHint className="qe-hint">{t("Up to 5. Tap one to remove it.", "5 तक। हटाने के लिए उस पर टैप करें।")}</FieldHint>
          </div>
        )}
        <FieldError>{errors.serviceCategories}</FieldError>

        {food && (
          <div id="field-dietaryOffering" style={{ marginTop: 16 }}>
            <FormLabel required>{t("Your kitchen is", "आपका किचन")}</FormLabel>
            <div className="also-supply-chips">
              {DIETS.map((d) => (
                <ChoiceChip
                  key={d.id}
                  active={data.dietaryOffering === d.id}
                  onClick={() => {
                    onChange({ dietaryOffering: d.id });
                    clear("dietaryOffering");
                  }}
                >
                  {t(d.en, d.hi)}
                </ChoiceChip>
              ))}
            </div>
            <FieldError>{errors.dietaryOffering}</FieldError>
          </div>
        )}
      </ContentCard>

      {publicForm && (
        <ContentCard>
          <FormLabel>{t("About your business", "आपके बिज़नेस के बारे में")}</FormLabel>
          <div className="form-grid-2" style={{ marginTop: 8 }}>
            <div className="form-group" id="field-locality">
              <FormLabel htmlFor="qe-locality" required>
                {t("Area / locality", "इलाका")}
              </FormLabel>
              <input
                id="qe-locality"
                className="form-input"
                value={data.locality ?? ""}
                onChange={(e) => {
                  onChange({ locality: e.target.value.slice(0, 80) });
                  clear("locality");
                }}
                placeholder={t("e.g. Gomti Nagar", "उदा. गोमती नगर")}
              />
              <FieldError>{errors.locality}</FieldError>
            </div>
            <div className="form-group" id="field-startingPrice">
              <FormLabel htmlFor="qe-price" required>
                {t(`Starting price (₹ ${priceUnit})`, `शुरुआती दाम (₹ ${priceUnit})`)}
              </FormLabel>
              <input
                id="qe-price"
                type="number"
                inputMode="numeric"
                min={1}
                className="form-input"
                value={data.startingPrice ?? ""}
                onChange={(e) => {
                  onChange({ startingPrice: e.target.value.replace(/[^\d]/g, "").slice(0, 7) });
                  clear("startingPrice");
                }}
                placeholder={t("e.g. 450", "उदा. 450")}
              />
              <FieldHint className="qe-hint">{t("A rough figure is fine.", "अंदाज़न दाम भी चलेगा।")}</FieldHint>
              <FieldError>{errors.startingPrice}</FieldError>
            </div>
            <div className="form-group" id="field-maxGuests">
              <FormLabel htmlFor="qe-guests">{t("Largest event you can handle (guests, optional)", "सबसे बड़ा इवेंट (मेहमान, वैकल्पिक)")}</FormLabel>
              <input
                id="qe-guests"
                type="number"
                inputMode="numeric"
                min={1}
                className="form-input"
                value={data.maxGuests ?? ""}
                onChange={(e) => {
                  onChange({ maxGuests: e.target.value.replace(/[^\d]/g, "").slice(0, 6) });
                  clear("maxGuests");
                }}
                placeholder={t("e.g. 500", "उदा. 500")}
              />
              <FieldError>{errors.maxGuests}</FieldError>
            </div>
            {food && (
              <div className="form-group" id="field-fssaiNumber">
                <FormLabel htmlFor="qe-fssai">{t("FSSAI licence number (optional)", "FSSAI लाइसेंस नंबर (वैकल्पिक)")}</FormLabel>
                <input
                  id="qe-fssai"
                  inputMode="numeric"
                  className="form-input"
                  value={data.fssaiNumber ?? ""}
                  onChange={(e) => {
                    onChange({ fssaiNumber: e.target.value.replace(/[^\d]/g, "").slice(0, 14) });
                    clear("fssaiNumber");
                  }}
                  placeholder={t("14 digits", "14 अंक")}
                />
                <FieldError>{errors.fssaiNumber}</FieldError>
              </div>
            )}
            <div className="form-group" id="field-socialLink">
              <FormLabel htmlFor="qe-link">{t("Instagram or Google Maps link (optional)", "इंस्टाग्राम या गूगल मैप्स लिंक (वैकल्पिक)")}</FormLabel>
              <input
                id="qe-link"
                type="url"
                className="form-input"
                value={data.socialLink ?? ""}
                onChange={(e) => {
                  onChange({ socialLink: e.target.value.slice(0, 300) });
                  clear("socialLink");
                }}
                placeholder="instagram.com/yourpage"
              />
              <FieldError>{errors.socialLink}</FieldError>
            </div>
          </div>
          <div className="form-group" style={{ marginTop: 12 }}>
            <FormLabel htmlFor="qe-notes">{t("Anything else you'd like us to know? (optional)", "कुछ और बताना चाहते हैं? (वैकल्पिक)")}</FormLabel>
            <textarea
              id="qe-notes"
              className="form-input"
              rows={4}
              maxLength={1000}
              value={data.notes ?? ""}
              onChange={(e) => onChange({ notes: e.target.value.slice(0, 1000) })}
              placeholder={t(
                "e.g. Our speciality dishes, years in business, events we've done, best time to call",
                "उदा. हमारी खास डिश, कितने साल से काम, कौन से इवेंट किए, कॉल का सही समय",
              )}
            />
            <FieldHint className="qe-hint">{t(`${(data.notes ?? "").length}/1000`, `${(data.notes ?? "").length}/1000`)}</FieldHint>
          </div>
          <div style={{ marginTop: 12 }}>
            <FormLabel>{t("Where did you hear about us? (optional)", "आपको हमारे बारे में कहाँ से पता चला? (वैकल्पिक)")}</FormLabel>
            <div className="also-supply-chips" role="group" aria-label={t("Where did you hear about us?", "हमारे बारे में कहाँ से पता चला?")}>
              {HEARD_FROM.map((h) => (
                <ChoiceChip
                  key={h.id}
                  active={data.heardFrom === h.id}
                  onClick={() => onChange({ heardFrom: data.heardFrom === h.id ? undefined : h.id })}
                >
                  {t(h.en, h.hi)}
                </ChoiceChip>
              ))}
            </div>
          </div>
        </ContentCard>
      )}

      <ContentCard id="field-setupCall">
        <FormLabel>{t("Set up your storefront with our team", "हमारी टीम के साथ अपना स्टोरफ़्रंट सेट करें")}</FormLabel>
        <FieldHint className="qe-hint">
          {t(
            "Book a free call. A Bhojpatra team member adds your menu, prices and photos with you.",
            "मुफ़्त कॉल बुक करें। भोजपत्र टीम का सदस्य आपके साथ मेन्यू, दाम और फ़ोटो जोड़ेगा।",
          )}
        </FieldHint>
        <div className="also-supply-chips" style={{ marginTop: 8 }}>
          <ChoiceChip
            active={wantsCall}
            onClick={() => {
              setMode("call");
              pushCall(callDate, callSlot);
            }}
          >
            {t("Book a call", "कॉल बुक करें")}
          </ChoiceChip>
          <ChoiceChip
            active={mode === "self"}
            onClick={() => {
              setMode("self");
              onCallChange(null);
              clear("setupCall");
            }}
          >
            {t("I'll set it up myself", "मैं खुद सेट करूँगा")}
          </ChoiceChip>
        </div>

        {wantsCall && (
          <div className="form-grid-2" style={{ marginTop: 12 }}>
            <div className="form-group">
              <FormLabel required>{t("Date", "तारीख")}</FormLabel>
              <DatePicker
                valueIso={callDate}
                minDaysAhead={1}
                placeholder={t("Pick a date", "तारीख चुनें")}
                ariaLabel={t("Setup call date", "सेटअप कॉल की तारीख")}
                buttonClassName="form-input text-left"
                onChange={(d) => {
                  const iso = isoOf(d);
                  setCallDate(iso);
                  pushCall(iso, callSlot);
                }}
              />
              <FieldHint className="qe-hint">
                {t(`Any day in the next ${SETUP_CALL_MAX_DAYS} days.`, `अगले ${SETUP_CALL_MAX_DAYS} दिनों में कोई भी दिन।`)}
              </FieldHint>
            </div>
            <div className="form-group">
              <FormLabel required>{t("Time", "समय")}</FormLabel>
              <div className="also-supply-chips" role="group" aria-label={t("Setup call time", "सेटअप कॉल का समय")}>
                {SETUP_CALL_SLOTS.map((slot) => (
                  <ChoiceChip
                    key={slot}
                    active={callSlot === slot}
                    onClick={() => {
                      setCallSlot(slot);
                      pushCall(callDate, slot);
                    }}
                  >
                    {slot}
                  </ChoiceChip>
                ))}
              </div>
            </div>
          </div>
        )}
        <FieldError>{errors.setupCall}</FieldError>
      </ContentCard>

      {extra}

      {publicForm && (
        <ContentCard id="field-consent">
          <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-maroon"
              checked={Boolean(data.consent)}
              data-testid="fast-track-consent"
              onChange={(e) => {
                onChange({ consent: e.target.checked });
                clear("consent");
              }}
            />
            <span>
              {t(
                "I agree Bhojpatra can contact me on WhatsApp and phone about my listing, and use my files to set up my storefront.",
                "मैं सहमत हूँ कि भोजपत्र मेरी लिस्टिंग के बारे में व्हाट्सएप और फ़ोन पर संपर्क कर सकता है, और मेरी फ़ाइलों से मेरा स्टोरफ़्रंट सेट कर सकता है।",
              )}
            </span>
          </label>
          <FieldError>{errors.consent}</FieldError>
        </ContentCard>
      )}

      {serverError && (
        <div role="alert" className="vob-save-error">
          <span>{serverError}</span>
        </div>
      )}

      <FlowFooter
        hideBack
        onContinue={handleSubmit}
        saving={saving}
        continueLabel={t("Join Bhojpatra →", "भोजपत्र से जुड़ें →")}
        center={
          publicForm
            ? t("No login needed. We WhatsApp you within 24 hours.", "लॉगिन की ज़रूरत नहीं। 24 घंटे में व्हाट्सएप करेंगे।")
            : t("Menu, prices & KYC come next", "मेन्यू, दाम और KYC इसके बाद")
        }
      />
    </div>
  );
}
