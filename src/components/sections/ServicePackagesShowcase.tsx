"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLang } from "@/lib/i18n";
import { money } from "@/lib/money";
import { useServices } from "@/lib/services";
import { servicePhoto, type ServicePackage } from "@/lib/data";
import { isUnoptimized } from "@/lib/homeContent";
import { tierRangeLabel } from "@/lib/servicePricing";
import { Glyph, type TileIcon } from "@/components/sections/TileRow";

/**
 * /service-packages — "Choose Your Service Package".
 *
 * Reads the same admin-managed list the Single Stall "Serving & Essentials"
 * step uses (`useServices` → Admin → Service Packages), so names, photos,
 * inclusions and prices always match what checkout charges. Every package is
 * shown, ₹0 "No Service" included.
 *
 * Layout follows the client template: phones get one compact horizontal row
 * per package (photo · name + 3 icon highlights · price + View Details); sm+
 * gets a card grid. "View Details" opens the same info the Single Stall picker
 * shows — Included, Not included, Best for, Price by guests.
 */

type T = (en: string, hi: string) => string;
type Lang = "en" | "hi";

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon";

/** Per-guest band, e.g. "₹80 – ₹150" — the guest table's cheapest → dearest. */
function priceBand(pkg: ServicePackage): string {
  const tiers = pkg.guestTiers ?? [];
  if (tiers.length) {
    const prices = tiers.map((x) => x.price);
    const lo = Math.min(...prices);
    const hi = Math.max(...prices);
    return lo === hi ? money(lo) : `${money(lo)} – ${money(hi)}`;
  }
  if (!pkg.perPlate || pkg.priceMax <= pkg.priceMin) return money(pkg.priceMin);
  return `${money(pkg.priceMin)} – ${money(pkg.priceMax)}${pkg.openTop ? "+" : ""}`;
}

/** Highest price a package can charge — 0 means it adds nothing to the bill. */
function topPrice(pkg: ServicePackage): number {
  const tiers = pkg.guestTiers ?? [];
  return Math.max(pkg.priceMin, pkg.priceMax, ...tiers.map((x) => x.price));
}

/** "No Service" ships with a crossed-out-plate icon from the admin, which
 *  clashes with the other cards' food photos — it gets a stall photo here. */
const NO_SERVICE_PHOTO = "/services/no-service.jpg";
const cardPhoto = (pkg: ServicePackage) => (pkg.id === "no-service" ? NO_SERVICE_PHOTO : servicePhoto(pkg));

type Highlight = { icon: TileIcon; en: string; hi: string };

/** Three short card highlights per known package, condensed from its admin
 *  inclusions (the full list is under View Details). Unknown / newly added
 *  packages fall back to their first inclusions. */
const HIGHLIGHTS: Record<string, Highlight[]> = {
  "no-service": [
    { icon: "store", en: "Stall Kitchen", hi: "स्टॉल किचन" },
    { icon: "cutlery", en: "Kitchen Utensils", hi: "किचन बर्तन" },
    { icon: "cloche", en: "Disposables", hi: "डिस्पोज़ेबल" },
  ],
  essential: [
    { icon: "cloche", en: "Crockery & Bowls", hi: "क्रॉकरी और बाउल" },
    { icon: "store", en: "Tent Tables", hi: "टेंट टेबल" },
    { icon: "glass", en: "Water Bottles", hi: "पानी की बोतलें" },
  ],
  standard: [
    { icon: "cloche", en: "Ceramic Crockery", hi: "सिरेमिक क्रॉकरी" },
    { icon: "cutlery", en: "Cutlery Set", hi: "कटलरी सेट" },
    { icon: "store", en: "LED Buffet", hi: "LED बुफे" },
  ],
  premium: [
    { icon: "gem", en: "Bone China", hi: "बोन चाइना" },
    { icon: "glass", en: "Premium Glassware", hi: "प्रीमियम ग्लासवेयर" },
    { icon: "chef", en: "LED Counters", hi: "LED काउंटर" },
  ],
  ultra: [
    { icon: "gem", en: "Imported Crockery", hi: "इम्पोर्टेड क्रॉकरी" },
    { icon: "cutlery", en: "Gold/Silver Cutlery", hi: "गोल्ड/सिल्वर कटलरी" },
    { icon: "store", en: "Designer Buffet", hi: "डिज़ाइनर बुफे" },
  ],
};

/** An icon for an inclusion line, picked from its wording (fallback path). */
function lineIcon(line: string): TileIcon {
  const l = line.toLowerCase();
  if (/staff|waiter|crew|butler|server|host/.test(l)) return "people";
  if (/counter|live|chef/.test(l)) return "chef";
  if (/cutlery/.test(l)) return "cutlery";
  if (/glass|water/.test(l)) return "glass";
  if (/crockery|plate|bowl|china/.test(l)) return "cloche";
  if (/decor|luxury|gold|silver|premium|imported|flower/.test(l)) return "gem";
  return "store";
}

function highlightsFor(pkg: ServicePackage, lang: Lang): { icon: TileIcon; label: string }[] {
  const known = HIGHLIGHTS[pkg.id];
  if (known) return known.map((h) => ({ icon: h.icon, label: lang === "hi" ? h.hi : h.en }));
  const own = pkg.includes.filter((l) => !/^everything/i.test(l));
  return (own.length >= 3 ? own : pkg.includes).slice(0, 3).map((l) => ({ icon: lineIcon(l), label: l }));
}

/** Admin copy names tiers by badge ("Everything in Package A", "anything from
 *  Package A, B, C and D"). Customers never see those badges, so each letter
 *  is swapped for that package's real name. */
function resolvePackageRefs(text: string, packages: ServicePackage[], lang: Lang): string {
  const nameFor = (code: string) => {
    const pkg = packages.find((p) => p.badge.replace(/^package\s+/i, "").trim().toUpperCase() === code.toUpperCase());
    return pkg ? (lang === "hi" ? pkg.nameHi : pkg.name) : `Package ${code}`;
  };
  return text.replace(/\bpackages?\s+([A-Z0-9]\b(?:\s*(?:,|&|and)\s*[A-Z0-9]\b)*)/gi, (_m, list: string) => {
    const names = list.split(/\s*(?:,|&|\band\b)\s*/i).filter(Boolean).map(nameFor);
    if (names.length === 1) return names[0];
    return `${names.slice(0, -1).join(", ")} ${lang === "hi" ? "और" : "and"} ${names[names.length - 1]}`;
  });
}

export default function ServicePackagesShowcase() {
  const { lang, t } = useLang();
  const packages = useServices();
  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = packages.find((p) => p.id === detailId);
  // "Most Popular" = Package C (premium) when present, else the third card.
  const popularId = packages.find((p) => p.id === "premium")?.id ?? packages[2]?.id;

  return (
    <section id="service-packages" className="relative mx-auto max-w-7xl px-3 pb-8 pt-3 sm:px-8 sm:pb-10 sm:pt-2">
      {/* Breadcrumb + heading, left-aligned and compact so the packages start
          right under it at every width. */}
      <header className="px-1">
        <nav aria-label={t("Breadcrumb", "ब्रेडक्रंब")} className="flex items-center gap-1.5 text-[12.5px] sm:text-[13px]">
          <Link href="/" aria-label={t("Back to home", "होम पर वापस")} className={`-ml-1 rounded-full p-1 text-maroon ${ring}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden="true">
              <path d="M19 12H5M11 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <Link href="/" className={`text-black ${ring}`}>{t("Home", "होम")}</Link>
          <span aria-hidden className="text-black/50">›</span>
          <span aria-current="page" className="font-semibold text-maroon">{t("Service Packages", "सर्विस पैकेज")}</span>
        </nav>
        <h1 className="mt-1 font-display text-[25px] leading-tight text-maroon sm:text-[32px]">
          {t("Choose Your Service Package", "अपना सर्विस पैकेज चुनें")}
        </h1>
        <p className="text-[12.5px] text-black sm:text-[14px]">
          {t("Menu finalized. Now choose your perfect service experience.", "मेन्यू फ़ाइनल? अब चुनिए अपना परफेक्ट सर्विस अनुभव।")}
        </p>
      </header>

      {/* Phones: one clean card per package. */}
      <ul className="mt-3 space-y-3 sm:hidden">
        {packages.map((pkg) => (
          <li key={pkg.id}>
            <PackageRow pkg={pkg} popular={pkg.id === popularId} lang={lang} t={t} onDetails={() => setDetailId(pkg.id)} />
          </li>
        ))}
      </ul>

      {/* sm+: card grid. */}
      <ul className="mt-6 hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {packages.map((pkg) => (
          <li key={pkg.id}>
            <PackageCard pkg={pkg} popular={pkg.id === popularId} lang={lang} t={t} onDetails={() => setDetailId(pkg.id)} />
          </li>
        ))}
      </ul>

      <TrustStrip t={t} />
      <CompareAll packages={packages} lang={lang} t={t} />

      {detail && (
        <PackageDialog pkg={detail} packages={packages} lang={lang} t={t} onClose={() => setDetailId(null)} />
      )}
    </section>
  );
}

/* ── Phone card ────────────────────────────────────────────────────────── */

function PackageRow({
  pkg,
  popular,
  lang,
  t,
  onDetails,
}: {
  pkg: ServicePackage;
  popular: boolean;
  lang: Lang;
  t: T;
  onDetails: () => void;
}) {
  const photo = cardPhoto(pkg);
  const free = topPrice(pkg) <= 0;

  return (
    <article
      className={`rounded-2xl bg-white p-2.5 shadow-[0_8px_20px_-16px_rgba(0,0,0,0.45)] ${popular ? "ring-[1.5px] ring-maroon" : "ring-1 ring-cream"}`}
    >
      <div className="flex gap-3">
        <div className="relative h-[6.25rem] w-[34%] shrink-0 overflow-hidden rounded-xl bg-cream">
          {photo && <Image src={photo} alt="" fill sizes="140px" className="object-cover" unoptimized={isUnoptimized(photo)} />}
          {popular && <PopularPill t={t} small />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <h2 className="break-words font-display text-[18px] leading-tight text-maroon">{lang === "hi" ? pkg.nameHi : pkg.name}</h2>
          <p className="break-words text-[11.5px] leading-snug text-black">{lang === "hi" ? pkg.subtitleHi : pkg.subtitle}</p>
          <ul className="mt-2 grid grid-cols-3 gap-x-1">
            {highlightsFor(pkg, lang).map((h) => (
              <li key={h.label} className="flex flex-col items-center gap-0.5 text-center">
                <Glyph name={h.icon} className="h-5 w-5 shrink-0 text-maroon" />
                <span className="line-clamp-2 text-[10px] leading-[1.2] text-black">{h.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl bg-[rgba(240,208,158,0.3)] py-1.5 pl-3 pr-1.5">
        <div className="min-w-0">
          <p className="text-[10.5px] leading-tight text-maroon">{free ? t("Price", "कीमत") : t("Starting from", "शुरुआती कीमत")}</p>
          <p className="flex flex-wrap items-baseline gap-x-1 leading-tight">
            <span className="text-[17px] font-bold text-maroon">{free ? t("No extra charge", "कोई अतिरिक्त शुल्क नहीं") : priceBand(pkg)}</span>
            {!free && <span className="text-[11px] text-black">{pkg.perPlate ? t("/ guest", "/ मेहमान") : t("flat", "एकमुश्त")}</span>}
          </p>
        </div>
        <div className="w-[7.25rem] shrink-0 min-[380px]:w-[8.5rem]">
          <BookButton pkg={pkg} t={t} />
        </div>
      </div>
      <div className="mt-1.5">
        <DetailsButton onClick={onDetails} t={t} subtle />
      </div>
    </article>
  );
}

/* ── sm+ card ──────────────────────────────────────────────────────────── */

function PackageCard({
  pkg,
  popular,
  lang,
  t,
  onDetails,
}: {
  pkg: ServicePackage;
  popular: boolean;
  lang: Lang;
  t: T;
  onDetails: () => void;
}) {
  const photo = cardPhoto(pkg);
  const free = topPrice(pkg) <= 0;

  return (
    <article
      className={`relative flex h-full flex-col rounded-[18px] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.04),0_18px_34px_-26px_rgba(0,0,0,0.45)] ${
        popular ? "ring-2 ring-maroon" : "ring-1 ring-cream"
      }`}
    >
      {popular && <PopularPill t={t} />}

      <div className="relative aspect-[16/9] overflow-hidden rounded-t-[18px] bg-cream">
        {photo && (
          <Image src={photo} alt="" fill sizes="(min-width:1280px) 240px, (min-width:1024px) 30vw, 45vw" className="object-cover" unoptimized={isUnoptimized(photo)} />
        )}
      </div>

      <div className="flex flex-1 flex-col px-3.5 pb-3.5">
        <h3 className="mt-2.5 text-center font-display text-[20px] leading-tight text-maroon xl:text-[18px]">{lang === "hi" ? pkg.nameHi : pkg.name}</h3>
        <p className="line-clamp-2 text-center text-[12.5px] leading-snug text-black">{lang === "hi" ? pkg.subtitleHi : pkg.subtitle}</p>

        <ul className="mb-3 mt-2.5 space-y-2">
          {highlightsFor(pkg, lang).map((h) => (
            <li key={h.label} className="flex items-center gap-2.5 text-[13px] text-black">
              <Glyph name={h.icon} className="h-5 w-5 shrink-0 text-maroon" />
              <span className="min-w-0 break-words leading-snug">{h.label}</span>
            </li>
          ))}
        </ul>

        <div className={`mt-auto rounded-xl px-2 py-2 text-center ${popular ? "bg-maroon text-white" : "bg-[rgba(240,208,158,0.35)] text-black"}`}>
          <p className="text-[12px]">{free ? t("Price", "कीमत") : t("Starting from", "शुरुआती कीमत")}</p>
          <p className="whitespace-nowrap">
            <span className={`text-[19px] font-bold leading-none ${popular ? "text-white" : "text-maroon"}`}>
              {free ? t("No extra charge", "कोई अतिरिक्त शुल्क नहीं") : priceBand(pkg)}
            </span>
            {!free && <span className="ml-1 text-[11px]">{pkg.perPlate ? t("/ guest", "/ मेहमान") : t("flat", "एकमुश्त")}</span>}
          </p>
        </div>
        <div className="mt-2.5 space-y-2">
          <BookButton pkg={pkg} t={t} />
          <DetailsButton onClick={onDetails} t={t} />
        </div>
      </div>
    </article>
  );
}

/* ── Details pop-up ────────────────────────────────────────────────────── */

/** Bottom sheet on phones, centred dialog on sm+. Portalled to <body> so the
 *  floating header's stacking context can't sit on top of it. */
function PackageDialog({
  pkg,
  packages,
  lang,
  t,
  onClose,
}: {
  pkg: ServicePackage;
  packages: ServicePackage[];
  lang: Lang;
  t: T;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      opener?.focus();
    };
  }, [onClose]);

  const photo = cardPhoto(pkg);
  const free = topPrice(pkg) <= 0;
  const name = lang === "hi" ? pkg.nameHi : pkg.name;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={name}>
      <button type="button" aria-label={t("Close", "बंद करें")} onClick={onClose} className="absolute inset-0 bg-black/50" />
      <div className="relative flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-[22px] bg-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] sm:max-h-[85vh] sm:max-w-lg sm:rounded-[22px]">
        <div className="relative h-32 shrink-0 bg-cream sm:h-40">
          {photo && <Image src={photo} alt="" fill sizes="512px" className="object-cover" unoptimized={isUnoptimized(photo)} />}
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("Close", "बंद करें")}
            className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-black shadow-[0_4px_12px_-4px_rgba(0,0,0,0.4)] ${ring}`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-3 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-[22px] leading-tight text-maroon">{name}</h2>
              <p className="text-[12.5px] text-black">{lang === "hi" ? pkg.subtitleHi : pkg.subtitle}</p>
            </div>
            <div className="shrink-0 rounded-xl bg-[rgba(240,208,158,0.35)] px-3 py-1.5 text-right">
              <p className="text-[10.5px] text-black">{free ? t("Price", "कीमत") : t("Starting from", "शुरुआती कीमत")}</p>
              <p className="whitespace-nowrap text-[16px] font-bold leading-tight text-maroon">
                {free ? t("No extra charge", "कोई अतिरिक्त शुल्क नहीं") : priceBand(pkg)}
              </p>
              {!free && <p className="text-[10.5px] text-black">{pkg.perPlate ? t("per guest", "प्रति मेहमान") : t("flat", "एकमुश्त")}</p>}
            </div>
          </div>
          <div className="mt-3 border-t border-cream pt-3">
            <PackageDetails pkg={pkg} packages={packages} lang={lang} t={t} />
          </div>
        </div>
        <div className="shrink-0 border-t border-cream bg-white px-4 pb-[max(0.75rem,var(--safe-bottom))] pt-3 sm:px-6 sm:pb-4">
          <BookButton pkg={pkg} t={t} />
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ── Shared bits ───────────────────────────────────────────────────────── */

function PopularPill({ t, small = false }: { t: T; small?: boolean }) {
  return small ? (
    <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-cream px-1.5 py-0.5 text-[9px] font-bold text-maroon">
      <Glyph name="award" className="h-2.5 w-2.5" />
      {t("Most Popular", "सबसे लोकप्रिय")}
    </span>
  ) : (
    <span className="absolute -top-3 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-cream px-3 py-1 text-[11px] font-bold text-maroon">
      <Glyph name="award" className="h-3.5 w-3.5" />
      {t("Most Popular", "सबसे लोकप्रिय")}
    </span>
  );
}

/** Single Stall checkout with this package already chosen — service
 *  packages are sold alongside a stall, never on their own. */
function bookHref(pkg: ServicePackage): string {
  return `/book/stall?service=${pkg.id === "no-service" ? "none" : encodeURIComponent(pkg.id)}`;
}

function BookButton({ pkg, t }: { pkg: ServicePackage; t: T }) {
  return (
    <Link
      href={bookHref(pkg)}
      className={`flex w-full items-center justify-center gap-1 rounded-full border border-maroon bg-maroon px-3 py-2 text-[13.5px] font-semibold text-white transition-colors hover:border-black hover:bg-black ${ring}`}
    >
      {t("Book Now", "अभी बुक करें")}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4 shrink-0" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}

function DetailsButton({ onClick, t, subtle = false }: { onClick: () => void; t: T; subtle?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className={`flex w-full items-center justify-center gap-1 rounded-full px-3 text-[13.5px] font-semibold text-maroon transition-colors ${ring} ${
        subtle ? "py-1 underline-offset-2 hover:underline" : "border border-maroon py-2 hover:bg-maroon hover:text-white"
      }`}
    >
      {t("View Details", "विवरण देखें")}
    </button>
  );
}

function DetailHeading({ children }: { children: ReactNode }) {
  return <h3 className="font-sans text-[11px] font-bold uppercase tracking-wider text-maroon">{children}</h3>;
}

/** The pop-up's body — the same blocks the Single Stall Essentials picker shows. */
function PackageDetails({ pkg, packages, lang, t }: { pkg: ServicePackage; packages: ServicePackage[]; lang: Lang; t: T }) {
  const tiers = pkg.guestTiers ?? [];
  const ref = (line: string) => resolvePackageRefs(line, packages, lang);
  return (
    <div className="space-y-3.5 text-left">
      {pkg.includes.length > 0 && (
        <section>
          <DetailHeading>{t("Included", "शामिल")}</DetailHeading>
          <ul className="mt-1.5 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
            {pkg.includes.map((line) => (
              <li key={line} className="flex items-start gap-1.5 text-[13px] leading-snug text-black">
                <span aria-hidden className="mt-[2px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-maroon text-[8px] font-bold text-white">
                  ✓
                </span>
                {ref(line)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {pkg.notIncluded.length > 0 && (
        <section>
          <DetailHeading>{t("Not included", "शामिल नहीं")}</DetailHeading>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {pkg.notIncluded.map((line) => (
              <li key={line} className="inline-flex items-center gap-1 rounded-full border border-cream bg-white px-2.5 py-0.5 text-[12px] text-black/70">
                <span aria-hidden className="text-[9px] font-bold">✕</span>
                {ref(line.replace(/^No\s+/i, ""))}
              </li>
            ))}
          </ul>
        </section>
      )}

      {pkg.bestFor.length > 0 && (
        <section>
          <DetailHeading>{t("Best for", "इनके लिए")}</DetailHeading>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {pkg.bestFor.map((b) => (
              <li key={b} className="rounded-full bg-[rgba(240,208,158,0.35)] px-2.5 py-0.5 text-[12px] text-black">{b}</li>
            ))}
          </ul>
        </section>
      )}

      {tiers.length > 0 && (
        <section>
          <DetailHeading>{t("Price by guests", "मेहमानों के हिसाब से कीमत")}</DetailHeading>
          <table className="mt-1 w-full text-left text-[13px]">
            <tbody className="divide-y divide-cream">
              {tiers.map((tier) => (
                <tr key={tier.minGuests}>
                  <td className="py-1.5 text-black">
                    {tierRangeLabel(tier)} {t("guests", "मेहमान")}
                  </td>
                  <td className="py-1.5 text-right font-semibold text-maroon">
                    {money(tier.price)}
                    {pkg.perPlate ? t(" / guest", " / मेहमान") : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

const TRUST: { icon: TileIcon; en: string; hi: string; subEn: string; subHi: string }[] = [
  { icon: "award", en: "Trusted Caterers", hi: "भरोसेमंद कैटरर", subEn: "100% verified partners", subHi: "100% सत्यापित पार्टनर" },
  { icon: "store", en: "Transparent Pricing", hi: "पारदर्शी कीमत", subEn: "No hidden charges", subHi: "कोई छिपा शुल्क नहीं" },
  { icon: "people", en: "Dedicated Support", hi: "समर्पित सहायता", subEn: "24x7 assistance", subHi: "24x7 सहायता" },
  { icon: "gem", en: "Quality Assured", hi: "गुणवत्ता आश्वासन", subEn: "Hygienic & premium service", subHi: "स्वच्छ और प्रीमियम सेवा" },
];

function TrustStrip({ t }: { t: T }) {
  return (
    // 2×2 on phones / small tablets (four side-by-side columns were too
    // narrow — titles ran into the next cell), one row of four from md up.
    // `gap-px` over a cream fill draws the dividers in both directions.
    <ul className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-cream shadow-[0_8px_20px_-16px_rgba(0,0,0,0.45)] ring-1 ring-cream sm:mt-8 md:grid-cols-4">
      {TRUST.map((item) => (
        <li
          key={item.en}
          className="flex min-w-0 items-center gap-2.5 bg-white px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3.5 md:justify-center"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream/40 sm:h-10 sm:w-10">
            <Glyph name={item.icon} className="h-5 w-5 text-maroon sm:h-6 sm:w-6" />
          </span>
          <span className="min-w-0">
            <span className="block text-[12.5px] font-bold leading-tight text-maroon sm:text-[14px]">{t(item.en, item.hi)}</span>
            <span className="mt-0.5 block text-[11px] leading-snug text-black sm:text-[12px]">{t(item.subEn, item.subHi)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** "Compare All Packages" — reveals one side-by-side table of every package. */
function CompareAll({ packages, lang, t }: { packages: ServicePackage[]; lang: Lang; t: T }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 sm:mt-6">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="compare-packages"
        className={`mx-auto flex w-[88%] max-w-md items-center justify-center gap-3 rounded-full bg-maroon px-6 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-black ${ring}`}
      >
        <Glyph name="grid" className="h-5 w-5" />
        {open ? t("Hide Comparison", "तुलना छिपाएं") : t("Compare All Packages", "सभी पैकेज की तुलना करें")}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className={`h-4 w-4 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div id="compare-packages" className="mt-3 overflow-x-auto rounded-2xl bg-white ring-1 ring-cream">
          <table className="w-full min-w-[34rem] text-left text-[12px] sm:text-[13px]">
            <thead className="bg-[rgba(240,208,158,0.35)] text-maroon">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">{t("Package", "पैकेज")}</th>
                <th scope="col" className="px-3 py-2 font-bold">{t("Best for", "इनके लिए")}</th>
                <th scope="col" className="px-3 py-2 font-bold">{t("Per guest", "प्रति मेहमान")}</th>
                <th scope="col" className="px-3 py-2 font-bold">{t("Highlights", "मुख्य बातें")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream">
              {packages.map((pkg) => (
                <tr key={pkg.id}>
                  <th scope="row" className="px-3 py-2 font-semibold text-black">{lang === "hi" ? pkg.nameHi : pkg.name}</th>
                  <td className="px-3 py-2 text-black">{lang === "hi" ? pkg.subtitleHi : pkg.subtitle}</td>
                  <td className="whitespace-nowrap px-3 py-2 font-semibold text-maroon">
                    {topPrice(pkg) <= 0 ? t("No extra charge", "कोई अतिरिक्त शुल्क नहीं") : priceBand(pkg)}
                  </td>
                  <td className="px-3 py-2 text-black">{highlightsFor(pkg, lang).map((h) => h.label).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
