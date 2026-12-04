"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useLang } from "@/lib/i18n";
import { useSiteContent } from "@/lib/sitePages";
import { useOccasions } from "@/lib/occasions";
import { useLocations, OTHER_LOCATION_ID } from "@/lib/locations";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import DatePicker from "@/components/DatePicker";
import { isValidEmail, isValidPhone } from "@/lib/validate";
import {
  BUDGET_BANDS,
  CALL_TIMES,
  FOOD_PREFS,
  MEAL_TIMES,
  SERVICE_STYLES,
  SPECIAL_MAX_GUESTS,
  SPECIAL_MIN_GUESTS,
  choiceLabel,
  type SpecialChoice,
} from "@/lib/specialEnquiry";

/** Event details the hero booking bar already collected — they prefill the
 *  form so the guest isn't asked twice. */
export interface EnquiryContext {
  occasion?: string;
  city?: string;
  eventDate?: string;
  guests?: string;
}

const OTHER = "other";

type FieldKey =
  | "occasion"
  | "eventDate"
  | "city"
  | "guests"
  | "mealTime"
  | "foodPreference"
  | "budgetPerPlate"
  | "name"
  | "phone"
  | "email";

/** Order the fields appear in — the first failing one gets scrolled to. */
const FIELD_ORDER: FieldKey[] = [
  "occasion",
  "eventDate",
  "city",
  "guests",
  "mealTime",
  "foodPreference",
  "budgetPerPlate",
  "name",
  "phone",
  "email",
];

/** Local calendar date → `YYYY-MM-DD` (never UTC). */
function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function prettyDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Bhojpatra Special — the curated-catering request form.
 *
 * Launch fields, in the order a catering expert needs them to call back with
 * a realistic quote:
 *  1. Event — occasion, date (or "not fixed yet"), meal, city, guests are
 *     required; venue / area is optional.
 *  2. Food & budget — food preference and per-plate budget are required;
 *     service style, notes and the guest's own custom menu PDF are optional.
 *  3. Contact — name and mobile are required; email and best call time are
 *     optional.
 *
 * "Send request" files it in Admin → Enquiries (source `custom-package`, PDF
 * linked) and emails the owners via /api/leads/enquiry-doc. The success screen
 * shows the request id and offers WhatsApp with the whole summary (wa.me can't
 * carry real attachments, so the PDF goes as a link).
 */
export function CuratedEnquiryForm({ context }: { context?: EnquiryContext } = {}) {
  const { t, lang } = useLang();
  const { contact } = useSiteContent();
  const occasions = useOccasions();
  const locations = useLocations();
  const label = (c: SpecialChoice) => (lang === "hi" ? c.hi : c.en);

  // Prefill: the hero hands over display names, so match them back to ids;
  // anything unmatched becomes "Other" with the name as free text.
  const [occasionId, setOccasionId] = useState("");
  const [occasionOther, setOccasionOther] = useState("");
  const [cityId, setCityId] = useState("");
  const [cityOther, setCityOther] = useState("");
  const [eventDate, setEventDate] = useState(context?.eventDate ?? "");
  const [dateFlexible, setDateFlexible] = useState(false);
  const [guests, setGuests] = useState(context?.guests ?? "");
  const [venue, setVenue] = useState("");
  const [mealTime, setMealTime] = useState("");
  const [foodPreference, setFoodPreference] = useState("");
  const [budgetPerPlate, setBudgetPerPlate] = useState("");
  const [serviceStyles, setServiceStyles] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [callTime, setCallTime] = useState("anytime");

  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ id?: string; docUrl?: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Apply the hero's names once the option lists are known.
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current) return;
    prefilled.current = true;
    const norm = (s: string) => s.trim().toLowerCase();
    if (context?.occasion) {
      const hit = occasions.find((o) => norm(o.name) === norm(context.occasion!) || norm(o.nameHi) === norm(context.occasion!));
      /* eslint-disable react-hooks/set-state-in-effect -- one-time prefill from the hero */
      if (hit) setOccasionId(hit.id);
      else {
        setOccasionId(OTHER);
        setOccasionOther(context.occasion);
      }
    }
    if (context?.city) {
      const hit = locations.find((l) => norm(l.name) === norm(context.city!) || norm(l.nameHi) === norm(context.city!));
      if (hit && hit.id !== OTHER_LOCATION_ID) setCityId(hit.id);
      else {
        setCityId(OTHER);
        setCityOther(context.city);
      }
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [context, occasions, locations]);

  const occasionOptions = [
    ...occasions.map((o) => ({ value: o.id, label: lang === "hi" && o.nameHi ? o.nameHi : o.name })),
    { value: OTHER, label: t("Other", "अन्य") },
  ];
  const cityOptions = [
    ...locations
      .filter((l) => l.id !== OTHER_LOCATION_ID)
      .map((l) => ({ value: l.id, label: lang === "hi" && l.nameHi ? l.nameHi : l.name })),
    { value: OTHER, label: t("Other city", "अन्य शहर") },
  ];

  // English names travel to the server (admin + email read in English).
  const occasionName =
    occasionId === OTHER ? occasionOther.trim() : occasions.find((o) => o.id === occasionId)?.name ?? "";
  const cityName =
    cityId === OTHER ? cityOther.trim() : locations.find((l) => l.id === cityId)?.name ?? "";

  const multiParams = new URLSearchParams();
  if (eventDate && !dateFlexible) multiParams.set("date", eventDate);
  if (guests) multiParams.set("guests", guests);
  const multiHref = `/book${multiParams.size ? `?${multiParams.toString()}` : ""}`;

  function clearError(k: FieldKey) {
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ""; // let the same file be re-picked after an error
    if (!f) return;
    setFileError(null);
    if (f.type && f.type !== "application/pdf") {
      setFileError(t("Please upload a PDF file.", "कृपया एक PDF फ़ाइल अपलोड करें।"));
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setFileError(t("File is too large — maximum 5 MB.", "फ़ाइल बहुत बड़ी है — अधिकतम 5 MB।"));
      return;
    }
    setFile(f);
  }

  function validate(): Partial<Record<FieldKey, string>> {
    const e: Partial<Record<FieldKey, string>> = {};
    if (!occasionName) e.occasion = t("Choose the occasion.", "अवसर चुनें।");
    if (!dateFlexible && !eventDate)
      e.eventDate = t("Pick a date, or tick “Date not fixed yet”.", "तारीख चुनें, या “तारीख तय नहीं” चुनें।");
    if (!cityName) e.city = t("Choose the city.", "शहर चुनें।");
    const g = Number(guests);
    if (!Number.isInteger(g) || g < SPECIAL_MIN_GUESTS || g > SPECIAL_MAX_GUESTS)
      e.guests = t(
        `Enter ${SPECIAL_MIN_GUESTS} – ${SPECIAL_MAX_GUESTS.toLocaleString("en-IN")} guests.`,
        `${SPECIAL_MIN_GUESTS} – ${SPECIAL_MAX_GUESTS.toLocaleString("en-IN")} मेहमान लिखें।`,
      );
    if (!mealTime) e.mealTime = t("Choose the meal.", "भोजन का समय चुनें।");
    if (!foodPreference) e.foodPreference = t("Choose a food preference.", "खाने की पसंद चुनें।");
    if (!budgetPerPlate) e.budgetPerPlate = t("Choose a budget per plate.", "प्रति प्लेट बजट चुनें।");
    if (name.trim().length < 2) e.name = t("Enter your name.", "अपना नाम लिखें।");
    if (!isValidPhone(phone.trim()))
      e.phone = t("Enter a valid 10-digit mobile number.", "सही 10 अंकों का मोबाइल नंबर लिखें।");
    if (email.trim() && !isValidEmail(email.trim()))
      e.email = t("Enter a valid email, or leave it blank.", "सही ईमेल लिखें, या खाली छोड़ें।");
    return e;
  }

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setFormError(null);
    const found = validate();
    setErrors(found);
    const first = FIELD_ORDER.find((k) => found[k]);
    if (first) {
      formRef.current
        ?.querySelector(`[data-field="${first}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSending(true);
    try {
      const form = new FormData();
      form.append("form", "special");
      form.append("name", name.trim());
      form.append("phone", phone.trim());
      if (email.trim()) form.append("email", email.trim());
      form.append("occasion", occasionName);
      form.append("city", cityName);
      if (venue.trim()) form.append("venue", venue.trim());
      if (dateFlexible) form.append("dateFlexible", "1");
      else form.append("eventDate", eventDate);
      form.append("guests", String(Number(guests)));
      form.append("mealTime", mealTime);
      form.append("foodPreference", foodPreference);
      form.append("budgetPerPlate", budgetPerPlate);
      for (const s of serviceStyles) form.append("serviceStyles", s);
      form.append("callTime", callTime);
      if (note.trim()) form.append("message", note.trim());
      if (file) form.append("file", file);
      const res = await fetch("/api/leads/enquiry-doc", { method: "POST", body: form });
      const body = (await res.json().catch(() => null)) as { id?: string; url?: string; error?: string } | null;
      if (!res.ok) throw new Error(body?.error);
      setSent({ id: body?.id, docUrl: body?.url });
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      setFormError(
        (err instanceof Error && err.message) ||
          t("Couldn't send. Please check your connection and try again.", "भेजा नहीं जा सका। कृपया कनेक्शन देखकर फिर से कोशिश करें।"),
      );
    } finally {
      setSending(false);
    }
  }

  // Summary lines — shown after sending and folded into the WhatsApp text.
  const summary: [string, string][] = [
    [t("Occasion", "अवसर"), occasionName],
    [t("Date", "तारीख"), dateFlexible ? t("Not fixed yet", "अभी तय नहीं") : eventDate ? prettyDate(eventDate) : ""],
    [t("Meal", "भोजन"), choiceLabel(MEAL_TIMES, mealTime)],
    [t("City", "शहर"), [cityName, venue.trim()].filter(Boolean).join(" · ")],
    [t("Guests", "मेहमान"), guests],
    [t("Food", "खाना"), choiceLabel(FOOD_PREFS, foodPreference)],
    [t("Budget / plate", "बजट / प्लेट"), choiceLabel(BUDGET_BANDS, budgetPerPlate)],
    [t("Service", "सर्विस"), serviceStyles.map((s) => choiceLabel(SERVICE_STYLES, s)).join(", ")],
  ].filter((r): r is [string, string] => Boolean(r[1]));

  const waText = [
    t("Hi Bhojpatra, I'd like a Bhojpatra Special plan for my event.", "नमस्ते भोजपत्र, मुझे अपने इवेंट के लिए भोजपत्र स्पेशल प्लान चाहिए।"),
    sent?.id && `${t("Request ID", "रिक्वेस्ट आईडी")}: ${sent.id}`,
    `${t("Name", "नाम")}: ${name.trim()}`,
    summary.map(([k, v]) => `${k}: ${v}`).join("\n"),
    note.trim(),
    sent?.docUrl &&
      // Only reachable after a client-side upload, so window is safe here.
      `${t("My custom menu PDF:", "मेरा कस्टम मेन्यू PDF:")} ${new URL(sent.docUrl, window.location.origin).href}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  const waLink = `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(waText)}`;

  const multiLink = (
    <Link
      href={multiHref}
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon underline-offset-4 hover:underline"
    >
      <ClocheGlyph className="h-4 w-4 shrink-0" />
      {t("Or build a Multi-Brand Feast yourself →", "या खुद मल्टी-ब्रांड भोज बनाएं →")}
    </Link>
  );

  if (sent) {
    const when =
      callTime && callTime !== "anytime"
        ? t(` — ${choiceLabel(CALL_TIMES, callTime).toLowerCase()}, as you asked`, ` — आपके बताए समय पर`)
        : "";
    return (
      <div ref={formRef as never} className="rounded-card border border-maroon/20 bg-cream/40 px-5 py-6 text-center sm:px-6">
        <p className="font-display text-xl text-maroon">{t("Request received!", "रिक्वेस्ट मिल गई!")}</p>
        {sent.id && (
          <p className="mt-1 text-xs font-semibold tracking-wide text-ink">
            {t("Request ID", "रिक्वेस्ट आईडी")}: {sent.id}
          </p>
        )}
        <p className="mt-2 text-sm text-ink-soft">
          {t(
            `A Bhojpatra catering expert will call you on +91 ${phone.trim()} within 24 hours${when} with menu options and a per-plate quote.`,
            `भोजपत्र के कैटरिंग विशेषज्ञ 24 घंटे में +91 ${phone.trim()} पर कॉल करेंगे${when}, मेन्यू विकल्प और प्रति प्लेट कोटेशन के साथ।`,
          )}
        </p>
        <dl className="mx-auto mt-4 grid max-w-sm grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-white px-4 py-3 text-left text-xs ring-1 ring-maroon/15">
          {summary.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="font-semibold text-ink">{k}</dt>
              <dd className="text-ink-soft">{v}</dd>
            </div>
          ))}
          {file && (
            <div className="contents">
              <dt className="font-semibold text-ink">{t("Menu", "मेन्यू")}</dt>
              <dd className="truncate text-ink-soft">{file.name}</dd>
            </div>
          )}
        </dl>
        <div className="mt-5 flex flex-col items-center gap-3">
          <Button href={waLink} target="_blank" rel="noopener noreferrer" leftIcon={<WhatsAppIcon className="h-4 w-4" />}>
            <span className="font-display">{t("Also chat on WhatsApp", "व्हाट्सएप पर भी चैट करें")}</span>
          </Button>
          {multiLink}
        </div>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      className="rounded-card border border-maroon/20 bg-cream/40 px-4 py-5 text-left sm:px-6"
    >
      <p className="font-display text-xl text-maroon">{t("Bhojpatra Special", "भोजपत्र स्पेशल")}</p>
      <p className="mt-1 text-sm text-ink-soft">
        {t(
          "Catering curated by our experts for weddings and big celebrations. Share your event details and our team will call you with menu options and a per-plate quote.",
          "शादियों और बड़े उत्सवों के लिए हमारे विशेषज्ञों की खास कैटरिंग। अपने इवेंट की जानकारी दें, हमारी टीम मेन्यू विकल्प और प्रति प्लेट कोटेशन के साथ कॉल करेगी।",
        )}
      </p>

      {/* 1 · Event */}
      <FormSection n={1} title={t("Your event", "आपका इवेंट")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div data-field="occasion" className="space-y-2">
            <Field label={t("Occasion", "अवसर")} required error={errors.occasion}>
              <Select
                value={occasionId}
                onChange={(v) => {
                  setOccasionId(v);
                  clearError("occasion");
                }}
                options={occasionOptions}
                placeholder={t("Select occasion", "अवसर चुनें")}
                ariaLabel={t("Occasion", "अवसर")}
              />
            </Field>
            {occasionId === OTHER && (
              <Input
                value={occasionOther}
                onChange={(e) => {
                  setOccasionOther(e.target.value);
                  clearError("occasion");
                }}
                maxLength={80}
                aria-label={t("Name the occasion", "अवसर का नाम")}
                placeholder={t("e.g. Mundan, Griha Pravesh", "जैसे मुंडन, गृह प्रवेश")}
              />
            )}
          </div>

          <div data-field="eventDate">
            <Field label={t("Event date", "इवेंट की तारीख")} required={!dateFlexible} error={errors.eventDate}>
              <div className={dateFlexible ? "pointer-events-none opacity-50" : ""}>
                <DatePicker
                  valueIso={eventDate || undefined}
                  onChange={(d) => {
                    setEventDate(ymd(d));
                    clearError("eventDate");
                  }}
                  minDaysAhead={1}
                  placeholder={t("Pick a date", "तारीख चुनें")}
                  ariaLabel={t("Event date", "इवेंट की तारीख")}
                  buttonClassName="w-full min-h-11 rounded-control border border-cream-3 bg-cream/40 px-3.5 py-2.5 pr-10 text-left text-sm text-ink"
                  iconClassName="right-3.5"
                />
              </div>
            </Field>
            <label className="mt-1.5 inline-flex cursor-pointer items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={dateFlexible}
                onChange={(e) => {
                  setDateFlexible(e.target.checked);
                  clearError("eventDate");
                }}
                className="h-4 w-4 accent-maroon"
              />
              {t("Date not fixed yet", "तारीख अभी तय नहीं")}
            </label>
          </div>

          <div data-field="city" className="space-y-2">
            <Field label={t("City", "शहर")} required error={errors.city}>
              <Select
                value={cityId}
                onChange={(v) => {
                  setCityId(v);
                  clearError("city");
                }}
                options={cityOptions}
                placeholder={t("Select city", "शहर चुनें")}
                ariaLabel={t("City", "शहर")}
              />
            </Field>
            {cityId === OTHER && (
              <Input
                value={cityOther}
                onChange={(e) => {
                  setCityOther(e.target.value);
                  clearError("city");
                }}
                maxLength={80}
                aria-label={t("Your city", "आपका शहर")}
                placeholder={t("Your city", "आपका शहर")}
              />
            )}
          </div>

          <div data-field="guests">
            <Field
              label={t("Number of guests", "मेहमानों की संख्या")}
              required
              error={errors.guests}
              hint={t("An estimate is fine", "अनुमान भी चलेगा")}
            >
              <Input
                value={guests}
                onChange={(e) => {
                  setGuests(e.target.value.replace(/\D/g, "").slice(0, 5));
                  clearError("guests");
                }}
                inputMode="numeric"
                placeholder={t("e.g. 300", "जैसे 300")}
                error={!!errors.guests}
              />
            </Field>
          </div>
        </div>

        <div data-field="mealTime" className="mt-3">
          <ChoiceGroup
            legend={t("Meal", "भोजन")}
            required
            error={errors.mealTime}
            options={MEAL_TIMES}
            label={label}
            selected={mealTime ? [mealTime] : []}
            onToggle={(id) => {
              setMealTime(id);
              clearError("mealTime");
            }}
          />
        </div>

        <div className="mt-3">
          <Field label={t("Venue or area (optional)", "वेन्यू या इलाका (वैकल्पिक)")}>
            <Input
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              maxLength={200}
              placeholder={t("e.g. Hotel name, or Gomti Nagar", "जैसे होटल का नाम, या गोमती नगर")}
            />
          </Field>
        </div>
      </FormSection>

      {/* 2 · Food & budget */}
      <FormSection n={2} title={t("Food & budget", "खाना और बजट")}>
        <div data-field="foodPreference">
          <ChoiceGroup
            legend={t("Food preference", "खाने की पसंद")}
            required
            error={errors.foodPreference}
            options={FOOD_PREFS}
            label={label}
            selected={foodPreference ? [foodPreference] : []}
            onToggle={(id) => {
              setFoodPreference(id);
              clearError("foodPreference");
            }}
          />
        </div>
        <div data-field="budgetPerPlate" className="mt-3">
          <ChoiceGroup
            legend={t("Budget per plate", "प्रति प्लेट बजट")}
            required
            error={errors.budgetPerPlate}
            options={BUDGET_BANDS}
            label={label}
            selected={budgetPerPlate ? [budgetPerPlate] : []}
            onToggle={(id) => {
              setBudgetPerPlate(id);
              clearError("budgetPerPlate");
            }}
          />
        </div>
        <div className="mt-3">
          <ChoiceGroup
            legend={t("Service style (optional, pick any)", "सर्विस का तरीका (वैकल्पिक, कई चुनें)")}
            multi
            options={SERVICE_STYLES}
            label={label}
            selected={serviceStyles}
            onToggle={(id) =>
              setServiceStyles((cur) => (cur.includes(id) ? cur.filter((s) => s !== id) : [...cur, id]))
            }
          />
        </div>
        <div className="mt-3">
          <Field label={t("Cuisines, must-have dishes or anything else (optional)", "व्यंजन, ज़रूरी डिश या कुछ और (वैकल्पिक)")}>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={1000}
              className="min-h-20"
              placeholder={t(
                "e.g. Awadhi + South Indian, live chaat counter, no onion-garlic for one counter",
                "जैसे अवधी + साउथ इंडियन, लाइव चाट काउंटर, एक काउंटर बिना प्याज़-लहसुन",
              )}
            />
          </Field>
        </div>

        <div className="mt-3">
          <span className="mb-1.5 block text-caption font-semibold text-ink">
            {t("Your custom menu (optional)", "आपका कस्टम मेन्यू (वैकल्पिक)")}
          </span>
          {file ? (
            <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-white px-4 py-2 text-xs text-ink shadow-card ring-1 ring-maroon/25">
              <PdfIcon className="h-3.5 w-3.5 shrink-0 text-maroon" />
              <span className="max-w-48 truncate font-semibold">{file.name}</span>
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label={t("Remove attached PDF", "जोड़ी गई PDF हटाएँ")}
                className="ml-1 leading-none text-maroon transition hover:opacity-70"
              >
                ✕
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-dashed border-maroon/40 bg-white px-4 py-2 text-xs font-semibold text-maroon transition-all duration-300 hover:bg-cream/60 active:scale-95"
            >
              <PdfIcon className="h-3.5 w-3.5 shrink-0" />
              {t("Attach menu & budget PDF (max 5 MB)", "मेन्यू और बजट PDF जोड़ें (अधिकतम 5 MB)")}
            </button>
          )}
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" onChange={onPick} className="hidden" />
          {fileError && <p className="mt-1 text-caption font-medium text-maroon">{fileError}</p>}
        </div>
      </FormSection>

      {/* 3 · Contact */}
      <FormSection n={3} title={t("Your details", "आपकी जानकारी")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div data-field="name">
            <Field label={t("Full name", "पूरा नाम")} required error={errors.name}>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError("name");
                }}
                maxLength={80}
                autoComplete="name"
                error={!!errors.name}
              />
            </Field>
          </div>
          <div data-field="phone">
            <Field label={t("Mobile number", "मोबाइल नंबर")} required error={errors.phone}>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-soft">+91</span>
                <Input
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\D/g, "").slice(-10));
                    clearError("phone");
                  }}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  className="pl-12"
                  error={!!errors.phone}
                />
              </div>
            </Field>
          </div>
          <div data-field="email">
            <Field label={t("Email (optional)", "ईमेल (वैकल्पिक)")} error={errors.email} hint={t("For the written quote", "लिखित कोटेशन के लिए")}>
              <Input
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError("email");
                }}
                type="email"
                autoComplete="email"
                maxLength={160}
                error={!!errors.email}
              />
            </Field>
          </div>
          <div>
            <Field label={t("Best time to call", "कॉल का सही समय")}>
              <Select
                value={callTime}
                onChange={setCallTime}
                options={CALL_TIMES.map((c) => ({ value: c.id, label: label(c) }))}
                ariaLabel={t("Best time to call", "कॉल का सही समय")}
              />
            </Field>
          </div>
        </div>
      </FormSection>

      {formError && (
        <p role="alert" className="mt-4 rounded-lg border border-maroon/30 bg-white px-3 py-2 text-sm font-semibold text-maroon">
          {formError}
        </p>
      )}
      {Object.values(errors).some(Boolean) && !formError && (
        <p role="alert" className="mt-4 text-sm font-semibold text-maroon">
          {t("Please fill the highlighted fields.", "कृपया लाल निशान वाले फ़ील्ड भरें।")}
        </p>
      )}

      <p className="mt-4 text-caption text-ink-soft">
        {t(
          "No payment now. By sending, you agree that Bhojpatra may call or WhatsApp you about this event.",
          "अभी कोई भुगतान नहीं। भेजकर आप सहमत हैं कि भोजपत्र इस इवेंट के बारे में आपको कॉल या व्हाट्सएप कर सकता है।",
        )}
      </p>
      <div className="mt-3 flex flex-col-reverse items-center gap-3 sm:flex-row sm:justify-between">
        {multiLink}
        <Button type="submit" loading={sending} className="w-full sm:w-auto">
          <span className="font-display">{t("Send request", "रिक्वेस्ट भेजें")}</span>
        </Button>
      </div>
    </form>
  );
}

/** Numbered form section heading + body. */
function FormSection({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="mt-5 border-t border-maroon/15 pt-4">
      <legend className="sr-only">{title}</legend>
      <p aria-hidden="true" className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-maroon text-[11px] text-white">{n}</span>
        {title}
      </p>
      {children}
    </fieldset>
  );
}

/** Pill choices — radio semantics, or checkbox with `multi`. */
function ChoiceGroup({
  legend,
  options,
  label,
  selected,
  onToggle,
  multi = false,
  required = false,
  error,
}: {
  legend: string;
  options: SpecialChoice[];
  label: (c: SpecialChoice) => string;
  selected: string[];
  onToggle: (id: string) => void;
  multi?: boolean;
  required?: boolean;
  error?: string;
}) {
  return (
    <div role={multi ? "group" : "radiogroup"} aria-label={legend}>
      <span className="mb-1.5 block text-caption font-semibold text-ink">
        {legend}
        {required && <span className="text-maroon"> *</span>}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((c) => {
          const on = selected.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={on}
              onClick={() => onToggle(c.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon ${
                on
                  ? "border-maroon bg-maroon text-white"
                  : error
                    ? "border-maroon/60 bg-white text-ink hover:text-maroon"
                    : "border-cream-3 bg-white text-ink hover:border-maroon hover:text-maroon"
              }`}
            >
              {label(c)}
            </button>
          );
        })}
      </div>
      {error && <span className="mt-1 block text-caption font-medium text-maroon">{error}</span>}
    </div>
  );
}

/** The same form in a dialog (bottom sheet on phones), scrollable. */
export function CuratedEnquiryPopup({
  open,
  onClose,
  context,
}: {
  open: boolean;
  onClose: () => void;
  context?: EnquiryContext;
}) {
  const { t } = useLang();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- portal target exists only after mount
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!mounted || !open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label={t("Close", "बंद करें")}
        onClick={onClose}
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Bhojpatra Special request", "भोजपत्र स्पेशल रिक्वेस्ट")}
        className="relative z-10 max-h-[92dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-sheet bg-white p-3 pt-12 pb-[calc(0.75rem+var(--safe-bottom))] shadow-modal sm:max-h-[90vh] sm:rounded-card sm:p-4 sm:pt-12"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Close", "बंद करें")}
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white text-maroon ring-1 ring-maroon/20 transition hover:bg-cream/60"
        >
          ✕
        </button>
        <CuratedEnquiryForm context={context} />
      </div>
    </div>,
    document.body,
  );
}

/** WhatsApp glyph — rendered in a single brand colour via currentColor. */
export function WhatsAppIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51l-.57-.01c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.06 2.87 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.69.25-1.28.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.46 9.46 0 01-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.45 9.45 0 01-1.45-5.04c0-5.22 4.25-9.47 9.48-9.47 2.53 0 4.91.99 6.7 2.78a9.42 9.42 0 012.77 6.7c0 5.22-4.25 9.47-9.47 9.47zm8.06-17.53A11.36 11.36 0 0012.04.5C5.76.5.65 5.61.65 11.89c0 2.01.53 3.98 1.53 5.71L.5 23.5l6.05-1.59a11.35 11.35 0 005.49 1.4h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.18-5.9-3.34-8.05z" />
    </svg>
  );
}

/** Document/paperclip glyph for the PDF attach control — currentColor. */
function PdfIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
    </svg>
  );
}

/** Covered-dish glyph for the Multi-Brand link — currentColor. */
function ClocheGlyph({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6M10 6h4" />
    </svg>
  );
}
