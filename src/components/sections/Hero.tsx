"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import BrandSelect from "@/components/BrandSelect";
import DatePicker from "@/components/DatePicker";
import { ShieldCheck, PriceTag, ClipboardCheck, Headset, ChefHat, Gift, Sparkle, Calendar, Users, MapPin } from "@/components/icons";
import type { ComponentType } from "react";
import {
  occasions,
  cities,
  guestPresets,
  packages,
  DEFAULT_VENDOR_LEAD_DAYS,
} from "@/lib/data";
import FeastInterestPopup from "@/components/sections/FeastInterest";
import { FEAST_BOOKING_OPEN } from "@/lib/launchFlags";
import { isoAfterDays } from "@/lib/bookingPricing";
import { useLang } from "@/lib/i18n";
import { useLocations, OTHER_LOCATION_ID } from "@/lib/locations";
import {
  LOCATION_CHANGED_EVENT,
  markManualLocation,
  useDetectedLocation,
  type StoredLocation,
} from "@/lib/detectedLocation";
import {
  useOccasions,
  occasionLeadFor,
  OTHER_OCCASION_ID,
} from "@/lib/occasions";
import {
  useHomeContent,
  isUnoptimized,
  resolveHeroBackground,
  collectHeroBackgroundUrls,
  type HomeTrustBadgeIcon,
} from "@/lib/homeContent";

const TRUST_ICON: Record<
  HomeTrustBadgeIcon,
  ComponentType<{ className?: string }>
> = {
  shield: ShieldCheck,
  price: PriceTag,
  clipboard: ClipboardCheck,
  headset: Headset,
};

function VenueIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6" />
    </svg>
  );
}

function EssentialsIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** Local YYYY-MM-DD (matches the <input type="date"> value on /book). */
function toYmd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

/** `trustBadges={false}` drops the four-badge strip under the booking bar;
 * `cta` replaces the booking button label; `browseVenues` turns the second
 * button into "Explore venues" (→ /venues); `giftBoxes` adds a third
 * "Explore Baina" button (→ /baina-box). All used by /home-recreate. */
export default function Hero({
  trustBadges = true,
  cta,
  headlineTop = true,
  browseVenues = false,
  giftBoxes = false,
  headline,
  lede,
  eyebrow,
  popularSearches = false,
  serviceTabs = false,
  slides,
  mobileSlides,
  shiftedSlides,
}: {
  trustBadges?: boolean;
  cta?: { en: string; hi: string };
  browseVenues?: boolean;
  giftBoxes?: boolean;
  /** false hides the small uppercase line above the big headline. */
  headlineTop?: boolean;
  /** Two-line benefit headline that overrides the CMS one: `line1` on top,
   * then `before` + `accent` (brand red) + `after` on the second line. */
  headline?: {
    line1: { en: string; hi: string };
    before: { en: string; hi: string };
    accent: { en: string; hi: string };
    after: { en: string; hi: string };
  };
  /** Swaps the booking bar for the tabbed one: Catering / Venue / Baina &
   * Gifts tabs over Occasion · Date · Guests · Location tiles and one CTA. */
  serviceTabs?: boolean;
  /** Overrides the CMS lede under the headline. */
  lede?: { en: string; hi: string };
  /** Small ruled line above the headline, e.g. "Plan • Book • Celebrate". */
  eyebrow?: { en: string; hi: string };
  /** Shows the "Popular searches" quick-link row under the booking bar. */
  popularSearches?: boolean;
  /** Rotating background images (a slider). When set, they replace the
   * occasion/location-driven background and auto-advance every few seconds. */
  slides?: string[];
  /** Portrait slider art for phones (< sm). Falls back to `slides`. */
  mobileSlides?: string[];
  /** Desktop slides whose photo starts 20% in from the left. */
  shiftedSlides?: string[];
}) {
  const { lang, t } = useLang();
  const { hero, occasions: homeOccasions } = useHomeContent();

  const occasionList = useOccasions();
  const occasionOptions = [
    ...occasionList,
    { id: OTHER_OCCASION_ID, name: t("Other", "अन्य"), nameHi: "अन्य" },
  ];
  const guestOptions = guestPresets.map((preset) => ({
    id: String(preset),
    name: preset.toLocaleString("en-IN"),
  }));
  const locations = useLocations();

  // Location is chosen from the header bar now — the hero just consumes the
  // detected/selected city to pre-fill the Book / Find-caterers links.
  const { match: detectedMatch } = useDetectedLocation(locations);

  const [occasionId, setOccasionId] = useState(occasions[0].id);
  const [customOccasion, setCustomOccasion] = useState("");
  const [cityId, setCityId] = useState(cities[0].id);
  const [customCity, setCustomCity] = useState("");
  const [date, setDate] = useState<Date | null>(null);
  const [guests, setGuests] = useState<string>(String(guestPresets[1]));
  const [feastInterestOpen, setFeastInterestOpen] = useState(false);
  const [service, setService] = useState<"catering" | "venue" | "baina" | "essentials">("catering");
  const feastInterestDefaultPackage =
    packages.find((p) => p.popular && p.id !== "custom")?.id ??
    packages.find((p) => p.id !== "custom")?.id ??
    "";
  // Seed from IP/GPS at most once. After the visitor picks a city (or edits
  // "Other"), never let a late detection response overwrite them.
  const locationTouched = useRef(false);
  const seededFromDetection = useRef(false);

  useEffect(() => {
    if (
      !detectedMatch ||
      locationTouched.current ||
      seededFromDetection.current
    ) {
      return;
    }
    seededFromDetection.current = true;
    setCityId(detectedMatch.locationId);
    if (detectedMatch.customCity) {
      setCustomCity(detectedMatch.customCity);
    }
  }, [detectedMatch]);

  // Keep the hero location in sync when the header picker changes city.
  useEffect(() => {
    function onChanged(e: Event) {
      const entry = (e as CustomEvent<StoredLocation>).detail;
      if (!entry?.cityId) return;
      locationTouched.current = true;
      seededFromDetection.current = true;
      setCityId(entry.cityId);
      setCustomCity(entry.customCity ?? "");
    }
    window.addEventListener(LOCATION_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(LOCATION_CHANGED_EVENT, onChanged);
  }, []);

  const occasionLead = occasionLeadFor(occasionId, occasionList);

  const isOtherOccasion = occasionId === OTHER_OCCASION_ID;
  const isOtherCity = cityId === OTHER_LOCATION_ID;

  const cmsActiveBackground = resolveHeroBackground(
    hero,
    occasionId,
    cityId,
    homeOccasions.items,
  );
  const cmsBackgrounds = useMemo(
    () => collectHeroBackgroundUrls({ hero, occasions: homeOccasions }),
    [hero, homeOccasions],
  );

  // Slider: phones get the portrait set, tablet and up the landscape one.
  // Both sets render (CSS picks one), so there's no flash on hydration; the
  // dots and timer follow whichever set is on screen.
  const [slideIdx, setSlideIdx] = useState(0);
  const [isPhone, setIsPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const deskSlides = slides ?? [];
  const phoneSlides = mobileSlides?.length ? mobileSlides : deskSlides;
  const shownSlides = isPhone ? phoneSlides : deskSlides;
  const slideCount = shownSlides.length;
  const shownIdx = slideCount ? slideIdx % slideCount : 0;
  useEffect(() => {
    if (slideCount < 2) return;
    const id = window.setInterval(
      () => setSlideIdx((i) => (i % slideCount + 1) % slideCount),
      6000,
    );
    return () => window.clearInterval(id);
  }, [slideCount, slideIdx]);
  const hasSlides = deskSlides.length > 0;
  const heroBackgrounds = cmsBackgrounds;
  const activeBackground = cmsActiveBackground;

  const bookParams = new URLSearchParams({ occasion: occasionId, city: cityId });
  if (isOtherOccasion && customOccasion.trim())
    bookParams.set("occName", customOccasion.trim());
  if (isOtherCity && customCity.trim()) bookParams.set("loc", customCity.trim());
  if (date) bookParams.set("date", toYmd(date));
  bookParams.set("guests", guests);
  const bookHref = `/book?${bookParams.toString()}`;

  // Browse path — the Single Stall funnel's own front door: pick the KIND of
  // stall first (an image grid), then the caterer who runs it on the Brands
  // page, then that stall's menu. Carries the same event context the booking
  // bar collected, so nothing is asked twice further down.
  const stallParams = new URLSearchParams({ city: cityId });
  if (isOtherCity && customCity.trim()) stallParams.set("loc", customCity.trim());
  if (occasionId) stallParams.set("occasion", occasionId);
  if (isOtherOccasion && customOccasion.trim())
    stallParams.set("occName", customOccasion.trim());
  // The picker pre-fills the occasion's lead (a Wedding is a month out), which
  // suits a Feast but not a stall. Unless the guest picked a date themselves,
  // Single Stall starts at the default vendor lead (2 days) instead.
  const pickedDate =
    date && toYmd(date) !== isoAfterDays(occasionLead) ? toYmd(date) : null;
  stallParams.set("date", pickedDate ?? isoAfterDays(DEFAULT_VENDOR_LEAD_DAYS));
  stallParams.set("guests", guests);
  const vendorsHref = `/book/stall?${stallParams.toString()}`;

  const ctaLabel = cta ? (lang === "hi" ? cta.hi : cta.en) : lang === "hi" ? hero.ctaHi : hero.cta;
  const browseLabel = browseVenues ? t("Explore venues", "वेन्यू देखें") : t("Explore food stalls", "फूड स्टॉल देखें");
  const browseHref = browseVenues ? "/venues" : vendorsHref;

  const fieldLabel =
    "block truncate text-[8px] font-bold uppercase tracking-[0.12em] text-ink/65 sm:text-[10px] sm:tracking-[0.16em]";
  const divider = (
    <span
      aria-hidden="true"
      className="hidden w-px self-stretch bg-maroon/10 sm:block"
    />
  );
  const slotInputClass =
    "mt-0.5 w-full bg-transparent py-0.5 pr-1 text-xs font-semibold text-ink outline-none placeholder:text-ink/55 sm:text-sm";
  const slotButtonClass =
    "py-0.5 pr-5 text-xs font-medium sm:text-sm lg:pr-8";

  const occasionControl = (
    <>
        {isOtherOccasion ? (
          <div className="relative mt-1 flex min-w-0 items-center">
            <input
              type="text"
              value={customOccasion}
              onChange={(e) => setCustomOccasion(e.target.value)}
              placeholder={t("Type your occasion", "अपना अवसर लिखें")}
              aria-label={t("Type your occasion", "अपना अवसर लिखें")}
              className={`${slotInputClass} mt-0 pr-7`}
              autoFocus={!isOtherCity || Boolean(customCity)}
            />
            <BrandSelect
              className="absolute inset-y-0 right-0 w-7"
              options={occasionOptions}
              placeholder={t("Change occasion", "अवसर बदलें")}
              ariaLabel={t("Change occasion", "अवसर बदलें")}
              icon="chevron"
              buttonClassName="h-full w-full p-0 text-[0px] leading-none"
              iconClassName="right-0 h-3.5 w-3.5"
              direction="up"
              align="left"
              valueId={occasionId}
              displayLabel={"\u00A0"}
              onChange={(o) => {
                setOccasionId(o.id);
                if (o.id !== OTHER_OCCASION_ID) setCustomOccasion("");
              }}
            />
          </div>
        ) : (
          <BrandSelect
            className="mt-1"
            options={occasionOptions}
            placeholder={t("Choose your occasion", "अवसर चुनें")}
            ariaLabel={t("Choose your occasion", "अवसर चुनें")}
            icon="chevron"
            buttonClassName={slotButtonClass}
            iconClassName="right-1"
            direction="up"
            align="left"
            defaultId={occasions[0].id}
            valueId={occasionId}
            onChange={(o) => {
              setOccasionId(o.id);
              if (o.id !== OTHER_OCCASION_ID) setCustomOccasion("");
            }}
          />
        )}
    </>
  );
  const dateControl = (
        <DatePicker
          className="mt-1"
          placeholder={t("Pick a date", "तारीख चुनें")}
          ariaLabel={t("Pick a date", "तारीख चुनें")}
          buttonClassName={slotButtonClass}
          iconClassName="right-1"
          direction="up"
          align="center"
          defaultDaysAhead={occasionLead}
          minDaysAhead={1}
          onChange={(d) => setDate(d)}
        />
  );
  const guestsControl = (
        <BrandSelect
          className="mt-1"
          options={guestOptions}
          placeholder={t("How many guests?", "कितने मेहमान?")}
          ariaLabel={t("How many guests?", "कितने मेहमान?")}
          icon="chevron"
          buttonClassName={slotButtonClass}
          iconClassName="right-1"
          direction="up"
          align="left"
          defaultId={String(guestPresets[1])}
          valueId={guests}
          onChange={(o) => setGuests(o.id)}
        />
  );

  const bookingBar = (
    <div className="grid w-full grid-cols-[1fr_1.3fr_0.85fr] overflow-visible rounded-[1.5rem] border border-white/40 bg-white/95 p-1.5 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.75)] transition-shadow focus-within:border-cream sm:flex sm:items-stretch sm:rounded-[1.25rem] sm:p-1">
      <div className="min-w-0 flex-1 border-b border-r border-maroon/10 px-2.5 py-2 sm:border-b-0 sm:border-r-0 sm:px-3 sm:py-2.5 lg:px-4">
        <span className={fieldLabel}>{t("Occasion", "अवसर")}</span>
        {occasionControl}
      </div>

      {divider}

      <div className="min-w-0 flex-1 border-b border-r border-maroon/10 px-2.5 py-2 sm:border-b-0 sm:border-r-0 sm:px-3 sm:py-2.5 lg:px-4">
        <span className={fieldLabel}>{t("Date", "तारीख")}</span>
        {dateControl}
      </div>

      {divider}

      <div className="min-w-0 flex-1 border-b border-maroon/10 px-2.5 py-2 sm:border-b-0 sm:px-3 sm:py-2.5 lg:px-4">
        <span className={fieldLabel}>
          <span className="sm:hidden">{t("Guests", "मेहमान")}</span>
          <span className="hidden sm:inline">
            {t("No. of Guests", "मेहमानों की संख्या")}
          </span>
        </span>
        {guestsControl}
      </div>

      <div className="relative z-0 col-span-3 m-1 grid shrink-0 grid-cols-2 gap-2 sm:m-0 sm:ml-1 sm:flex sm:self-stretch sm:items-stretch">
        {FEAST_BOOKING_OPEN ? (
          <a
            href={bookHref}
            aria-label={ctaLabel}
            className={`btn-sheen flex flex-1 items-center ${giftBoxes ? "col-span-2" : ""} justify-center gap-1.5 rounded-xl bg-maroon px-3 py-2.5 text-[12px] font-bold tracking-wide text-white shadow-brand transition-all duration-200 hover:shadow-pop active:scale-[0.97] sm:min-w-[7.5rem] sm:rounded-[0.9rem] sm:px-5 sm:text-[13px]`}
          >
            <ChefHat className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">{ctaLabel}</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() => setFeastInterestOpen(true)}
            aria-label={ctaLabel}
            className={`btn-sheen flex flex-1 items-center ${giftBoxes ? "col-span-2" : ""} justify-center gap-1.5 rounded-xl bg-maroon px-3 py-2.5 text-[12px] font-bold tracking-wide text-white shadow-brand transition-all duration-200 hover:shadow-pop active:scale-[0.97] sm:min-w-[7.5rem] sm:rounded-[0.9rem] sm:px-5 sm:text-[13px]`}
          >
            <ChefHat className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">{ctaLabel}</span>
          </button>
        )}
        <a
          href={browseHref}
          aria-label={browseLabel}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-cream bg-cream px-3 py-2.5 text-[12px] font-bold tracking-wide text-maroon transition-all duration-200 hover:border-maroon hover:bg-cream active:scale-[0.97] sm:min-w-[7.5rem] sm:rounded-[0.9rem] sm:px-4 sm:text-[13px]"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {browseVenues ? (
              <path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6" />
            ) : (
              <>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </>
            )}
          </svg>
          <span className="whitespace-nowrap">{browseLabel}</span>
        </a>
        {giftBoxes && (
          <a
            href="/baina-box"
            aria-label={t("Explore Baina", "बैना देखें")}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-maroon bg-white px-3 py-2.5 text-[12px] font-bold tracking-wide text-maroon transition-all duration-200 hover:bg-maroon hover:text-white active:scale-[0.97] sm:min-w-[7.5rem] sm:rounded-[0.9rem] sm:px-4 sm:text-[13px]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="8" width="18" height="4" rx="1" />
              <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
            </svg>
            <span className="whitespace-nowrap">{t("Explore Baina", "बैना देखें")}</span>
          </a>
        )}
      </div>
    </div>
  );

  const SERVICE_TABS = [
    { id: "catering" as const, label: t("Catering", "कैटरिंग"), short: t("Catering", "कैटरिंग"), Icon: ChefHat },
    { id: "venue" as const, label: t("Venue", "वेन्यू"), short: t("Venue", "वेन्यू"), Icon: VenueIcon },
    { id: "baina" as const, label: t("Baina & Gifts", "बैना और गिफ्ट"), short: t("Baina", "बैना"), Icon: Gift },
    { id: "essentials" as const, label: t("Essentials", "ज़रूरी सेवाएं"), short: t("Essentials", "ज़रूरी"), Icon: EssentialsIcon },
  ];
  const locationOptions = locations.filter((l) => l.id !== OTHER_LOCATION_ID).map((l) => ({
    id: l.id,
    name: lang === "hi" && l.nameHi ? l.nameHi : l.name,
  }));
  const serviceCta =
    service === "venue"
      ? { label: t("Explore Venues", "वेन्यू देखें"), href: "/venues" }
      : service === "baina"
        ? { label: t("Explore Baina", "बैना देखें"), href: "/baina-box" }
        : service === "essentials"
          ? { label: t("Explore Essentials", "ज़रूरी सेवाएं देखें"), href: "/categories" }
          : { label: t("Explore Services", "सेवाएँ देखें"), href: FEAST_BOOKING_OPEN ? bookHref : null };
  const tile =
    "flex min-w-0 items-center gap-2 rounded-lg border border-maroon/10 bg-white px-2 py-0 sm:gap-2.5 sm:rounded-xl sm:px-3 sm:py-2.5 lg:flex-1 lg:gap-3 lg:px-4 lg:py-2 lg:[&_button]:text-[15px]";
  const tileIcon = "h-4 w-4 shrink-0 text-maroon sm:h-[18px] sm:w-[18px] lg:h-5 lg:w-5";
  // Phones: the tile's icon names the field, so the label is screen-reader
  // only there — keeps the card short.
  const tileLabel =
    "sr-only truncate text-[10px] font-semibold leading-tight text-ink/65 sm:not-sr-only sm:block sm:text-[11px] lg:text-[12.5px]";
  const ctaClass =
    "btn-sheen col-span-2 flex items-center justify-center gap-1.5 rounded-lg bg-maroon px-2 py-1 text-[12.5px] sm:gap-2 sm:rounded-xl sm:px-6 sm:py-3 sm:text-sm font-bold tracking-wide text-white shadow-brand transition-all duration-200 hover:shadow-pop active:scale-[0.97] sm:col-span-4 lg:shrink-0 lg:rounded-full lg:px-9 lg:py-3 lg:text-base";
  const ctaInner = (
    <>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <span className="whitespace-nowrap sm:hidden">{t("Explore", "देखें")}</span>
      <span className="hidden whitespace-nowrap sm:inline">{serviceCta.label}</span>
    </>
  );

  const tabbedBar = (
    <div className="w-full">
      <div role="tablist" aria-label={t("Choose a service", "सेवा चुनें")} className="flex gap-1 px-1.5 sm:gap-1.5 sm:px-4 lg:px-[5px]">
        {SERVICE_TABS.map(({ id, label, short, Icon }) => {
          const active = service === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setService(id)}
              className={`flex flex-1 items-center justify-center gap-1 rounded-t-xl border border-b-0 border-cream px-1 py-1 text-[11px] font-bold sm:gap-1.5 transition-colors sm:flex-none sm:px-6 sm:py-2.5 sm:text-sm lg:px-7 lg:py-2 lg:text-[15px] ${
                active
                  ? "bg-maroon text-white"
                  : "bg-white/90 text-ink hover:text-maroon"
              }`}
            >
              <Icon className="h-3 w-3 shrink-0 sm:h-4 sm:w-4 lg:h-[18px] lg:w-[18px]" />
              <span className="whitespace-nowrap sm:hidden">{short}</span>
              <span className="hidden whitespace-nowrap sm:inline">{label}</span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-7 gap-1 overflow-visible rounded-2xl border border-white/40 bg-white/95 p-1 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.75)] sm:grid-cols-4 sm:gap-2 sm:p-2.5 lg:flex lg:items-stretch lg:gap-2 lg:p-1.5">
        <div className={`${tile} col-span-4 sm:col-span-1`}>
          <Sparkle className={tileIcon} />
          <div className="min-w-0 flex-1">
            <span className={tileLabel}>{t("Occasion", "अवसर")}</span>
            {occasionControl}
          </div>
        </div>
        <div className={`${tile} col-span-3 sm:col-span-1`}>
          <Calendar className={tileIcon} />
          <div className="min-w-0 flex-1">
            <span className={tileLabel}>{t("Event Date", "कार्यक्रम की तारीख")}</span>
            {dateControl}
          </div>
        </div>
        <div className={`${tile} col-span-2 sm:col-span-1`}>
          <Users className={tileIcon} />
          <div className="min-w-0 flex-1">
            <span className={tileLabel}>{t("Guests", "मेहमान")}</span>
            {guestsControl}
          </div>
        </div>
        <div className={`${tile} col-span-3 sm:col-span-1`}>
          <MapPin className={tileIcon} />
          <div className="min-w-0 flex-1">
            <span className={tileLabel}>{t("Location", "लोकेशन")}</span>
            <BrandSelect
              className="mt-0.5"
              options={locationOptions}
              placeholder={t("Select city", "शहर चुनें")}
              ariaLabel={t("Select city", "शहर चुनें")}
              icon="chevron"
              buttonClassName={slotButtonClass}
              iconClassName="right-1"
              direction="up"
              align="right"
              valueId={cityId}
              displayLabel={isOtherCity && customCity ? customCity : undefined}
              onChange={(o) => {
                locationTouched.current = true;
                setCityId(o.id);
                setCustomCity("");
                markManualLocation(o.id);
              }}
            />
          </div>
        </div>
        {serviceCta.href ? (
          <a href={serviceCta.href} className={ctaClass}>
            {ctaInner}
          </a>
        ) : (
          <button type="button" onClick={() => setFeastInterestOpen(true)} className={ctaClass}>
            {ctaInner}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
    <section
      id="home"
      className={`relative isolate flex min-h-[100svh] flex-col overflow-x-hidden overflow-y-clip bg-white ${slides?.length ? "lg:min-h-[640px] lg:h-[100svh]" : ""}`}
    >
      <div className="hero-intro-bg absolute inset-0 -z-10">
        {hasSlides && (
          <>
            {deskSlides.map((src, i) => (
              /* Slides in `shiftedSlides` start 20% in from the left on
                 desktop (clear of the headline); their left edge fades into
                 the white ground. */
              <div
                key={`dw-${src}`}
                className={
                  // lg: frame runs 11% below the hero, cropping the bottom 10%
                  // of the art so only a sliver of its red wave shows.
                  "absolute inset-0 lg:bottom-[-11%] " +
                  (shiftedSlides?.includes(src)
                    ? "lg:left-[20%] lg:[mask-image:linear-gradient(to_right,transparent_0,black_18%)] "
                    : "") +
                  (i === slideIdx % deskSlides.length ? "z-10" : "z-0")
                }
              >
              <Image
                key={`d-${src}`}
                src={src}
                alt=""
                aria-hidden="true"
                fill
                priority={i === 0}
                sizes="100vw"
                className={
                  "hidden object-cover object-center transition-opacity duration-700 ease-out sm:block lg:object-right " +
                  (i === slideIdx % deskSlides.length ? "z-10 opacity-100" : "z-0 opacity-0")
                }
                unoptimized
              />
              </div>
            ))}
            {phoneSlides.map((src, i) => (
              <Image
                key={`m-${src}`}
                src={src}
                alt=""
                aria-hidden="true"
                fill
                priority={i === 0}
                sizes="100vw"
                className={
                  "object-cover object-top transition-opacity duration-700 ease-out sm:hidden " +
                  (i === slideIdx % phoneSlides.length ? "z-10 opacity-100" : "z-0 opacity-0")
                }
                unoptimized
              />
            ))}
          </>
        )}
        {!hasSlides && heroBackgrounds.map((src) => {
          const active = src === activeBackground;
          return (
            <Image
              key={src}
              src={src}
              alt=""
              aria-hidden="true"
              fill
              priority={src === hero.background}
              sizes="100vw"
              className={
                "scale-[1.2] object-cover object-[58%_center] transition-[opacity,transform] duration-500 ease-out sm:scale-100 sm:object-center " +
                (active
                  ? "animate-hero-drift z-10 opacity-100"
                  : "z-0 opacity-0")
              }
              unoptimized={isUnoptimized(src)}
            />
          );
        })}
      </div>

      {!hasSlides && (
        <div aria-hidden className="hero-scrim-readability absolute inset-0 -z-10" />
      )}
      {hasSlides && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 hidden bg-[linear-gradient(to_right,rgba(255,255,255,0.8)_0,rgba(255,255,255,0.62)_32%,rgba(255,255,255,0.22)_42%,transparent_50%)] lg:block"
        />
      )}

      {slideCount > 1 && (
        <div className="absolute bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] right-4 z-10 flex gap-2 sm:bottom-6 sm:right-8">
          {shownSlides.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={`Show slide ${i + 1}`}
              aria-current={i === shownIdx}
              onClick={() => setSlideIdx(i)}
              className={
                "h-2 rounded-full transition-all " +
                (i === shownIdx ? "w-6 bg-maroon lg:bg-white" : "w-2 bg-white ring-1 ring-maroon/40 lg:bg-white/55 lg:ring-0")
              }
            />
          ))}
        </div>
      )}

      <div className={`relative mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-end px-4 pb-[calc(3.4rem+env(safe-area-inset-bottom,0px))] pt-[calc(5.75rem+var(--safe-top))]  sm:px-8 sm:pb-10 sm:pt-[calc(6.5rem+var(--safe-top))] lg:px-7 lg:pb-12 lg:pt-[calc(7.5rem+var(--safe-top))] ${slides?.length ? "lg:justify-center lg:pb-[5vh] lg:pt-[calc(6.5rem+var(--safe-top))]" : ""}`}>
        <div className="relative max-w-3xl">
          {/* Slider veil, pinned to the text: clear photo above, white from
              just over the eyebrow down through the booking bar, at any
              screen height. */}
          {slides && slides.length > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 bottom-[-100vh] left-[-100vw] right-[-100vw] -z-10 lg:hidden bg-[linear-gradient(to_bottom,transparent_0,rgba(255,255,255,0.8)_2.75rem,rgba(255,255,255,0.88)_9rem)] sm:-top-16 sm:left-[-50vw] sm:right-0 sm:bg-[linear-gradient(to_right,rgba(255,255,255,0.85)_0,rgba(255,255,255,0.8)_60%,transparent_100%)] sm:[mask-image:linear-gradient(to_bottom,transparent_0,black_4rem)] lg:bottom-[-15rem] lg:[mask-image:linear-gradient(to_bottom,transparent_0,black_4rem,black_calc(100%-3rem),transparent_100%)]"
            />
          )}
          {eyebrow && (
            <p className="hero-intro-eyebrow mb-1 flex items-center gap-2.5 text-[9.5px] font-bold uppercase tracking-[0.22em] text-maroon sm:mb-3 sm:gap-4 sm:text-sm">
              <span aria-hidden="true" className="hero-intro-rule h-px w-6 origin-right bg-maroon/50 sm:w-14 lg:hidden" />
              {lang === "hi" ? eyebrow.hi : eyebrow.en}
              <span aria-hidden="true" className="hero-intro-rule h-px w-6 origin-left bg-maroon/50 sm:w-14" />
            </p>
          )}
          {/* Glow hugs each letter (no box) so the headline reads over any
              slide while the photo stays visible around it. White only. */}
          <h1 className="text-hero text-ink [text-shadow:0_0_1px_rgba(255,255,255,1),0_0_3px_rgba(255,255,255,1),0_0_8px_rgba(255,255,255,1),0_0_16px_rgba(255,255,255,0.95),0_0_28px_rgba(255,255,255,0.85),0_0_44px_rgba(255,255,255,0.6)]">
            {headlineTop && (
              <span className="animate-rise delay-1 block max-w-2xl font-sans text-[13px] font-bold uppercase leading-relaxed tracking-[0.12em] text-ink sm:text-base lg:text-lg">
                {lang === "hi" ? hero.headlineTopHi : hero.headlineTop}
              </span>
            )}
            {headline ? (
              <span className={`block ${headlineTop ? "mt-2 sm:mt-3" : ""} max-w-3xl font-display text-[1.7rem] font-normal leading-[1.04] text-maroon [perspective:900px] sm:text-[clamp(2rem,1.44rem+2.24vw,3.4rem)]`}>
                {/* Intro: line 1 drops in word by word, "Ek" slides from the
                    left, the brand word zooms in, the tail slides from the
                    right, then a brush stroke draws under the brand word. */}
                <span className="block">
                  {(lang === "hi" ? headline.line1.hi : headline.line1.en)
                    .split(" ")
                    .map((word, i, all) => (
                      <Fragment key={i}>
                        <span className="hero-intro-drop inline-block" style={{ animationDelay: `${0.3 + i * 0.12}s` }}>
                          {word}
                        </span>
                        {i < all.length - 1 && " "}
                      </Fragment>
                    ))}
                </span>
                <span className="block">
                  <span className="hero-intro-left inline-block whitespace-pre">
                    {lang === "hi" ? headline.before.hi : headline.before.en}
                  </span>
                  <span
                    className="hero-brand hero-intro-zoom relative inline-block text-maroon"
                    data-text={lang === "hi" ? headline.accent.hi : headline.accent.en}
                  >
                    {lang === "hi" ? headline.accent.hi : headline.accent.en}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 300 20"
                      preserveAspectRatio="none"
                      className="hero-brand-stroke pointer-events-none absolute -bottom-[0.14em] left-[2%] h-[0.22em] w-[96%] overflow-visible"
                    >
                      <path d="M4 14 C 70 4, 150 4, 296 10" fill="none" stroke="#B92025" strokeWidth="5" strokeLinecap="round" pathLength="1" />
                    </svg>
                  </span>
                  <span className="hero-intro-right inline-block whitespace-pre">
                    {lang === "hi" ? headline.after.hi : headline.after.en}
                  </span>
                </span>
              </span>
            ) : (
              <span className={`animate-rise delay-2 block ${headlineTop ? "mt-2 sm:mt-3" : ""} max-w-3xl font-display text-[2.25rem] font-normal leading-[1.05] text-maroon sm:text-[clamp(2.75rem,2rem+3.2vw,4.75rem)]`}>
                {lang === "hi" ? hero.headlineBottomHi : hero.headlineBottom}
              </span>
            )}
          </h1>

          <p className="hero-intro-lede mt-1.5 max-w-xl text-[12.5px] leading-[1.45] text-ink/80 sm:mt-5 sm:text-base sm:leading-7">
            {lede ? (lang === "hi" ? lede.hi : lede.en) : lang === "hi" ? hero.ledeHi : hero.lede}
          </p>
        </div>

        <div className="hero-intro-bar mt-3 max-w-5xl sm:mt-9 lg:mt-14 lg:max-w-none">
          {serviceTabs ? tabbedBar : bookingBar}
        </div>

        {popularSearches && <PopularSearches />}

        {trustBadges && (
          <ul className="animate-rise delay-5 mt-6 grid grid-cols-4 gap-0 divide-x divide-maroon/10 border-t border-maroon/10 pt-4 sm:mt-12 sm:pt-7">
            {hero.trustBadges.map((badge) => {
              const Icon = TRUST_ICON[badge.icon] ?? ShieldCheck;
              const title = lang === "hi" ? badge.titleHi : badge.title;
              const sub = lang === "hi" ? badge.subHi : badge.sub;
              return (
                <li
                  key={badge.id}
                  className="flex min-w-0 flex-col items-center gap-1 px-1 text-center sm:flex-row sm:items-start sm:gap-3 sm:px-5 sm:text-left sm:first:pl-0 sm:last:pr-0"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/85 text-maroon ring-1 ring-maroon/12 sm:mt-0.5 sm:h-9 sm:w-9">
                    <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block min-h-[2.5em] text-[9px] font-semibold leading-tight -tracking-[0.02em] text-ink sm:min-h-0 sm:text-[13px] sm:tracking-wide">
                      {title}
                    </span>
                    <span className="mt-0.5 block text-[8px] leading-tight text-ink/65 sm:mt-1 sm:text-xs sm:leading-snug">
                      {sub}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
    {!FEAST_BOOKING_OPEN && (
      <FeastInterestPopup
        open={feastInterestOpen}
        onClose={() => setFeastInterestOpen(false)}
        initialPackageId={feastInterestDefaultPackage}
      />
    )}
    </>
  );
}

/** Quick links under the hero booking bar. Desktop: one line. Phones: a
 * swipeable chip row that bleeds to the screen edge (Swiggy / Zomato style). */
const POPULAR: { en: string; hi: string; href: string; icon: ReactNode }[] = [
  {
    en: "Wedding Catering",
    hi: "शादी कैटरिंग",
    href: "/landing/catering",
    icon: <path d="M3 17.5h18M4.5 17.5a7.5 7.5 0 0 1 15 0M12 10V8M10.5 8h3" />,
  },
  {
    en: "Banquet Halls",
    hi: "बैंक्वेट हॉल",
    href: "/venues?q=Banquet%20Hall",
    icon: <path d="M5 20V6.5L12 4l7 2.5V20M3.5 20h17M9 20v-4h6v4M9 9h1.5M13.5 9H15M9 12.5h1.5M13.5 12.5H15" />,
  },
  {
    en: "Baina Gift Boxes",
    hi: "बैना गिफ्ट बॉक्स",
    href: "/baina-box",
    icon: <path d="M3.5 8h17v4h-17zM5 12v8.5h14V12M12 8v12.5M12 8c-1.5-3-5-3.5-5-1.2C7 8 9 8 12 8Zm0 0c1.5-3 5-3.5 5-1.2C17 8 15 8 12 8Z" />,
  },
  {
    en: "Event Essentials",
    hi: "इवेंट ज़रूरतें",
    href: "/categories",
    icon: <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12.5l9 5 9-5M3 16.5l9 5 9-5" />,
  },
  {
    en: "Catering Packages",
    hi: "कैटरिंग पैकेज",
    href: "/service-packages",
    icon: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" />,
  },
];

function PopularSearches() {
  const { lang, t } = useLang();
  return (
    <nav
      aria-label={t("Popular searches", "लोकप्रिय खोजें")}
      className="hero-intro-chips -mx-4 mt-2.5 flex items-center gap-1.5 sm:mx-0 sm:gap-2.5 sm:mt-5 lg:gap-3"
    >
      {/* Phones: a pinned "trending" badge stands in for the text label. */}
      <span
        title={t("Popular searches", "लोकप्रिय खोजें")}
        className="ml-4 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-maroon text-white shadow-[0_4px_12px_-6px_rgba(185,32,37,0.6)] sm:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="m3 17 6-6 4 4 8-8M15 7h6v6" />
        </svg>
        <span className="sr-only">{t("Popular searches", "लोकप्रिय खोजें")}</span>
      </span>
      <span className="hidden shrink-0 text-sm font-bold text-maroon sm:inline lg:text-[15px]">
        {t("Popular searches:", "लोकप्रिय खोजें:")}
      </span>
      <ul className="flex min-w-0 flex-1 snap-x scroll-pl-0 scroll-pr-4 gap-2 overflow-x-auto pb-1 pr-4 sm:pr-0 sm:scroll-pr-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:gap-2.5">
        {POPULAR.map((p) => (
          <li key={p.href} className="shrink-0 snap-start">
            <Link
              href={p.href}
              className="flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border border-maroon/20 bg-white/90 px-3 text-[11.5px] font-semibold text-black sm:h-9 sm:px-3.5 sm:text-[13px] shadow-[0_4px_12px_-8px_rgba(0,0,0,0.35)] backdrop-blur-sm transition-colors hover:border-maroon hover:text-maroon active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon lg:h-10 lg:px-4 lg:text-sm"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-maroon sm:h-4 sm:w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                {p.icon}
              </svg>
              {lang === "hi" ? p.hi : p.en}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
