"use client";

import { LineIcon } from "@/components/glyphs";
import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import PublicShell from "@/components/app/PublicShell";
import CompareTray from "@/components/vendors/CompareTray";
import { useLang } from "@/lib/i18n";
import { Button, EmptyState, SkeletonList, WishlistButton } from "@/components/ui";
import { listingCateringCategories, type VendorListing } from "@/lib/data";
import { photoNeedsUnoptimized } from "@/lib/photoLinks";
import { useAllVendorsStatus, type VendorsPayload } from "@/lib/useAllVendors";
import { ratingBadgeClass } from "@/components/reviews/reviewDisplay";

// Sharp sources only (the old /landing/gif_* files are ~400px thumbnails);
// `focus` crops/zooms a shared photo differently so no two tiles look alike
// (zoom also trims the red swoosh baked into the hero slides).
const CATEGORIES: { en: string; hi: string; image: string; focus: string }[] = [
  { en: "Baina Boxes", hi: "बैना बॉक्स", image: "/hero-slides/baina-box.jpg", focus: "object-[80%_55%] scale-[1.3] origin-[50%_30%]" },
  { en: "Sweet Boxes", hi: "मिठाई बॉक्स", image: "/services/baina.jpg", focus: "scale-[1.9] origin-[42%_72%]" },
  { en: "Gifting Hampers", hi: "गिफ्ट हैम्पर", image: "/landing/gif_hero.jpg", focus: "object-center" },
  { en: "Dry Fruits", hi: "ड्राई फ्रूट्स", image: "/services/baina.jpg", focus: "scale-[2] origin-[38%_8%]" },
  { en: "Festive Gifts", hi: "त्योहार उपहार", image: "/hero-slides/lantern-walkway.jpg", focus: "object-[78%_40%] scale-[1.3] origin-[50%_25%]" },
  { en: "Wedding Gifts", hi: "शादी उपहार", image: "/hero-slides/m-baina-gifts.jpg", focus: "object-[50%_8%]" },
  { en: "Corporate Gifts", hi: "कॉर्पोरेट उपहार", image: "/landing/gif_hero.jpg", focus: "scale-[1.9] origin-[62%_28%]" },
];

/** Every vendor who declared the Baina Box category — boxes are ordered from
 *  the panel on their profile. */
export default function BainaBoxOverview({
  initialVendors,
}: {
  /** Server snapshot of `/api/vendors` — sweet houses paint on the first frame. */
  initialVendors?: VendorsPayload | null;
} = {}) {
  const { t } = useLang();
  const { vendors: all, loaded } = useAllVendorsStatus(0, initialVendors);
  const vendors = all.filter((v) =>
    listingCateringCategories(v).includes("baina-box"),
  );
  // Every sweet house shows on the page — no "View all" toggle.
  const shown = vendors;
  const rail = useRef<HTMLDivElement>(null);

  const scrollRail = (dir: 1 | -1) =>
    rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    // `hero`: the banner runs under the floating header (no shell spacer).
    <PublicShell hero>
      {/* Phones: the footer below already clears the tab bar, so the extra
          bottom-safe pad + spacer only left a blank band above it. */}
      <div className="app-bottom-safe max-sm:pb-0!">
        {/* ── Hero (tablet/desktop) ─────────────────────────────
            The client's banner art is only 1199px wide, so its baked-in copy
            went soft when stretched across big screens. The copy is coded
            (always crisp); only the box photo on the art's right edge is
            shown, faded into the wash. */}
        <section className="relative isolate hidden overflow-hidden bg-white pt-5 sm:block">
          <div aria-hidden="true" className="absolute inset-0 -z-20 bg-cream/25" />
          {/* Right crop of the art: the banner is drawn at section height,
              right-anchored, inside a box sized to the photo's share of it
              (source x 560→1199 of 1199×233), so none of its text shows. */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 -z-10 aspect-[639/233] overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_30%)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/baina-banner.png"
              alt=""
              className="absolute right-0 top-0 h-full w-auto max-w-none"
            />
          </div>
          <div className="relative mx-auto flex h-[clamp(240px,31vh,360px)] max-w-7xl flex-col justify-center px-4 sm:px-6 lg:px-8">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-maroon lg:text-sm">
              {t("Baina & Gifts Marketplace", "बैना और उपहार मार्केटप्लेस")}
            </p>
            <h1 className="font-display mt-2 max-w-[60%] text-[2rem] leading-[1.1] text-maroon lg:text-[2.75rem]">
              {t(
                "Baina Boxes, Sweet Boxes & Gifting for Every Occasion",
                "हर अवसर के लिए बैना बॉक्स, मिठाई बॉक्स और उपहार",
              )}
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-ink lg:text-base">
              {t(
                "Explore premium Baina, mithai gifts, hampers and bhaji packaging from Lucknow's most iconic brands.",
                "लखनऊ के सबसे प्रसिद्ध ब्रांड्स से प्रीमियम बैना, मिठाई उपहार, हैम्पर्स और भाजी पैकेजिंग देखें।",
              )}
            </p>
            <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
              <TrustItem icon={<CheckBadgeIcon />} label={t("Trusted Sweet Houses", "भरोसेमंद मिठाई घर")} />
              <TrustItem icon={<GiftIcon />} label={t("Custom Packaging", "कस्टम पैकेजिंग")} />
              <TrustItem icon={<TruckIcon />} label={t("Bulk & Event Orders", "बल्क और इवेंट ऑर्डर")} />
            </ul>
          </div>
        </section>

        {/* ── Phone layout — built from docs/Baina & Gifts · Mobile — FINAL
            (the site header + bottom tab bar stay; colours mapped to brand). */}
        <BainaPhone vendors={vendors} loaded={loaded} />

        <div className="mx-auto hidden max-w-7xl px-4 sm:block sm:px-6 lg:px-8">
          {/* ── Shop by Category ────────────────────────────────── */}
          <section className="mt-8 sm:mt-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="font-display text-2xl text-ink sm:text-[1.55rem]">
                {t("Shop by Category", "श्रेणी से खरीदें")}
              </h2>
              <p className="hidden text-sm text-ink sm:block">
                {t(
                  "Pick the perfect sweet, baina or gift for your celebration.",
                  "अपने उत्सव के लिए सही मिठाई, बैना या उपहार चुनें।",
                )}
              </p>
            </div>

            <div className="relative mt-2 hidden sm:block">
              <RailArrow dir={-1} onClick={() => scrollRail(-1)} label={t("Scroll left", "बाएँ स्क्रॉल करें")} />
              <div
                ref={rail}
                className="no-scrollbar flex snap-x gap-4 overflow-x-auto scroll-smooth px-1 py-2 lg:grid lg:grid-cols-7 lg:overflow-visible"
              >
                {CATEGORIES.map((c) => (
                  <a
                    key={c.en}
                    href="#sweet-houses"
                    className="group flex w-[115px] shrink-0 snap-start flex-col items-center rounded-2xl bg-white p-2 shadow-card transition hover:-translate-y-0.5 lg:w-auto"
                  >
                    <div className="relative aspect-[5/3] w-full overflow-hidden rounded-xl">
                      <Image
                        src={c.image}
                        alt=""
                        fill
                        sizes="(min-width:1024px) 240px, 30vw"
                        className={`object-cover ${c.focus}`}
                      />
                    </div>
                    <span className="mt-1 text-center text-[13px] font-semibold text-ink group-hover:text-maroon">
                      {t(c.en, c.hi)}
                    </span>
                  </a>
                ))}
              </div>
              <RailArrow dir={1} onClick={() => scrollRail(1)} label={t("Scroll right", "दाएँ स्क्रॉल करें")} />
            </div>
          </section>

          {/* ── Popular Sweet Houses ────────────────────────────── */}
          <section id="sweet-houses" className="mt-8 scroll-mt-24 sm:mt-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl text-ink sm:text-[1.55rem]">
                {t("Popular Sweet Houses", "लोकप्रिय मिठाई घर")}
              </h2>
            </div>

            {!loaded ? (
              <div className="mt-5">
                <SkeletonList />
              </div>
            ) : vendors.length === 0 ? (
              <EmptyState
                className="mt-5"
                icon={<LineIcon name="gift" className="h-7 w-7 text-maroon" />}
                title={t("Baina Boxes coming soon", "बैना बॉक्स जल्द आ रहे हैं")}
                message={t(
                  "Sweet houses are joining Bhojpatra — check back soon.",
                  "मिठाई घर भोजपत्र से जुड़ रहे हैं — जल्द ही देखें।",
                )}
              />
            ) : (
              <div className="no-scrollbar -mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 py-2 sm:mx-0 sm:mt-2 sm:grid sm:grid-cols-1 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-2">
                {shown.map((vendor) => (
                  <div key={vendor.id} className="w-[92%] shrink-0 snap-start sm:w-auto">
                    <SweetHouseCard vendor={vendor} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* ── Bulk & custom gifting ───────────────────────────── */}
          <section className="mt-10 overflow-hidden rounded-2xl bg-cream/40 sm:mt-8">
            <div className="flex flex-row items-stretch">
              <div className="relative w-32 shrink-0 sm:w-56">
                <Image
                  src="/landing/gif_hero.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 640px) 288px, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:gap-5 sm:px-8 sm:py-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-xl">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-maroon">
                    {t("Bulk & Custom Gifting", "बल्क और कस्टम उपहार")}
                  </p>
                  <h2 className="font-display mt-1 text-2xl text-maroon sm:text-[1.7rem]">
                    {t("Planning a Big Event?", "बड़ा इवेंट प्लान कर रहे हैं?")}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink">
                    {t(
                      "Get customized Baina, sweet boxes and gift hampers for weddings, corporate events and special occasions.",
                      "शादी, कॉर्पोरेट इवेंट और खास मौकों के लिए कस्टम बैना, मिठाई बॉक्स और गिफ्ट हैम्पर पाएं।",
                    )}
                  </p>
                </div>
                <Button href="/contact?topic=baina" size="lg" className="shrink-0 max-sm:px-4 max-sm:text-sm">
                  {t("Request a Custom Quote →", "कस्टम कोटेशन माँगें →")}
                </Button>
              </div>
            </div>
          </section>
        </div>

        <div className="hidden h-12 sm:block" />
        <CompareTray />
      </div>
    </PublicShell>
  );
}

function SweetHouseCard({ vendor }: { vendor: VendorListing }) {
  const { t } = useLang();
  const href = `/vendors/${vendor.id}/baina`;
  const rating = vendor.googleRating || vendor.rating;
  const reviews = vendor.googleRating ? vendor.googleReviews ?? 0 : vendor.reviews;

  return (
    <Link
      href={href}
      className="group relative flex h-full flex-row items-stretch gap-[18px] rounded-2xl border-[1.5px] border-cream bg-white p-[18px] shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-maroon"
    >
      <div className="relative w-[174px] shrink-0 overflow-hidden rounded-xl bg-cream/40 sm:w-[200px]">
        {vendor.image && (
          <Image
            src={vendor.image}
            alt={vendor.name}
            fill
            sizes="200px"
            className="object-contain p-1 transition-transform duration-500 group-hover:scale-105"
            unoptimized={photoNeedsUnoptimized(vendor.image)}
          />
        )}
        {vendor.verified && (
          <span className="absolute left-1.5 top-1.5 z-10 inline-flex items-center gap-1 rounded-md bg-maroon px-2.5 py-1 text-[14px] font-bold text-white">
            <span aria-hidden="true">✓</span> {t("VERIFIED", "वेरिफाइड")}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[22px] font-bold text-ink group-hover:text-maroon">
            {vendor.name}
          </h3>
          <WishlistButton
            kind="vendor"
            id={vendor.id}
            name={vendor.name}
            href={href}
            image={vendor.image}
            subtitle={vendor.city}
            tone="light"
            size="sm"
            className="shrink-0"
          />
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-[17px] text-ink">
          <LineIcon name="pin" className="h-[1em] w-[1em] shrink-0 text-maroon" />
          {vendor.city}
        </p>
        <div className="mt-2.5 text-[18px] text-ink">
          {rating > 0 ? (
            <>
              <span className={`inline-flex items-center gap-1 rounded-[5px] px-1.5 py-0.5 font-bold ${ratingBadgeClass(rating)}`}>
                {rating.toFixed(1)} <span aria-hidden="true">★</span>
              </span>
              {reviews > 0 && <> ({reviews} {t("reviews", "रिव्यू")})</>}
            </>
          ) : (
            <span>{t("New on Bhojpatra", "भोजपत्र पर नया")}</span>
          )}
        </div>
        </div>

        <span className="mt-auto self-start inline-flex items-center justify-center text-center rounded-full border border-maroon px-[18px] sm:whitespace-nowrap py-[7px] text-[17px] font-semibold text-maroon transition-colors group-hover:bg-maroon group-hover:text-white sm:text-[18px]">
          {t("View Baina Boxes →", "बैना बॉक्स देखें →")}
        </span>
      </div>
    </Link>
  );
}

function RailArrow({ dir, onClick, label }: { dir: 1 | -1; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-card transition hover:text-maroon sm:flex lg:hidden ${
        dir === -1 ? "-left-4" : "-right-4"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
        <path d={dir === -1 ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

function TrustItem({
  icon,
  label,
  compact = false,
}: {
  icon: React.ReactNode;
  label: string;
  compact?: boolean;
}) {
  return (
    <li
      className={
        compact
          ? "flex items-center justify-center gap-1.5 px-1.5 text-[11px] font-semibold leading-tight text-ink [&_svg]:h-6 [&_svg]:w-6"
          : "flex max-w-[10rem] items-center gap-2.5 text-sm font-semibold leading-tight text-ink"
      }
    >
      <span className="text-maroon">{icon}</span>
      {label}
    </li>
  );
}

const iconProps = {
  viewBox: "0 0 24 24",
  className: "h-7 w-7 shrink-0",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function CheckBadgeIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.5 2.5L16 9.5" />
    </svg>
  );
}

function GiftIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v8h14v-8M12 8v12M12 8S10.5 4 8.5 4.5 7.5 8 12 8zM12 8s1.5-4 3.5-3.5S16.5 8 12 8z" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7" />
      <circle cx="7" cy="17.5" r="1.8" />
      <circle cx="17.5" cy="17.5" r="1.8" />
    </svg>
  );
}

/* ─────────────────────────── Phone layout ───────────────────────────
   Built from docs/Baina & Gifts · Mobile — FINAL (BainaMobile.dc.html).
   The mockup's own top bar and bottom nav are left out — the site header
   (search / cart / location) and MobileTabBar already provide them. Its
   off-brand greys / greens / deep reds are mapped to the four brand colours. */

const PHONE_CATEGORIES: { en: string; hi: string; image: string | null }[] = [
  { en: "All", hi: "सभी", image: null },
  { en: "Baina Boxes", hi: "बैना बॉक्स", image: "/baina/cat-baina-boxes.jpg" },
  { en: "Sweet Boxes", hi: "मिठाई बॉक्स", image: "/baina/cat-sweet-boxes.jpg" },
  { en: "Hampers", hi: "हैम्पर", image: "/baina/cat-hampers.jpg" },
  { en: "Dry Fruits", hi: "ड्राई फ्रूट्स", image: "/baina/cat-dry-fruits.jpg" },
  { en: "Festive", hi: "त्योहार", image: "/baina/cat-festive.jpg" },
  { en: "Wedding", hi: "शादी", image: "/baina/cat-wedding.jpg" },
  { en: "Corporate", hi: "कॉर्पोरेट", image: "/baina/cat-corporate.jpg" },
];

function BainaPhone({ vendors, loaded }: { vendors: VendorListing[]; loaded: boolean }) {
  const { t } = useLang();
  const [cat, setCat] = useState("All");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const list = q
    ? vendors.filter((v) => `${v.name} ${v.city}`.toLowerCase().includes(q))
    : vendors;
  const catLabel = PHONE_CATEGORIES.find((c) => c.en === cat);


  return (
    <div className="bg-cream/15 pb-6 pt-5 sm:hidden">
      {/* Title + search */}
      <div className="bg-white px-4 pb-2.5 pt-3.5">
        <h1 className="font-display text-[24px] leading-[1.1] text-maroon">
          {t("Baina & Gifts", "बैना और उपहार")}
        </h1>
        <label className="mt-2.5 flex h-[35px] items-center gap-2 rounded-[10px] border border-cream px-3">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="stroke-maroon" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("Search baina and gifts", "बैना और उपहार खोजें")}
            placeholder={t("Search sweet houses, baina boxes…", "मिठाई घर, बैना बॉक्स खोजें…")}
            className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink/50"
          />
        </label>
      </div>

      {/* Banner */}
      <div className="px-4 pt-3">
        <div className="relative h-[135px] overflow-hidden rounded-[14px] bg-cream/30">
          {/* Masked (not overlaid) so the photo fades into whatever wash
              sits behind it — no seam where the image starts. */}
          <div className="absolute inset-y-0 right-0 w-[62%] [mask-image:linear-gradient(90deg,transparent_0%,#000_45%)]">
            <Image src="/baina/signature-box.jpg" alt={t("Bhojpatra premium multi-brand box", "भोजपत्र प्रीमियम मल्टी-ब्रांड बॉक्स")} fill priority sizes="62vw" className="object-cover" />
          </div>
          <div className="relative max-w-[171px] p-3 pt-[18px]">
            <p className="font-display text-[18px] leading-[1.15] text-maroon">
              {t("Signature baina boxes", "सिग्नेचर बैना बॉक्स")}
            </p>
            <a href="#sweet-houses-m" className="mt-2 inline-block rounded-[7px] bg-maroon px-[10px] py-[6px] text-[11px] font-bold text-white">
              {t("Shop now", "अभी खरीदें")}
            </a>
          </div>
        </div>
      </div>

      {/* Category rail */}
      <div role="tablist" aria-label={t("Category", "श्रेणी")} className="no-scrollbar mt-4 flex gap-[11px] overflow-x-auto px-4 pb-1 pt-[5px]">
        {PHONE_CATEGORIES.map((c) => {
          const on = cat === c.en;
          return (
            <button
              key={c.en}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setCat(c.en)}
              className="flex w-[52px] shrink-0 flex-col items-center gap-[5px]"
            >
              <span
                className={`relative flex h-[46px] w-[46px] items-center justify-center overflow-hidden rounded-[12px] bg-white ring-offset-2 ${
                  on ? "ring-2 ring-maroon" : ""
                }`}
              >
                {c.image ? (
                  <Image src={c.image} alt="" fill sizes="46px" className="object-cover" />
                ) : (
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" className="stroke-maroon" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  </svg>
                )}
              </span>
              <span className={`text-center text-[10px] leading-[1.2] ${on ? "font-extrabold text-maroon" : "font-semibold text-ink"}`}>
                {t(c.en, c.hi)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sweet houses */}
      <section id="sweet-houses-m" className="scroll-mt-24 px-4 pt-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-[21px] text-maroon">{t("Popular sweet houses", "लोकप्रिय मिठाई घर")}</h2>
          <span className="text-xs text-ink">{catLabel ? t(catLabel.en, catLabel.hi) : ""}</span>
        </div>

        {!loaded ? (
          <div className="mt-3"><SkeletonList /></div>
        ) : list.length === 0 ? (
          <EmptyState
            className="mt-3"
            icon={<LineIcon name="gift" className="h-7 w-7 text-maroon" />}
            title={vendors.length === 0 ? t("Baina Boxes coming soon", "बैना बॉक्स जल्द आ रहे हैं") : t("No sweet houses match", "कोई मिठाई घर नहीं मिला")}
            message={vendors.length === 0
              ? t("Sweet houses are joining Bhojpatra — check back soon.", "मिठाई घर भोजपत्र से जुड़ रहे हैं — जल्द ही देखें।")
              : t("Try a different search.", "दूसरी खोज करें।")}
          />
        ) : (
          <div className="mt-2.5 flex flex-col gap-2.5">
            {list.map((v) => <PhoneSweetHouseCard key={v.id} vendor={v} />)}
          </div>
        )}

        <Link
          href="/vendor/register"
          className="mt-2.5 flex items-center gap-2.5 rounded-[14px] border-[1.5px] border-dashed border-cream bg-cream/10 px-3.5 py-3 text-ink"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="shrink-0 stroke-maroon" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 9l2-5h14l2 5M4 9v11h16V9M9 20v-6h6v6" />
            <path d="M3 9h18" />
          </svg>
          <span className="flex-1 text-[12.5px] text-ink">
            <b className="block text-[13.5px] text-ink">{t("Own a sweet house?", "आपका मिठाई घर है?")}</b>
            {t("List your boxes and get event orders.", "अपने बॉक्स लिस्ट करें और इवेंट ऑर्डर पाएं।")}
          </span>
          <span className="text-[13px] font-extrabold text-maroon">{t("Join", "जुड़ें")}</span>
        </Link>
      </section>

      {/* Bulk & custom gifting */}
      <Link href="/contact?topic=baina" className="mx-4 mt-[18px] block overflow-hidden rounded-2xl border border-cream bg-white">
        <div className="relative h-[120px] w-full">
          <Image src="/baina/bulk-gifting.jpg" alt={t("Red and gold gift boxes", "लाल और सुनहरे गिफ्ट बॉक्स")} fill sizes="100vw" className="object-cover" />
        </div>
        <div className="px-3.5 pb-3.5 pt-3">
          <span className="text-[10.5px] font-extrabold tracking-[1.6px] text-maroon">
            {t("BULK & CUSTOM GIFTING", "बल्क और कस्टम उपहार")}
          </span>
          <p className="font-display mt-0.5 text-[20px] text-maroon">{t("Planning a big event?", "बड़ा इवेंट प्लान कर रहे हैं?")}</p>
          <p className="mt-1 text-[12.5px] leading-[1.45] text-ink">
            {t(
              "Custom baina, sweet boxes & hampers for weddings and corporate events.",
              "शादी और कॉर्पोरेट इवेंट के लिए कस्टम बैना, मिठाई बॉक्स और हैम्पर।",
            )}
          </p>
        </div>
      </Link>
    </div>
  );
}

function PhoneSweetHouseCard({ vendor }: { vendor: VendorListing }) {
  const { t } = useLang();
  const href = `/vendors/${vendor.id}/baina`;
  const rating = vendor.googleRating || vendor.rating;
  const reviews = vendor.googleRating ? vendor.googleReviews ?? 0 : vendor.reviews;

  return (
    <div className="flex gap-[10px] rounded-[13px] border border-cream bg-white p-[10px]">
      <Link href={href} className="relative flex h-[68px] w-[83px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cream/30">
        {vendor.image && (
          <Image
            src={vendor.image}
            alt={vendor.name}
            fill
            sizes="83px"
            className="object-contain p-1.5"
            unoptimized={photoNeedsUnoptimized(vendor.image)}
          />
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-1.5">
          <Link href={href} className="text-[12px] font-bold leading-[1.25] text-ink">
            {vendor.name}
          </Link>
          <WishlistButton
            kind="vendor"
            id={vendor.id}
            name={vendor.name}
            href={href}
            image={vendor.image}
            subtitle={vendor.city}
            tone="light"
            size="sm"
            className="-mr-1 -mt-1 shrink-0"
          />
        </div>
        <div className="mt-[3px] flex items-center gap-[5px] text-[10px] text-ink">
          {rating > 0 ? (
            <>
              <span className={`rounded-[5px] px-1.5 py-0.5 font-bold ${ratingBadgeClass(rating)}`}>{rating.toFixed(1)} ★</span>
              {reviews > 0 && <>{reviews} {t("reviews", "रिव्यू")} · </>}
              {vendor.city}
            </>
          ) : (
            <>{t("New on Bhojpatra", "भोजपत्र पर नया")} · {vendor.city}</>
          )}
        </div>
        {vendor.verified && (
          <div className="mt-[5px] flex items-center gap-1 text-[9.5px] font-bold text-maroon">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6L9 17l-5-5" />
            </svg>
            {t("Verified · Bulk orders", "वेरिफाइड · बल्क ऑर्डर")}
          </div>
        )}
        <Link href={href} className="mt-[7px] inline-flex items-center gap-1 text-[11px] font-extrabold text-maroon">
          {t("View baina boxes →", "बैना बॉक्स देखें →")}
        </Link>
      </div>
    </div>
  );
}
