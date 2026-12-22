"use client";

import { LineIcon } from "@/components/glyphs";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useLang } from "@/lib/i18n";
import { cities } from "@/lib/data";
import { Button, Card, controlClass } from "@/components/ui";
import {
  VENUE_TYPES,
  VENUE_SPACE_CATALOG,
  VENUE_MAX_IMAGES,
  VENUE_LAWN_PREMIUM,
  VENUE_ROOM_RATE,
  DEFAULT_VENUE_IMAGE,
  parseVenuePrice,
  formatVenuePrice,
  isServableVenueImage,
  venueCityName,
  clampUnits,
  VENUE_DEFAULT_ROOMS,
  VENUE_MAX_UNITS,
  VENUE_MAX_SPACE_UNITS,
  VENUE_AMENITIES,
  VENUE_DESCRIPTION_MAX,
  VENUE_MAX_TYPES,
  VENUE_MAX_AMENITIES,
  VENUE_CUSTOM_MAX_LEN,
  cleanVenueLabel,
  venueTypeLabel,
  venueTypesOf,
  type VenueRecord,
  type VenueSpaceKey,
  type VenueCatering,
} from "@/lib/venues";

const inputClass = "mt-1.5 " + controlClass;

/** One row of the "Spaces & pricing" fieldset — offered on/off, its fee, and
 *  how many the venue has (2 lawns list separately; 10 rooms cap the counter). */
interface SpaceForm {
  key: VenueSpaceKey;
  on: boolean;
  price: string;
  units: string;
}

interface VenueForm {
  id: string;
  name: string;
  /** Picked venue types, primary first (catalogue or owner-typed). */
  types: string[];
  city: string;
  location: string;
  capacity: string;
  catering: VenueCatering | "";
  description: string;
  amenities: string[];
  spaces: SpaceForm[];
  images: string[];
}

/** A fresh blank form — a factory so resets never share nested arrays. */
function freshForm(): VenueForm {
  return {
    id: "",
    name: "",
    types: [VENUE_TYPES[0]],
    city: "",
    location: "",
    capacity: "",
    catering: "",
    description: "",
    amenities: [],
    spaces: VENUE_SPACE_CATALOG.map((c) => ({
      key: c.key,
      on: c.key === "banquet",
      price: "",
      units: c.key === "rooms" ? String(VENUE_DEFAULT_ROOMS) : "1",
    })),
    images: [],
  };
}

/**
 * "My Venue" — where a Venue-Owner partner publishes the venues they list on
 * Bhojpatra. Each published venue goes live on /venues, becomes selectable and
 * bookable, and its bookings are credited back to this partner's code.
 */
export default function VenuePanel({
  code,
  name,
  venues,
  loading,
  onSaved,
}: {
  code: string;
  name?: string;
  /** This owner's venues — loaded once by the Partner Portal and shared with
   *  its Home summary and nav count. */
  venues: VenueRecord[];
  loading: boolean;
  /** A venue was created or edited; the portal upserts it into its list. */
  onSaved: (venue: VenueRecord) => void;
}) {
  const { t, lang } = useLang();
  const [form, setForm] = useState<VenueForm>(freshForm);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  /** The venue name given at signup (partner record) — prefills a first venue. */
  const [signupVenueName, setSignupVenueName] = useState("");

  useEffect(() => {
    if (!code) return;
    let live = true;
    fetch(`/api/partners/${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { partner?: { businessName?: string } } | null) => {
        if (live && d?.partner?.businessName) setSignupVenueName(d.partner.businessName);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [code]);

  function update<K extends keyof VenueForm>(key: K, value: VenueForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function setSpace(
    key: VenueSpaceKey,
    patch: Partial<Pick<SpaceForm, "on" | "price" | "units">>,
  ) {
    setForm((prev) => ({
      ...prev,
      spaces: prev.spaces.map((s) => (s.key === key ? { ...s, ...patch } : s)),
    }));
  }

  function addImages(urls: string[]) {
    setForm((prev) => ({
      ...prev,
      images: [...new Set([...prev.images, ...urls])].slice(0, VENUE_MAX_IMAGES),
    }));
  }

  function removeImage(url: string) {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((u) => u !== url),
    }));
  }

  /** Move a photo to the front — the first photo is the listing's cover. */
  function makeCover(url: string) {
    setForm((prev) => ({
      ...prev,
      images: [url, ...prev.images.filter((u) => u !== url)],
    }));
  }

  function startNew() {
    // A first venue starts with the name given at signup.
    setForm({ ...freshForm(), name: venues.length ? "" : signupVenueName });
    setError("");
    setLinkDraft("");
    setShowForm(true);
  }

  function startEdit(v: VenueRecord) {
    // Legacy records (saved before per-space pricing) mirror the derived trio
    // customers already see, so an untouched save keeps parity.
    const legacyDerived: Partial<Record<VenueSpaceKey, number>> = {
      banquet: v.price,
      lawn: Math.round(v.price * VENUE_LAWN_PREMIUM),
      rooms: Math.max(2000, Math.round((v.price * VENUE_ROOM_RATE) / 500) * 500),
    };
    setForm({
      id: v.id,
      name: v.name,
      types: venueTypesOf(v),
      city: v.city,
      location: v.location,
      capacity: v.capacity,
      catering: v.catering ?? "",
      description: v.description ?? "",
      amenities: v.amenities ?? [],
      spaces: VENUE_SPACE_CATALOG.map((c) => {
        const saved = v.spaces?.find((s) => s.key === c.key);
        const price = v.spaces?.length ? saved?.price : legacyDerived[c.key];
        return {
          key: c.key,
          on: price != null,
          price: price != null ? String(price) : "",
          units: String(
            saved?.units ?? (c.key === "rooms" ? VENUE_DEFAULT_ROOMS : 1),
          ),
        };
      }),
      images: (v.images?.length ? v.images : [v.image]).filter(
        (src) => src && src !== DEFAULT_VENUE_IMAGE,
      ),
    });
    setError("");
    setLinkDraft("");
    setShowForm(true);
  }

  /** Upload picked files one by one; each returns a same-origin photo URL. */
  async function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // allow re-picking the same file after a remove
    if (!files.length) return;
    setError("");
    const room = VENUE_MAX_IMAGES - form.images.length;
    if (room <= 0) {
      setError(
        t(
          `You can add up to ${VENUE_MAX_IMAGES} photos.`,
          `आप ${VENUE_MAX_IMAGES} फ़ोटो तक जोड़ सकते हैं।`,
        ),
      );
      return;
    }
    setUploading(true);
    try {
      for (const file of files.slice(0, room)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/venues/photo", { method: "POST", body: fd });
        const data = (await res.json().catch(() => null)) as
          | { url?: string; error?: string }
          | null;
        if (!res.ok || !data?.url) {
          setError(
            data?.error ??
              t("Couldn't upload that photo. Try again.", "फ़ोटो अपलोड नहीं हुई। फिर कोशिश करें।"),
          );
          break;
        }
        addImages([data.url]);
      }
    } finally {
      setUploading(false);
    }
  }

  /** Add a pasted image link — validated against the hosts the site can serve. */
  function addLink() {
    const url = linkDraft.trim();
    if (!url) return;
    if (form.images.length >= VENUE_MAX_IMAGES) {
      setError(
        t(
          `You can add up to ${VENUE_MAX_IMAGES} photos.`,
          `आप ${VENUE_MAX_IMAGES} फ़ोटो तक जोड़ सकते हैं।`,
        ),
      );
      return;
    }
    if (!isServableVenueImage(url)) {
      setError(
        t(
          "We can't use that photo link. Paste a direct image address from Unsplash (right-click the photo → Copy Image Address), or upload the photo instead.",
          "यह फ़ोटो लिंक काम नहीं करेगा। Unsplash से सीधी इमेज लिंक पेस्ट करें (फ़ोटो पर राइट-क्लिक → Copy Image Address), या फ़ोटो अपलोड करें।",
        ),
      );
      return;
    }
    setError("");
    addImages([url]);
    setLinkDraft("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) {
      setError(t("Please enter a venue name.", "कृपया वेन्यू का नाम दर्ज करें।"));
      return;
    }
    if (form.types.length === 0) {
      setError(t("Please choose at least one venue type.", "कृपया कम से कम एक वेन्यू प्रकार चुनें।"));
      return;
    }
    if (!form.city) {
      setError(t("Please choose a city.", "कृपया एक शहर चुनें।"));
      return;
    }
    // At least one bookable (non-rooms) space with a valid fee; every ticked
    // space needs a price. The cheapest bookable fee becomes the headline.
    const chosen = form.spaces.filter((s) => s.on);
    const bookableChosen = chosen.filter((s) => s.key !== "rooms");
    if (!bookableChosen.length) {
      setError(
        t(
          "Offer at least one bookable space (hall, lawn…).",
          "कम से कम एक बुक करने योग्य स्थान चुनें (हॉल, लॉन…)।",
        ),
      );
      return;
    }
    if (chosen.some((s) => parseVenuePrice(s.price) <= 0)) {
      setError(
        t(
          "Enter a valid price for every space you offer.",
          "हर चुने हुए स्थान की सही कीमत दर्ज करें।",
        ),
      );
      return;
    }
    const price = Math.min(...bookableChosen.map((s) => parseVenuePrice(s.price)));

    setSaving(true);
    try {
      const res = await fetch("/api/venues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: form.id || undefined,
          ownerCode: code,
          ownerName: name,
          name: form.name.trim(),
          type: form.types[0],
          types: form.types,
          city: form.city,
          location: form.location.trim(),
          capacity: form.capacity.trim(),
          catering: form.catering || undefined,
          description: form.description.trim() || undefined,
          amenities: form.amenities,
          price,
          spaces: chosen.map((s) => ({
            key: s.key,
            price: parseVenuePrice(s.price),
            units: clampUnits(
              s.units,
              s.key === "rooms" ? VENUE_MAX_UNITS : VENUE_MAX_SPACE_UNITS,
            ),
          })),
          images: form.images,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { venue?: VenueRecord; error?: string }
        | null;
      if (!res.ok || !data?.venue) {
        setError(
          data?.error ??
            t("Couldn't publish the venue. Try again.", "वेन्यू प्रकाशित नहीं हुआ। फिर कोशिश करें।"),
        );
        return;
      }
      // Upsert into the portal's list (newest first), then close the form.
      onSaved(data.venue);
      setShowForm(false);
      setForm(freshForm());
    } catch {
      setError(
        t("Couldn't publish the venue. Try again.", "वेन्यू प्रकाशित नहीं हुआ। फिर कोशिश करें।"),
      );
    } finally {
      setSaving(false);
    }
  }

  const cityOptions = useMemo(() => cities, []);

  if (!code) {
    return (
      <div className="rounded-card border border-dashed border-cream-3 bg-white/60 p-12 text-center">
        <p className="font-display text-lg text-ink">
          {t("Venue listing unavailable", "वेन्यू लिस्टिंग उपलब्ध नहीं")}
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          {t(
            "Your venue-owner code is still being set up. Refresh in a moment.",
            "आपका वेन्यू-ओनर कोड अभी सेट हो रहा है। थोड़ी देर में रीफ्रेश करें।",
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Header + add button */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl text-ink sm:text-2xl">
            {t("My Venues", "मेरे वेन्यू")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">
            {t(
              "Submit a venue to list it on Bhojpatra — once our team approves it, customers can select, book and pay for it.",
              "Bhojpatra पर लिस्ट करने के लिए वेन्यू सबमिट करें — हमारी टीम के मंज़ूर करते ही ग्राहक इसे चुन, बुक और भुगतान कर सकते हैं।",
            )}
          </p>
        </div>
        {!showForm && (
          <Button type="button" onClick={startNew} className="w-full shrink-0 sm:w-auto">
            ＋ {t("Add a venue", "वेन्यू जोड़ें")}
          </Button>
        )}
      </div>

      {/* How listing works — shown until the first venue exists. */}
      {!loading && venues.length === 0 && !showForm && (
        <ol className="grid gap-3 sm:grid-cols-3">
          {[
            {
              en: "Add your venue",
              hi: "अपना वेन्यू जोड़ें",
              sub: { en: "Name, city, capacity, spaces with prices and photos.", hi: "नाम, शहर, क्षमता, कीमत सहित स्थान और फ़ोटो।" },
            },
            {
              en: "We review it",
              hi: "हम समीक्षा करते हैं",
              sub: { en: "Our team checks the details before it goes live.", hi: "लाइव होने से पहले हमारी टीम विवरण जाँचती है।" },
            },
            {
              en: "Customers book it",
              hi: "ग्राहक बुक करते हैं",
              sub: { en: "It goes live on the Venues page — bookable and payable.", hi: "यह वेन्यू पेज पर लाइव होता है — बुक और भुगतान योग्य।" },
            },
          ].map((s, i) => (
            <li key={s.en} className="rounded-card border border-cream/40 bg-white p-4 shadow-card">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-maroon text-xs font-bold text-cream">
                {i + 1}
              </span>
              <p className="mt-2 text-sm font-bold text-ink">{t(s.en, s.hi)}</p>
              <p className="mt-0.5 text-xs text-ink-soft">{t(s.sub.en, s.sub.hi)}</p>
            </li>
          ))}
        </ol>
      )}

      {/* Registration / edit form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-card border border-maroon/30 bg-white shadow-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cream/40 bg-cream/15 px-5 py-4 sm:px-6">
            <h2 className="font-sans text-[15px] font-bold text-ink">
              {form.id
                ? t("Edit venue", "वेन्यू संपादित करें")
                : t("List a new venue", "नया वेन्यू लिस्ट करें")}
            </h2>
            {form.id && (
              <span className="text-xs text-ink-soft">
                {t("Edits keep your venue's current status.", "संपादन से वेन्यू की स्थिति नहीं बदलती।")}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <FormSection
              n={1}
              title={t("Venue basics", "वेन्यू की जानकारी")}
              sub={t("What customers see first on your venue card.", "ग्राहक आपके वेन्यू कार्ड पर सबसे पहले यही देखते हैं।")}
            />
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-ink-soft">
                {t("Venue name", "वेन्यू का नाम")}
              </span>
              <input
                type="text"
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                placeholder={t("e.g. Royal Palace Banquet", "जैसे रॉयल पैलेस बैंक्वेट")}
                className={inputClass}
              />
            </label>

            <ChipPicker
              className="sm:col-span-2"
              legend={t("Venue type (pick all that apply)", "वेन्यू प्रकार (जो भी लागू हों, सब चुनें)")}
              hint={t(
                "The first one you pick shows on your venue card.",
                "आपका पहला चुना हुआ प्रकार वेन्यू कार्ड पर दिखेगा।",
              )}
              options={VENUE_TYPES}
              value={form.types}
              onChange={(next) => update("types", next)}
              max={VENUE_MAX_TYPES}
              labelFor={(o) => venueTypeLabel(o, lang)}
              addPlaceholder={t("Add another type", "दूसरा प्रकार जोड़ें")}
            />

            <label className="block">
              <span className="text-xs font-medium text-ink-soft">
                {t("City", "शहर")}
              </span>
              <select
                value={form.city}
                onChange={(e) => update("city", e.target.value)}
                className={inputClass}
              >
                <option value="">{t("Select city", "शहर चुनें")}</option>
                {cityOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === "hi" ? c.nameHi : c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-ink-soft">
                {t("Locality / area", "इलाका / क्षेत्र")}
              </span>
              <input
                type="text"
                value={form.location}
                onChange={(e) => update("location", e.target.value)}
                placeholder={t("e.g. Gomti Nagar", "जैसे गोमती नगर")}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-ink-soft">
                {t("Guest capacity", "मेहमान क्षमता")}
              </span>
              <input
                type="text"
                value={form.capacity}
                onChange={(e) => update("capacity", e.target.value)}
                placeholder={t("e.g. 300–600 Guests", "जैसे 300–600 मेहमान")}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-ink-soft">
                {t("Catering arrangement", "कैटरिंग व्यवस्था")}
              </span>
              <select
                value={form.catering}
                onChange={(e) => update("catering", e.target.value as VenueCatering | "")}
                className={inputClass}
              >
                <option value="">{t("Select", "चुनें")}</option>
                <option value="in-house">{t("In-house catering only", "केवल इन-हाउस कैटरिंग")}</option>
                <option value="external">{t("External caterers allowed", "बाहरी कैटरर की अनुमति")}</option>
                <option value="both">{t("Both (in-house & external)", "दोनों (इन-हाउस और बाहरी)")}</option>
              </select>
            </label>

            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-ink-soft">
                {t("About your venue (optional)", "आपके वेन्यू के बारे में (वैकल्पिक)")}
              </span>
              <textarea
                value={form.description}
                maxLength={VENUE_DESCRIPTION_MAX}
                rows={3}
                onChange={(e) => update("description", e.target.value)}
                placeholder={t(
                  "e.g. A heritage lawn with a covered banquet hall, ideal for weddings and receptions.",
                  "जैसे शादियों और रिसेप्शन के लिए ढका हुआ बैंक्वेट हॉल वाला एक हेरिटेज लॉन।",
                )}
                className={inputClass}
              />
            </label>

            <ChipPicker
              className="sm:col-span-2"
              legend={t("Facilities (optional)", "सुविधाएँ (वैकल्पिक)")}
              options={VENUE_AMENITIES}
              value={form.amenities}
              onChange={(next) => update("amenities", next)}
              max={VENUE_MAX_AMENITIES}
              addPlaceholder={t("Add another facility", "और सुविधा जोड़ें")}
            />

            {/* Spaces & pricing — tick what the venue offers; each space gets
                its own fee and the cheapest becomes the "starts at" price. */}
            {/* `min-w-0`: a grid item defaults to `min-width: auto`, so without
                it the widest row here (label + count + price) forces the whole
                column wider than the card on a phone. */}
            <FormSection
              n={2}
              title={t("Spaces & pricing", "स्थान और कीमतें")}
              sub={t("Tick what you offer, how many you have and the price of each.", "जो आप देते हैं उसे चुनें — कितने हैं और हर एक की कीमत।")}
            />
            <fieldset className="block min-w-0 sm:col-span-2">
              <legend className="sr-only">
                {t("Spaces & pricing (₹)", "स्थान और कीमतें (₹)")}
              </legend>
              <div className="space-y-2">
                {form.spaces.map((s) => {
                  const cat = VENUE_SPACE_CATALOG.find((c) => c.key === s.key)!;
                  return (
                    <div
                      key={s.key}
                      className={
                        "flex items-center gap-2 rounded-control border p-2.5 transition-colors sm:gap-3 " +
                        (s.on ? "border-maroon/40 bg-cream-2/40" : "border-cream-3")
                      }
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 sm:gap-2.5">
                        <input
                          type="checkbox"
                          checked={s.on}
                          onChange={(e) => setSpace(s.key, { on: e.target.checked })}
                          className="h-4 w-4 shrink-0 accent-maroon"
                        />
                        <span aria-hidden="true" className="text-base leading-none text-maroon">
                          <LineIcon name={cat.icon} className="h-[1em] w-[1em]" />
                        </span>
                        <span className="min-w-0 text-sm text-ink">
                          {lang === "hi" ? cat.hi : cat.en}
                          {cat.subject && (
                            <span className="block text-xs text-ink-soft">
                              {t(
                                "Per room / night — confirmed on request",
                                "प्रति कमरा / रात — अनुरोध पर कन्फर्म",
                              )}
                            </span>
                          )}
                        </span>
                      </label>
                      {/* How many of this space you have. Two lawns list to
                          customers as "Open Lawn 1" and "Open Lawn 2", each
                          bookable on its own; rooms cap the room counter. */}
                      <div className="w-14 shrink-0">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={s.units}
                          onChange={(e) => setSpace(s.key, { units: e.target.value })}
                          placeholder={s.key === "rooms" ? "10" : "1"}
                          disabled={!s.on}
                          aria-label={t(
                            `How many ${cat.en}`,
                            `कितने ${cat.hi}`,
                          )}
                          className={controlClass + " text-center"}
                        />
                      </div>
                      <div className="w-24 shrink-0 sm:w-28">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={s.price}
                          onChange={(e) => setSpace(s.key, { price: e.target.value })}
                          placeholder={s.key === "rooms" ? "4500" : "85000"}
                          disabled={!s.on}
                          aria-label={t(
                            `Price for ${cat.en} (₹)`,
                            `${cat.hi} की कीमत (₹)`,
                          )}
                          className={controlClass}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <span className="mt-1 block text-xs text-ink-soft/80">
                {t(
                  "Middle box = how many you have (2 lawns list as “Open Lawn 1” and “Open Lawn 2”). The cheapest space becomes your “starts at” price on the venue card.",
                  "बीच का बॉक्स = आपके पास कितने हैं (2 लॉन “खुला लॉन 1” और “खुला लॉन 2” के रूप में दिखेंगे)। सबसे सस्ती कीमत वेन्यू कार्ड पर आपकी “से शुरू” कीमत बनेगी।",
                )}
              </span>
            </fieldset>

            {/* Photos — upload files and/or paste direct image links; the
                first photo is the cover shown on cards. */}
            <FormSection
              n={3}
              title={t("Photos", "फ़ोटो")}
              sub={t("The first photo is your cover.", "पहली फ़ोटो आपका कवर है।")}
            />
            <div className="block sm:col-span-2">
              <div className="mt-1.5 flex flex-wrap gap-2">
                {form.images.map((url, i) => (
                  <div
                    key={url}
                    className="relative h-20 w-24 shrink-0 overflow-hidden rounded-control border border-cream-3 bg-cream-2"
                  >
                    <Image src={url} alt="" fill sizes="96px" className="object-cover" />
                    {i === 0 ? (
                      <span className="absolute bottom-0.5 left-0.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-maroon">
                        {t("Cover", "कवर")}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => makeCover(url)}
                        className="focus-ring absolute bottom-0.5 left-0.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                      >
                        {t("Make cover", "कवर बनाएं")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(url)}
                      aria-label={t("Remove photo", "फ़ोटो हटाएं")}
                      className="focus-ring absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-maroon text-cream shadow-card"
                    >
                      <span aria-hidden="true" className="text-xs leading-none">
                        ×
                      </span>
                    </button>
                  </div>
                ))}
                {form.images.length < VENUE_MAX_IMAGES && (
                  <label
                    className={
                      "flex h-20 w-24 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-control border border-dashed border-cream-3 text-maroon transition-colors hover:bg-cream-2 focus-within:ring-2 focus-within:ring-maroon/45 focus-within:ring-offset-2 focus-within:ring-offset-white " +
                      (uploading ? "pointer-events-none opacity-60" : "")
                    }
                  >
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="sr-only"
                      onChange={onPickFiles}
                      disabled={uploading}
                    />
                    <span aria-hidden="true" className="text-lg leading-none">
                      {uploading ? "…" : "+"}
                    </span>
                    <span className="text-[10px] font-medium">
                      {uploading
                        ? t("Uploading", "अपलोड हो रही है")
                        : t("Upload", "अपलोड करें")}
                    </span>
                  </label>
                )}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="url"
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addLink();
                    }
                  }}
                  placeholder="https://…"
                  className={controlClass}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addLink}
                  className="shrink-0"
                >
                  {t("Add link", "लिंक जोड़ें")}
                </Button>
              </div>
              <span className="mt-1 block text-xs text-ink-soft/80">
                {t(
                  `Optional — up to ${VENUE_MAX_IMAGES} photos; the first is the cover. Upload JPG/PNG/WebP (≤5 MB each) or paste a direct image address (e.g. Unsplash: right-click the photo → Copy Image Address). We'll use a default photo if left blank.`,
                  `वैकल्पिक — ${VENUE_MAX_IMAGES} फ़ोटो तक; पहली कवर होगी। JPG/PNG/WebP अपलोड करें (हर एक ≤5 MB) या सीधी इमेज लिंक पेस्ट करें (जैसे Unsplash: फ़ोटो पर राइट-क्लिक → Copy Image Address)। खाली छोड़ने पर हम डिफ़ॉल्ट फ़ोटो लगाएंगे।`,
                )}
              </span>
            </div>
          </div>

          {error && (
            <p role="alert" className="mx-5 mb-4 rounded-control border border-maroon/30 bg-maroon-soft/30 px-3 py-2 text-sm font-medium text-maroon sm:mx-6">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-3 border-t border-cream/40 px-5 py-4 sm:flex-row sm:px-6">
            <Button type="submit" disabled={saving}>
              {saving
                ? t("Submitting…", "सबमिट हो रहा है…")
                : form.id
                  ? t("Save changes", "बदलाव सहेजें")
                  : t("Submit for review", "समीक्षा के लिए भेजें")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setShowForm(false);
                setError("");
              }}
            >
              {t("Cancel", "रद्द करें")}
            </Button>
          </div>
        </form>
      )}

      {/* Published venues */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-card bg-cream/30" />
          ))}
        </div>
      ) : (
        venues.length > 0 && (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {venues.map((v) => {
              const live = v.status !== "Pending" && v.status !== "Hidden";
              return (
              <Card
                as="li"
                key={v.id}
                padding="none"
                className="flex flex-col overflow-hidden"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-cream-2">
                  <Image
                    src={v.image}
                    alt={v.name}
                    fill
                    sizes="(min-width: 640px) 50vw, 100vw"
                    className="object-cover"
                  />
                  <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-maroon shadow-sm backdrop-blur-sm">
                    {venueTypesOf(v).map((x) => venueTypeLabel(x, lang)).join(" · ")}
                  </span>
                  <span
                    className={
                      "absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur-sm " +
                      (v.status === "Pending"
                        ? "bg-maroon text-cream"
                        : v.status === "Hidden"
                          ? "bg-black/75 text-white"
                          : "bg-white/90 text-maroon")
                    }
                  >
                    {v.status === "Pending"
                      ? t("Pending review", "समीक्षा बाकी")
                      : v.status === "Hidden"
                        ? t("Not visible", "अदृश्य")
                        : t("Live", "लाइव")}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-lg font-semibold text-ink">
                    {v.name}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                    <LineIcon name="pin" className="h-4 w-4 shrink-0 text-maroon" />
                    {[v.location, venueCityName(v.city)].filter(Boolean).join(", ")}
                  </p>
                  {v.capacity && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                      <LineIcon name="people" className="h-4 w-4 shrink-0 text-maroon" />
                      {v.capacity}
                    </p>
                  )}
                  <div className="mt-4 flex items-end justify-between border-t border-cream-3 pt-4">
                    <div>
                      <p className="text-xs text-ink-soft">{t("Starts at", "से शुरू")}</p>
                      <p className="font-display text-lg font-semibold text-maroon">
                        {v.priceFrom || formatVenuePrice(v.price)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => startEdit(v)}
                      >
                        {t("Edit", "संपादित करें")}
                      </Button>
                      {live && (
                        <Button href={`/venues/${v.id}`} size="sm">
                          {t("View", "देखें")}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
              );
            })}
          </ul>
        )
      )}
    </div>
  );
}

/** Numbered heading that splits the venue form into steps. */
function FormSection({ n, title, sub }: { n: number; title: string; sub?: string }) {
  return (
    <div className="flex items-start gap-3 border-t border-cream/40 pt-4 first:border-t-0 first:pt-0 sm:col-span-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-maroon text-xs font-bold text-cream">
        {n}
      </span>
      <div>
        <p className="text-sm font-bold text-ink">{title}</p>
        {sub && <p className="text-xs text-ink-soft">{sub}</p>}
      </div>
    </div>
  );
}

/**
 * Multi-select chips over a fixed catalogue, plus an "add your own" box for
 * anything not listed. Owner-added entries show as selected chips too; tapping
 * any selected chip removes it. Order of `value` is the order picked.
 */
function ChipPicker({
  legend,
  hint,
  options,
  value,
  onChange,
  max,
  labelFor = (o) => o,
  addPlaceholder,
  className = "",
}: {
  legend: string;
  hint?: string;
  options: readonly string[];
  value: string[];
  onChange: (next: string[]) => void;
  max: number;
  labelFor?: (option: string) => string;
  addPlaceholder: string;
  className?: string;
}) {
  const { t } = useLang();
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const has = (label: string) => value.some((x) => x.toLowerCase() === label.toLowerCase());
  const custom = value.filter((x) => !options.some((o) => o.toLowerCase() === x.toLowerCase()));
  const full = value.length >= max;
  const fullNote = t(`You can pick up to ${max}.`, `आप अधिकतम ${max} चुन सकते हैं।`);

  function toggle(label: string) {
    setNote("");
    if (has(label)) {
      onChange(value.filter((x) => x.toLowerCase() !== label.toLowerCase()));
    } else if (full) {
      setNote(fullNote);
    } else {
      onChange([...value, label]);
    }
  }

  function add() {
    const label = cleanVenueLabel(draft);
    if (!label) return;
    // A typed catalogue name snaps to the catalogue spelling.
    const known = options.find((o) => o.toLowerCase() === label.toLowerCase());
    const final = known ?? label;
    if (has(final)) {
      setNote(t("Already added.", "पहले से जुड़ा हुआ है।"));
      setDraft("");
      return;
    }
    if (full) {
      setNote(fullNote);
      return;
    }
    setNote("");
    onChange([...value, final]);
    setDraft("");
  }

  const chip = (label: string, on: boolean, text: string) => (
    <button
      key={label}
      type="button"
      aria-pressed={on}
      onClick={() => toggle(label)}
      className={
        "focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs transition-colors " +
        (on ? "border-maroon bg-maroon text-white" : "border-cream-3 text-ink hover:border-maroon")
      }
    >
      {text}
      {on && custom.includes(label) && (
        <span aria-hidden="true" className="text-sm leading-none">×</span>
      )}
    </button>
  );

  return (
    <fieldset className={"block min-w-0 " + className}>
      <legend className="text-xs font-medium text-ink-soft">{legend}</legend>
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((o) => chip(o, has(o), labelFor(o)))}
        {custom.map((c) => chip(c, true, c))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          type="text"
          value={draft}
          maxLength={VENUE_CUSTOM_MAX_LEN}
          onChange={(e) => {
            setDraft(e.target.value);
            setNote("");
          }}
          onKeyDown={(e) => {
            // Enter adds the entry instead of submitting the whole venue form.
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={addPlaceholder}
          aria-label={addPlaceholder}
          className={controlClass + " min-w-0 flex-1"}
        />
        <Button type="button" variant="secondary" onClick={add} disabled={!cleanVenueLabel(draft)} className="shrink-0">
          {t("Add", "जोड़ें")}
        </Button>
      </div>
      {note && (
        <p role="status" className="mt-1.5 text-xs text-maroon">
          {note}
        </p>
      )}
    </fieldset>
  );
}
