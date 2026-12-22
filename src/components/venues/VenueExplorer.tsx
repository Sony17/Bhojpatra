"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { cities } from "@/lib/data";
import {
  venueTypesOf,
  publicSampleVenues,
  mergeVenues,
  fetchRegisteredVenues,
  recordToBookable,
  rememberVenues,
  type BookableVenue,
  type VenueCatering,
  type VenueRecord,
} from "@/lib/venues";
import { useLang, type Lang, type Translate } from "@/lib/i18n";
import {
  LOCATION_CHANGED_EVENT,
  readStoredLocation,
  type StoredLocation,
} from "@/lib/detectedLocation";
import { useVendorRatings, statFor } from "@/lib/vendorRatings";
import { photoNeedsUnoptimized } from "@/lib/photoLinks";
import DatePicker from "@/components/DatePicker";
import {
  Select,
  EmptyState,
  Button,
  PullToRefresh,
  WishlistButton,
  AppSearchBar,
  cn,
} from "@/components/ui";
import { ratingBadgeClass } from "@/components/reviews/reviewDisplay";

const ALL = "all";

/** Hindi translations for the fixed venue-type vocabulary, keyed by English value. */
const VENUE_TYPE_HI: Record<string, string> = {
  "Banquet Hall": "बैंक्वेट हॉल",
  "Open Lawn": "खुला लॉन",
  "Convention Center": "कन्वेंशन सेंटर",
  "Hotel Ballroom": "होटल बॉलरूम",
  Resort: "रिज़ॉर्ट",
  "Heritage Venue": "हेरिटेज वेन्यू",
  Hotel: "होटल",
  Farmhouse: "फार्महाउस",
};

/** The "Popular Filters" chips. `match` is a type prefix, so "Hotel" also
 *  catches "Hotel Ballroom". */
const POPULAR_TYPES = [
  "Banquet Hall",
  "Open Lawn",
  "Resort",
  "Convention Center",
  "Hotel",
  "Farmhouse",
];

/** Guest bands — a venue matches when its capacity range overlaps the band. */
const GUEST_BANDS: { value: string; en: string; hi: string; min: number; max: number }[] = [
  { value: "0-100", en: "Up to 100", hi: "100 तक", min: 0, max: 100 },
  { value: "100-500", en: "100 – 500", hi: "100 – 500", min: 100, max: 500 },
  { value: "500-1000", en: "500 – 1,000", hi: "500 – 1,000", min: 500, max: 1000 },
  { value: "1000+", en: "1,000+", hi: "1,000+", min: 1000, max: Infinity },
];

const BUDGET_BANDS: { value: string; en: string; hi: string; min: number; max: number }[] = [
  { value: "lt1", en: "Under ₹1 Lakh", hi: "₹1 लाख से कम", min: 0, max: 100000 },
  { value: "1-2", en: "₹1 – 2 Lakh", hi: "₹1 – 2 लाख", min: 100000, max: 200000 },
  { value: "gt2", en: "Above ₹2 Lakh", hi: "₹2 लाख से ऊपर", min: 200000, max: Infinity },
];

const CATERING_LABEL: Record<VenueCatering, { en: [string, string]; hi: [string, string] }> = {
  "in-house": { en: ["In-house", "Catering"], hi: ["इन-हाउस", "कैटरिंग"] },
  external: { en: ["External Catering", "Allowed"], hi: ["बाहरी कैटरिंग", "की अनुमति"] },
  both: { en: ["Both", "(In-house & External)"], hi: ["दोनों", "(इन-हाउस और बाहरी)"] },
};

type SortKey = "recommended" | "price-asc" | "price-desc" | "rating" | "capacity";

const cityName = (id: string) =>
  cities.find((c) => c.id === id)?.name ?? id;

/** "300–600 Guests" → [300, 600]; "500 Guests" → [500, 500]. */
function capacityRange(capacity: string): [number, number] | null {
  const nums = (capacity.match(/\d[\d,]*/g) ?? []).map((n) => Number(n.replace(/,/g, "")));
  if (!nums.length) return null;
  return [Math.min(...nums), Math.max(...nums)];
}

const fmtNum = (n: number) => n.toLocaleString("en-IN");

function toIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** A venue's catering arrangement matches the filter: "both" satisfies either. */
function cateringMatches(v: VenueCatering | undefined, want: string) {
  if (want === ALL) return true;
  if (!v) return false;
  return v === want || v === "both";
}

export default function VenueExplorer({
  initialVenues,
  initialQuery = "",
  initialFilters = {},
}: {
  /** Pre-filled search from a ?q= deep link (e.g. homepage venue-type tiles). */
  initialQuery?: string;
  /** Pre-set filters from a deep link (/venues?type=…&guests=…&budget=…&catering=…),
   *  e.g. the /event-venues finder and tiles. Unknown values are ignored. */
  initialFilters?: { type?: string; guests?: string; budget?: string; catering?: string };
  /** Server-read public venue records — the live catalogue paints on the
   *  first frame; without them the client fetches as before. */
  initialVenues?: VenueRecord[] | null;
} = {}) {
  const { lang, t } = useLang();
  const [city, setCity] = useState<string>(ALL);
  const [venueType, setVenueType] = useState<string>(() =>
    POPULAR_TYPES.includes(initialFilters.type ?? "") || (initialFilters.type ?? "") in VENUE_TYPE_HI
      ? (initialFilters.type as string)
      : ALL,
  );
  const [guests, setGuests] = useState<string>(() =>
    GUEST_BANDS.some((b) => b.value === initialFilters.guests) ? (initialFilters.guests as string) : ALL,
  );
  const [budget, setBudget] = useState<string>(() =>
    BUDGET_BANDS.some((b) => b.value === initialFilters.budget) ? (initialFilters.budget as string) : ALL,
  );
  const [catering, setCatering] = useState<string>(() =>
    (initialFilters.catering ?? "") in CATERING_LABEL ? (initialFilters.catering as string) : ALL,
  );
  const [eventDate, setEventDate] = useState("");
  // Tagged with the date it answers, so a stale answer never filters a new date.
  const [bookedOnDate, setBookedOnDate] = useState<{ date: string; ids: Set<string> }>({
    date: "",
    ids: new Set(),
  });
  const [sort, setSort] = useState<SortKey>("recommended");
  const [query, setQuery] = useState(initialQuery);
  const [mapView, setMapView] = useState(false);
  const [mapVenueId, setMapVenueId] = useState("");

  const ratings = useVendorRatings();

  const [venues, setVenues] = useState<BookableVenue[]>(() => {
    if (!initialVenues?.length) return publicSampleVenues;
    const registered = initialVenues.map(recordToBookable);
    rememberVenues(registered);
    return mergeVenues(registered);
  });
  const loadVenues = useCallback(async () => {
    const registered = await fetchRegisteredVenues();
    if (registered.length) setVenues(mergeVenues(registered));
  }, []);

  // Server-seeded → already the live catalogue; fetch only without a seed.
  const seeded = useRef(!!initialVenues);
  useEffect(() => {
    if (seeded.current) return;
    void loadVenues();
  }, [loadVenues]);

  // Event date → one batch availability read; venues booked that day drop out.
  useEffect(() => {
    if (!eventDate) return;
    const ctrl = new AbortController();
    const ids = venues.map((v) => v.id).join(",");
    fetch(`/api/venues/availability?date=${eventDate}&ids=${encodeURIComponent(ids)}`, {
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : { booked: [] }))
      .then((j: { booked?: string[] }) =>
        setBookedOnDate({ date: eventDate, ids: new Set(j.booked ?? []) }),
      )
      .catch(() => {});
    return () => ctrl.abort();
  }, [eventDate, venues]);

  const cityOptions = useMemo(
    () => cities.filter((c) => venues.some((v) => v.city === c.id)),
    [venues],
  );

  const typeOptions = useMemo(
    () => Array.from(new Set(venues.flatMap((v) => venueTypesOf(v)).filter(Boolean))).sort(),
    [venues],
  );

  useEffect(() => {
    function applyStored(stored: ReturnType<typeof readStoredLocation>) {
      if (!stored?.cityId || stored.cityId === "other") return;
      if (!cityOptions.some((c) => c.id === stored.cityId)) return;
      setCity(stored.cityId);
    }

    applyStored(readStoredLocation());

    function onChanged(e: Event) {
      applyStored((e as CustomEvent<StoredLocation>).detail);
    }
    window.addEventListener(LOCATION_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(LOCATION_CHANGED_EVENT, onChanged);
  }, [cityOptions]);

  const ratingOf = useCallback(
    (v: BookableVenue) => {
      const stat = statFor(ratings, v);
      return { rating: stat?.rating ?? v.rating, count: stat?.count ?? v.reviews };
    },
    [ratings],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const band = GUEST_BANDS.find((b) => b.value === guests);
    const money = BUDGET_BANDS.find((b) => b.value === budget);
    const list = venues.filter((v) => {
      if (city !== ALL && v.city !== city) return false;
      if (venueType !== ALL && !venueTypesOf(v).some((x) => x.startsWith(venueType))) return false;
      if (band) {
        const range = capacityRange(v.capacity);
        if (!range || range[1] < band.min || range[0] > band.max) return false;
      }
      if (money && (v.price < money.min || v.price >= money.max)) return false;
      if (!cateringMatches(v.catering, catering)) return false;
      if (eventDate && bookedOnDate.date === eventDate && bookedOnDate.ids.has(v.id)) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.location.toLowerCase().includes(q) ||
        venueTypesOf(v).some((x) => x.toLowerCase().includes(q)) ||
        cityName(v.city).toLowerCase().includes(q)
      );
    });
    if (sort === "recommended") return list;
    const sorted = [...list];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    if (sort === "rating") sorted.sort((a, b) => ratingOf(b).rating - ratingOf(a).rating);
    if (sort === "capacity")
      sorted.sort(
        (a, b) => (capacityRange(b.capacity)?.[1] ?? 0) - (capacityRange(a.capacity)?.[1] ?? 0),
      );
    return sorted;
  }, [city, venueType, guests, budget, catering, eventDate, bookedOnDate, sort, venues, query, ratingOf]);

  const typeLabel = (type: string) =>
    lang === "hi" ? (VENUE_TYPE_HI[type] ?? type) : type;

  const clearAll = () => {
    setCity(ALL);
    setVenueType(ALL);
    setGuests(ALL);
    setBudget(ALL);
    setCatering(ALL);
    setEventDate("");
    setQuery("");
  };

  const cityField = (m = false) => (
    <FilterSelect
      id={m ? "venue-city-m" : "venue-city"}
      icon={<PinIcon />}
      label={t("City", "शहर")}
      value={city}
      onChange={setCity}
      options={[
        { value: ALL, label: m ? t("City", "शहर") : t("All Cities", "सभी शहर") },
        ...cityOptions.map((c) => ({ value: c.id, label: c.name })),
      ]}
    />
  );
  const typeField = (m = false) => (
    <FilterSelect
      id={m ? "venue-type-m" : "venue-type"}
      icon={<BuildingIcon />}
      label={t("Venue Type", "वेन्यू प्रकार")}
      value={venueType}
      onChange={setVenueType}
      options={[
        { value: ALL, label: m ? t("Venue Type", "प्रकार") : t("All Venue Types", "सभी प्रकार") },
        ...Array.from(new Set([...typeOptions, ...POPULAR_TYPES.filter((p) => p === "Farmhouse")])).map(
          (ty) => ({ value: ty, label: typeLabel(ty) }),
        ),
      ]}
    />
  );
  const guestsField = (m = false) => (
    <FilterSelect
      id={m ? "venue-guests-m" : "venue-guests"}
      icon={<GuestsIcon />}
      label={t("Guest Capacity", "मेहमान क्षमता")}
      value={guests}
      onChange={setGuests}
      options={[
        { value: ALL, label: m ? t("Guests", "मेहमान") : t("Any", "कोई भी") },
        ...GUEST_BANDS.map((b) => ({ value: b.value, label: t(b.en, b.hi) })),
      ]}
    />
  );
  const budgetField = (m = false) => (
    <FilterSelect
      id={m ? "venue-budget-m" : "venue-budget"}
      icon={<RupeeIcon />}
      label={t("Budget (Optional)", "बजट (वैकल्पिक)")}
      value={budget}
      onChange={setBudget}
      options={[
        { value: ALL, label: m ? t("Budget", "बजट") : t("Any Budget", "कोई भी बजट") },
        ...BUDGET_BANDS.map((b) => ({ value: b.value, label: t(b.en, b.hi) })),
      ]}
    />
  );
  const cateringField = (m = false) => (
    <FilterSelect
      id={m ? "venue-catering-m" : "venue-catering"}
      icon={<CateringIcon />}
      label={t("Catering Arrangement", "कैटरिंग व्यवस्था")}
      value={catering}
      onChange={setCatering}
      options={[
        { value: ALL, label: m ? t("Catering", "कैटरिंग") : t("Any", "कोई भी") },
        { value: "in-house", label: t("In-house", "इन-हाउस") },
        { value: "external", label: t("External Allowed", "बाहरी की अनुमति") },
      ]}
    />
  );
  const dateField = (
    <div className="relative flex min-w-0 items-center gap-3">
      <span aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 z-[1] -translate-y-1/2 shrink-0 text-maroon [&_svg]:h-3.5 [&_svg]:w-3.5 sm:[&_svg]:h-4 sm:[&_svg]:w-4 lg:static lg:block lg:translate-y-0 lg:[&_svg]:h-5 lg:[&_svg]:w-5 xl:[&_svg]:h-6 xl:[&_svg]:w-6">
        <CalendarIcon />
      </span>
      <div className="relative min-w-0 flex-1">
        <span className="hidden truncate text-xs text-ink lg:block">{t("Event Date", "इवेंट तारीख़")}</span>
        <DatePicker
          valueIso={eventDate}
          minDaysAhead={0}
          onChange={(d) => setEventDate(toIso(d))}
          placeholder={t("Select Date", "तारीख़ चुनें")}
          ariaLabel={t("Event Date", "इवेंट तारीख़")}
          buttonClassName="w-full h-7! whitespace-nowrap rounded-full border border-cream bg-white py-0 pl-[1.4rem] pr-5 text-left text-[11px] font-semibold sm:pl-7 sm:pr-6 sm:text-[12px] lg:h-auto! text-ink lg:rounded-none lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:pr-6 lg:text-sm xl:text-[15px]"
          iconClassName="hidden"
        />
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-maroon/70 sm:right-2.5 sm:h-4 sm:w-4 lg:bottom-1.5 lg:right-0 lg:top-auto lg:translate-y-0 lg:text-ink"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );

  const sortOptions = [
    { value: "recommended", label: t("Recommended", "सुझाए गए") },
    { value: "price-asc", label: t("Price: Low to High", "कीमत: कम से ज़्यादा") },
    { value: "price-desc", label: t("Price: High to Low", "कीमत: ज़्यादा से कम") },
    { value: "rating", label: t("Top Rated", "सबसे अच्छी रेटिंग") },
    { value: "capacity", label: t("Largest Capacity", "सबसे बड़ी क्षमता") },
  ];

  const mapVenue = results.find((v) => v.id === mapVenueId) ?? results[0];

  return (
    <PullToRefresh onRefresh={loadVenues}>
      <div className="app-bottom-safe pb-10 sm:pb-14">
        {/* ── Hero + search ───────────────────────────────────── */}
        <section className="app-page-pad relative isolate max-sm:pt-[calc(1.625rem+var(--safe-top))]! lg:pt-5! bg-gradient-to-b from-cream/30 to-cream/10">
          {/* Banner art (skyline + mandap) — top-right, fading into the wash. */}
          <div
            className="pointer-events-none absolute right-0 top-0 -z-10 hidden aspect-[900/152] w-[55%] max-w-[60rem] lg:block"
            style={{
              // Fade the art into the wash on its left + bottom edges.
              maskImage:
                "linear-gradient(to right, transparent, #000 22%), linear-gradient(to top, transparent, #000 35%)",
              WebkitMaskImage:
                "linear-gradient(to right, transparent, #000 22%), linear-gradient(to top, transparent, #000 35%)",
              maskComposite: "intersect",
              WebkitMaskComposite: "source-in",
            }}
          >
            <Image
              src="/landing/ven_banner.png"
              alt=""
              fill
              priority
              sizes="58vw"
              className="object-cover object-right-top"
            />
          </div>

          <div className="mx-auto max-w-[92rem] px-4 pb-3 pt-1 sm:px-6 sm:pb-4 sm:pt-5 lg:px-10 lg:pb-3">
            <div className="flex items-end gap-3 sm:gap-5">
              <div className="min-w-0">
                <p className="hidden items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-maroon sm:flex">
                  <span aria-hidden="true" className="h-px w-4 bg-maroon" />
                  {t("Event Venues", "इवेंट वेन्यू")}
                  <span aria-hidden="true" className="text-[10px]">✦</span>
                  <span aria-hidden="true" className="h-px w-16 bg-maroon/40" />
                </p>
                <h1 className="whitespace-nowrap font-display text-[1.3rem] leading-tight text-maroon sm:mt-1 sm:whitespace-normal sm:text-4xl lg:text-[2.5rem]">
                  {t("Find Your Perfect Venue", "अपना सही वेन्यू खोजें")}
                </h1>
              </div>
              <Skyline className="ml-auto h-7 w-16 shrink-0 text-maroon/50 sm:h-12 sm:w-28 lg:hidden" />
            </div>
            <p className="mt-0.5 text-[12px] leading-snug text-ink sm:mt-1 sm:text-base">
              <span className="sm:hidden">
                {t(
                  "Banquet halls, lawns, resorts and more for every celebration.",
                  "हर उत्सव के लिए बैंक्वेट हॉल, लॉन, रिज़ॉर्ट और भी बहुत कुछ।",
                )}
              </span>
              <span className="hidden sm:inline">
                {t(
                  "Book banquets, lawns, resorts and more for weddings, receptions, parties and corporate events.",
                  "शादी, रिसेप्शन, पार्टी और कॉर्पोरेट इवेंट के लिए बैंक्वेट, लॉन, रिज़ॉर्ट और भी बहुत कुछ बुक करें।",
                )}
              </span>
            </p>

            {/* Phone / tablet search (the desktop bar has no free-text box) */}
            <AppSearchBar
              value={query}
              onChange={setQuery}
              aria-label={t("Search venues", "वेन्यू खोजें")}
              placeholder={t("Search venues, localities or areas…", "वेन्यू, इलाके या क्षेत्र खोजें…")}
              className="mt-2 sm:mt-3 lg:hidden"
              inputClassName="bg-white! border-cream! min-h-0! h-8! py-0! pl-9! text-[13px]! sm:h-10! sm:pl-11! sm:text-[14px]!"
            />

            {/* Desktop: one compact row of filters */}
            <div className="mt-3 hidden items-center gap-2 rounded-xl bg-white py-1.5 pl-4 pr-1.5 shadow-card lg:flex">
              <div className="flex min-w-0 flex-1 divide-x divide-cream [&>*]:min-w-0 [&>*]:flex-1 [&>*]:px-2.5 [&>*:first-child]:pl-0">
                <div>{cityField()}</div>
                <div className="flex-[1.3]!">{typeField()}</div>
                <div>{dateField}</div>
                <div>{guestsField()}</div>
                <div>{budgetField()}</div>
                <div>{cateringField()}</div>
              </div>
              <Button
                size="sm"
                className="h-9 shrink-0 rounded-full! px-4!"
                onClick={() =>
                  document.getElementById("venue-results")?.scrollIntoView({ behavior: "smooth" })
                }
                leftIcon={<SearchIcon />}
              >
                {t("Search Venues", "वेन्यू खोजें")}
              </Button>
            </div>

            {/* Phone / tablet: pill filters that size to their own label and
                wrap to a new row when the screen is narrow — every label is
                always fully visible (no fixed columns, no sideways scroll). */}
            <div className="mt-2 lg:hidden">
              <div className="flex flex-wrap gap-1 [&>*]:flex-auto">
                {cityField(true)}
                {dateField}
                {guestsField(true)}
                {typeField(true)}
                {cateringField(true)}
                {budgetField(true)}
                <FilterSelect
                  id="venue-sort-m"
                  icon={<SortIcon />}
                  label={t("Sort", "क्रम")}
                  value={sort}
                  onChange={(v) => setSort(v as SortKey)}
                  options={[{ ...sortOptions[0], label: t("Sort", "क्रम") }, ...sortOptions.slice(1)]}
                />
              </div>
            </div>

            {/* Popular filters */}
            <div className="mt-2.5 hidden items-center gap-2.5 sm:flex">
              <span className="shrink-0 text-sm text-ink">
                {t("Popular Filters:", "लोकप्रिय फ़िल्टर:")}
              </span>
              <div className="no-scrollbar flex gap-2 overflow-x-auto py-0.5">
                {POPULAR_TYPES.map((ty) => (
                  <button
                    key={ty}
                    type="button"
                    aria-pressed={venueType === ty}
                    onClick={() => setVenueType(venueType === ty ? ALL : ty)}
                    className={cn(
                      "shrink-0 rounded-full border px-3 py-0.5 text-[13px] font-medium transition",
                      venueType === ty
                        ? "border-maroon bg-maroon text-white"
                        : "border-cream bg-white text-ink hover:border-maroon",
                    )}
                  >
                    {typeLabel(ty)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── Results ─────────────────────────────────────────── */}
        <section
          id="venue-results"
          className="mx-auto max-w-[92rem] scroll-mt-24 px-4 sm:px-6 lg:px-10"
        >
          <div className="mt-3 flex items-center justify-between gap-3 sm:mt-4 lg:mt-3">
            <p className="text-[14.5px] text-ink sm:text-lg">
              {results.length}{" "}
              {results.length === 1 ? t("Venue", "वेन्यू") : t("Venues", "वेन्यू")}{" "}
              {t("in", "में")}{" "}
              <span className="font-semibold text-maroon">
                {city === ALL ? t("All Cities", "सभी शहर") : cityName(city)}
              </span>
            </p>
            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-ink lg:inline">{t("Sort by:", "क्रम:")}</span>
              <div className="hidden w-48 lg:block">
                <Select
                  id="venue-sort"
                  value={sort}
                  onChange={(v) => setSort(v as SortKey)}
                  ariaLabel={t("Sort venues", "वेन्यू क्रम")}
                  options={sortOptions}
                  buttonClassName="min-h-9! rounded-full! border-cream! bg-white! px-5! py-1.5! font-semibold shadow-sm"
                />
              </div>
              <button
                type="button"
                aria-pressed={mapView}
                onClick={() => setMapView((m) => !m)}
                className={cn(
                  "inline-flex items-center gap-2 text-sm font-semibold transition sm:rounded-full sm:border sm:px-4 sm:py-1.5 sm:text-sm sm:shadow-sm",
                  mapView
                    ? "text-maroon sm:border-maroon sm:bg-maroon sm:text-white"
                    : "text-maroon sm:border-cream sm:bg-white sm:text-ink",
                )}
              >
                <span className={mapView ? "" : "text-maroon"}>
                  <PinIcon small />
                </span>
                {mapView ? t("List View", "सूची") : t("Map View", "मैप व्यू")}
              </button>
            </div>
          </div>

          {results.length === 0 ? (
            <EmptyState
              className="mt-4"
              title={t("No venues found", "कोई वेन्यू नहीं मिला")}
              message={t(
                "Try a different city, date, guest count, budget or search.",
                "कोई दूसरा शहर, तारीख़, मेहमान संख्या, बजट या खोज आज़माएँ।",
              )}
              action={
                <Button variant="secondary" size="sm" onClick={clearAll}>
                  {t("Clear filters", "फ़िल्टर हटाएँ")}
                </Button>
              }
            />
          ) : mapView && mapVenue ? (
            <div className="mt-3 grid gap-4 xl:grid-cols-[17rem_1fr]">
              <ul className="flex max-h-[32rem] flex-col gap-2 overflow-y-auto pr-1">
                {results.map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      onClick={() => setMapVenueId(v.id)}
                      className={cn(
                        "w-full rounded-xl border bg-white p-3 text-left transition",
                        v.id === mapVenue.id ? "border-maroon" : "border-cream hover:border-maroon",
                      )}
                    >
                      <p className="font-semibold text-ink">{v.name}</p>
                      <p className="mt-0.5 text-sm text-ink">
                        {v.location}, {cityName(v.city)} · {v.priceFrom}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="overflow-hidden rounded-2xl bg-white shadow-card">
                <iframe
                  title={t(`Map of ${mapVenue.name}`, `${mapVenue.name} का नक्शा`)}
                  src={`https://www.google.com/maps?q=${encodeURIComponent(
                    `${mapVenue.name}, ${mapVenue.location}, ${cityName(mapVenue.city)}`,
                  )}&output=embed`}
                  className="block h-80 w-full border-0 lg:h-[28rem]"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
                <div className="flex items-center justify-between gap-3 p-4">
                  <p className="min-w-0 truncate font-semibold text-ink">{mapVenue.name}</p>
                  <Button href={`/venues/${mapVenue.id}`} size="sm">
                    {t("View Details →", "विवरण देखें →")}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            // Flex-wrap (not grid) with fixed column widths, centred: a short
            // last row sits in the middle instead of leaving an orphan card
            // hugging the left edge.
            <ul className="mt-3 flex flex-wrap justify-center gap-3 sm:mt-4 sm:gap-6 lg:mt-3 lg:gap-4">
              {results.map((venue, i) => (
                <li
                  key={venue.id}
                  className="w-full sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-2rem)/3)]"
                >
                  <VenueCard
                    venue={venue}
                    {...ratingOf(venue)}
                    lang={lang}
                    t={t}
                    typeLabel={typeLabel(venue.type)}
                    priority={i < 3}
                  />
                </li>
              ))}
            </ul>
          )}

          <p className="mt-8 text-center text-sm text-ink">
            {t("Looking for food instead? ", "खाना खोज रहे हैं? ")}
            <Link href="/vendors" className="font-semibold text-maroon hover:underline">
              {t("Browse caterers", "कैटरर्स ब्राउज़ करें")}
            </Link>
          </p>
        </section>
      </div>
    </PullToRefresh>
  );
}

/** A labelled select: on desktop the label sits above the value (filter bar);
 *  on phones it is a rounded pill. */
function FilterSelect({
  id,
  icon,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  icon: React.ReactNode;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="relative flex min-w-0 items-center gap-2">
      <span aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 z-[1] -translate-y-1/2 shrink-0 text-maroon [&_svg]:h-3.5 [&_svg]:w-3.5 sm:[&_svg]:h-4 sm:[&_svg]:w-4 lg:static lg:block lg:translate-y-0 lg:[&_svg]:h-5 lg:[&_svg]:w-5 xl:[&_svg]:h-6 xl:[&_svg]:w-6">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="hidden truncate text-xs text-ink lg:block">
          {label}
        </label>
        <Select
          id={id}
          value={value}
          onChange={onChange}
          ariaLabel={label}
          options={options}
          buttonClassName="min-h-0! h-7! py-0! rounded-full! border-cream! bg-white! gap-0.5! pl-[1.3rem]! pr-1! text-[11px]! font-semibold whitespace-nowrap [&>svg]:h-3! [&>svg]:w-3! sm:gap-1! sm:pl-7! sm:pr-2! sm:text-[12px]! sm:[&>svg]:h-4! sm:[&>svg]:w-4! lg:h-auto! lg:min-h-0! lg:pr-0! lg:rounded-none! lg:border-transparent! lg:bg-transparent! lg:px-0! lg:py-0! lg:text-sm! xl:text-[15px]! lg:focus:ring-0!"
        />
      </div>
    </div>
  );
}

function VenueCard({
  venue,
  rating,
  count,
  lang,
  t,
  typeLabel,
  priority,
}: {
  venue: BookableVenue;
  rating: number;
  count: number;
  lang: Lang;
  t: Translate;
  typeLabel: string;
  priority?: boolean;
}) {
  const href = `/venues/${venue.id}`;
  const place = `${venue.location}, ${cityName(venue.city)}`;
  const photos = Math.max(venue.images?.length ?? 0, venue.image ? 1 : 0);
  const range = capacityRange(venue.capacity);
  const rangeLabel = range
    ? range[0] === range[1]
      ? fmtNum(range[0])
      : `${fmtNum(range[0])} – ${fmtNum(range[1])}`
    : "";
  const guestsWord = t("Guests", "मेहमान");
  const cateringLines = venue.catering
    ? lang === "hi"
      ? CATERING_LABEL[venue.catering].hi
      : CATERING_LABEL[venue.catering].en
    : null;

  return (
    <Link
      href={href}
      className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-card transition-transform duration-300 hover:-translate-y-1"
    >
      <div className="relative aspect-[16/5] w-full overflow-hidden bg-cream sm:aspect-[15/8] lg:aspect-auto lg:h-[clamp(7.5rem,calc(100vh-36rem),12rem)]">
        {venue.image && (
          <Image
            src={venue.image}
            alt={venue.name}
            fill
            priority={priority}
            sizes="(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            unoptimized={photoNeedsUnoptimized(venue.image)}
          />
        )}
        <div className="absolute left-2.5 top-2.5 flex gap-1 sm:left-4 sm:top-4 sm:gap-1.5">
          {/* Phone: explicit "Venue" tag so a venue is never mistaken for a caterer. */}
          <span className="inline-flex items-center gap-1 rounded-full bg-maroon px-2 py-0.5 text-[11px] font-semibold text-white sm:hidden">
            <BuildingIcon small /> {t("Venue", "वेन्यू")}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-ink sm:px-3.5 sm:py-1.5 sm:text-sm sm:font-medium">
            <span className="hidden text-maroon sm:inline">
              <BuildingIcon small />
            </span>
            {typeLabel}
          </span>
        </div>
        <WishlistButton
          kind="venue"
          id={venue.id}
          name={venue.name}
          href={href}
          image={venue.image}
          subtitle={place}
          className="absolute right-2.5 top-2.5 h-8! w-8! sm:right-4 sm:top-4 sm:h-10! sm:w-10!"
        />
        {/* A gallery count only means something with 2+ photos — "1 / 1"
            just advertised that there was nothing more to see. */}
        {photos > 1 && (
          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-black/55 px-2 py-1 text-[11px] font-medium text-white sm:gap-1.5 sm:rounded-lg sm:px-2.5 sm:py-1.5 sm:bottom-4 sm:left-4 sm:right-auto sm:text-sm">
            <PhotoIcon />
            <span className="sm:hidden">1 / {photos}</span>
            <span className="hidden sm:inline">
              {photos} {photos === 1 ? t("Photo", "फ़ोटो") : t("Photos", "फ़ोटो")}
            </span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-3 pb-2.5 pt-2 sm:px-5 sm:pb-4 sm:pt-4 lg:pb-3 lg:pt-3">
        <div className="flex items-start justify-between gap-3">
          <h2 className="break-words font-sans text-[15px] font-bold leading-snug text-ink sm:line-clamp-1 sm:text-lg">
            {venue.name}
          </h2>
          {rating > 0 && count > 0 ? (
            <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[12.5px] sm:px-2.5 sm:text-sm ${ratingBadgeClass(rating)}`}>
              <span aria-hidden="true">★</span>
              <span className="font-semibold">{rating.toFixed(1)}</span>
              <span>({count})</span>
            </span>
          ) : (
            // No reviews yet — "New", never a default star score.
            <span className="inline-flex shrink-0 items-center rounded-full bg-cream/60 px-2 py-0.5 text-[12.5px] font-semibold text-ink sm:px-2.5 sm:text-sm">
              {t("New", "नया")}
            </span>
          )}
        </div>
        <p className="mt-0.5 flex items-center gap-1 text-[12px] text-ink sm:gap-1.5 sm:text-sm">
          <span className="text-maroon">
            <PinIcon small />
          </span>
          {place}
        </p>

        <div className="mt-1.5 flex items-center whitespace-nowrap text-[11.5px] leading-tight text-ink sm:mt-3 sm:whitespace-normal sm:text-sm lg:mt-2 max-sm:[&_svg]:h-3.5 max-sm:[&_svg]:w-3.5">
          {rangeLabel && (
            <span className="inline-flex items-center gap-1.5 pr-2.5 sm:gap-2 sm:pr-4">
              <span className="text-maroon">
                <GuestsIcon />
              </span>
              <span>
                {rangeLabel}
                <span className="sm:hidden"> {guestsWord}</span>
                <span className="hidden sm:block">{guestsWord}</span>
              </span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 border-l border-cream px-2.5 sm:gap-2 sm:px-4">
            <span className="text-maroon">
              <BuildingIcon />
            </span>
            {typeLabel}
          </span>
          {cateringLines && (
            <span className="inline-flex min-w-0 items-center gap-1.5 border-l border-cream pl-2.5 sm:gap-2 sm:pl-4">
              <span className="text-maroon">
                <CateringIcon />
              </span>
              <span className="min-w-0 break-words">
                {cateringLines[0]}
                <span className="max-sm:before:content-['_'] sm:block sm:text-[13px]">{cateringLines[1]}</span>
              </span>
            </span>
          )}
        </div>

        <div className="mt-auto pt-2 sm:pt-4 lg:pt-3">
          <div className="flex items-center justify-between gap-3 rounded-lg bg-cream/30 px-2.5 py-1.5 sm:rounded-xl sm:px-4 sm:py-3 lg:py-2">
            <div>
              <p className="text-[10.5px] leading-tight text-maroon sm:text-sm sm:text-ink">
                {t("Starting from", "शुरुआत")}
              </p>
              <p className="text-[17px] font-bold leading-tight text-maroon sm:text-2xl lg:text-[1.35rem]">
                {venue.priceFrom}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-maroon px-4 py-1.5 text-[12.5px] font-semibold sm:py-2 sm:text-sm text-white transition lg:py-1.5 sm:border-2 sm:border-maroon sm:bg-white sm:px-5 sm:text-maroon sm:group-hover:bg-maroon sm:group-hover:text-white">
              {t("View Details", "विवरण देखें")} <span aria-hidden="true">→</span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ── Icons (stroke = currentColor, so they inherit brand red) ───────── */

function Svg({ small, children }: { small?: boolean; children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={small ? "h-4 w-4" : "h-6 w-6"}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const PinIcon = ({ small }: { small?: boolean }) => (
  <Svg small={small}>
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Svg>
);
const BuildingIcon = ({ small }: { small?: boolean }) => (
  <Svg small={small}>
    <path d="M3 21h18M4.5 21V10M19.5 21V10M3 10h18L12 4 3 10zM8 21v-7M12 21v-7M16 21v-7" />
  </Svg>
);
const GuestsIcon = ({ small }: { small?: boolean }) => (
  <Svg small={small}>
    <circle cx="12" cy="7.5" r="2.6" />
    <circle cx="5.5" cy="9.5" r="2" />
    <circle cx="18.5" cy="9.5" r="2" />
    <path d="M7.5 19c0-2.8 2-4.8 4.5-4.8s4.5 2 4.5 4.8M2 18.5c0-2.2 1.5-3.8 3.5-3.8 1 0 1.8.3 2.4.9M22 18.5c0-2.2-1.5-3.8-3.5-3.8-1 0-1.8.3-2.4.9" />
  </Svg>
);
const RupeeIcon = () => (
  <Svg>
    <path d="M7 4h10M7 8.5h10M7 4c4.5 0 6.5 1.8 6.5 4.5S11.5 13 7 13l8 7" />
  </Svg>
);
const CateringIcon = () => (
  <Svg>
    <path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M8 3v6M17 21V3c-2 1.5-3 4-3 7s1 4 3 4" />
  </Svg>
);
const CalendarIcon = () => (
  <Svg>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </Svg>
);
const SortIcon = () => (
  <Svg small>
    <path d="M4 7h16M7 12h10M10 17h4" />
  </Svg>
);
const SearchIcon = () => (
  <Svg small>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </Svg>
);
const PhotoIcon = () => (
  <Svg small>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="M20.5 16l-5-5-9 8.5" />
  </Svg>
);

/** Line-art Lucknow skyline (domes + minarets) beside the hero heading. */
function Skyline({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 80"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M0 78h260" />
      {/* central gate + dome */}
      <path d="M100 78V40h60v38M112 78V58a18 18 0 0 1 36 0v20M100 40h60M104 40V34h52v6" />
      <path d="M115 34c0-12 7-20 15-24 8 4 15 12 15 24M130 10V3M128 5h4" />
      {/* minarets */}
      <path d="M86 78V26h8v52M84 26h12M90 26v-8M88 20h4l-2-6-2 6z" />
      <path d="M166 78V26h8v52M164 26h12M170 26v-8M168 20h4l-2-6-2 6z" />
      {/* side wings */}
      <path d="M40 78V54h46M174 54h46v24M50 78V64a6 6 0 0 1 12 0v14M68 78V64a6 6 0 0 1 12 0v14M180 78V64a6 6 0 0 1 12 0v14M198 78V64a6 6 0 0 1 12 0v14" />
      <path d="M52 54c0-7 4-11 8-13 4 2 8 6 8 13M192 54c0-7 4-11 8-13 4 2 8 6 8 13" />
      {/* far domes */}
      <path d="M10 78V62h22v16M12 62c0-6 4-10 9-11 5 1 9 5 9 11M228 78V62h22v16M230 62c0-6 4-10 9-11 5 1 9 5 9 11" />
      {/* arch row on the gate */}
      <path d="M104 50h8M148 50h8M104 46h52" />
    </svg>
  );
}
