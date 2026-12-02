"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import PublicShell from "@/components/app/PublicShell";
import CompareTray from "@/components/vendors/CompareTray";
import { useLang } from "@/lib/i18n";
import { Button, EmptyState, SkeletonList, WishlistButton } from "@/components/ui";
import { useHomeContent, isUnoptimized } from "@/lib/homeContent";
import { listingCateringCategories, type VendorListing } from "@/lib/data";
import { photoNeedsUnoptimized } from "@/lib/photoLinks";
import { useAllVendorsStatus, type VendorsPayload } from "@/lib/useAllVendors";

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
  // Hero banner = the admin's Bhojpatra poster (Admin → Content Control →
  // Home Page → Baina Box by Bhojpatra).
  const { bainaBoxSpecial } = useHomeContent();
  const heroImage = bainaBoxSpecial.image || "/hero-slides/baina-box.jpg";

  const scrollRail = (dir: 1 | -1) =>
    rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    // `hero`: the banner runs under the floating header (no shell spacer).
    <PublicShell hero>
      <div className="app-bottom-safe">
        {/* ── Hero (tablet/desktop) ─────────────────────────────
            The client's finished banner artwork, shown as-is (text is baked
            into the image; the h1 keeps it for screen readers and SEO). */}
        <section className="relative hidden sm:block">
          <h1 className="sr-only">
            {t(
              "Baina Boxes, Sweet Boxes & Gifting for Every Occasion",
              "हर अवसर के लिए बैना बॉक्स, मिठाई बॉक्स और उपहार",
            )}
          </h1>
          <div className="relative aspect-[1199/291] w-full">
            <Image
              src="/baina-banner.webp"
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
          </div>
        </section>

        {/* ── Hero (phones) — the banner art is unreadable this small, so
            phones keep the coded version with the admin's poster. */}
        <section className="relative isolate overflow-hidden bg-white sm:hidden">
          {/* Bhojpatra-branded box — the admin's "Baina Box by Bhojpatra"
              poster (Content Control → Home Page), on the right half. */}
          <div className="absolute inset-y-0 right-0 -z-10 w-[72%] sm:w-[58%]">
            <Image
              src={heroImage}
              alt=""
              fill
              priority
              sizes="(min-width: 640px) 58vw, 100vw"
              className="object-cover object-[62%_50%] max-sm:origin-[62%_42%] max-sm:scale-[1.7] sm:object-[50%_26%]"
              unoptimized={isUnoptimized(heroImage)}
            />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,#fff_30%,rgba(255,255,255,0.75)_60%,rgba(255,255,255,0.15)_100%)] sm:bg-[linear-gradient(to_right,#fff_42%,rgba(255,255,255,0.7)_50%,rgba(255,255,255,0)_66%)]"
          />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-cream/20" />
          <div className="mx-auto max-w-7xl px-4 pb-10 pt-12 sm:px-6 sm:pb-7 sm:pt-9 lg:px-8 lg:pb-7 lg:pt-9">
            <div className="max-w-[17rem] sm:max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-maroon sm:text-sm">
                {t("Baina & Gifts Marketplace", "बैना और उपहार मार्केटप्लेस")}
              </p>
              <h1 className="font-display mt-2 text-3xl leading-tight text-maroon sm:max-w-[33rem] sm:text-4xl lg:text-[2.3rem]">
                {t(
                  "Baina Boxes, Sweet Boxes & Gifting for Every Occasion",
                  "हर अवसर के लिए बैना बॉक्स, मिठाई बॉक्स और उपहार",
                )}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink lg:text-[15px]">
                {t(
                  "Explore premium Baina, mithai gifts, hampers and bhaji packaging from Lucknow's most iconic brands.",
                  "लखनऊ के सबसे प्रसिद्ध ब्रांड्स से प्रीमियम बैना, मिठाई उपहार, हैम्पर्स और भाजी पैकेजिंग देखें।",
                )}
              </p>
              <Button href="#sweet-houses" className="mt-5 sm:hidden">
                {t("Shop Now →", "अभी खरीदें →")}
              </Button>
              <ul className="mt-4 hidden flex-wrap gap-x-7 gap-y-4 sm:flex">
                <TrustItem icon={<CheckBadgeIcon />} label={t("Trusted Sweet Houses", "भरोसेमंद मिठाई घर")} />
                <TrustItem icon={<GiftIcon />} label={t("Custom Packaging", "कस्टम पैकेजिंग")} />
                <TrustItem icon={<TruckIcon />} label={t("Bulk & Event Orders", "बल्क और इवेंट ऑर्डर")} />
              </ul>
            </div>
          </div>
        </section>

        {/* Phone: boxed trust strip overlapping the hero */}
        <ul className="relative z-10 mx-4 -mt-5 grid grid-cols-3 divide-x divide-cream-3 rounded-2xl bg-white px-1 py-3 shadow-card sm:hidden">
          <TrustItem compact icon={<CheckBadgeIcon />} label={t("Trusted Sweet Houses", "भरोसेमंद मिठाई घर")} />
          <TrustItem compact icon={<GiftIcon />} label={t("Custom Packaging", "कस्टम पैकेजिंग")} />
          <TrustItem compact icon={<TruckIcon />} label={t("Bulk & Event Orders", "बल्क और इवेंट ऑर्डर")} />
        </ul>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* ── Shop by Category ────────────────────────────────── */}
          <section className="mt-8 sm:mt-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="font-display text-2xl text-ink sm:text-[1.55rem]">
                {t("Shop by Category", "श्रेणी से खरीदें")}
              </h2>
              <a href="#sweet-houses" className="text-sm font-semibold text-maroon sm:hidden">
                {t("View All →", "सभी देखें →")}
              </a>
              <p className="hidden text-sm text-ink sm:block">
                {t(
                  "Pick the perfect sweet, baina or gift for your celebration.",
                  "अपने उत्सव के लिए सही मिठाई, बैना या उपहार चुनें।",
                )}
              </p>
            </div>

            {/* Phone: 4-column grid, last tile = all categories */}
            <div className="mt-4 grid grid-cols-4 gap-2.5 sm:hidden">
              {CATEGORIES.map((c) => (
                <a
                  key={c.en}
                  href="#sweet-houses"
                  className="flex flex-col items-center rounded-xl bg-white p-1.5 pb-2 shadow-card"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-lg">
                    <Image src={c.image} alt="" fill sizes="30vw" className={`object-cover ${c.focus}`} />
                  </div>
                  <span className="mt-1.5 text-center text-[11px] font-semibold leading-tight text-ink">
                    {t(c.en, c.hi)}
                  </span>
                </a>
              ))}
              <a
                href="#sweet-houses"
                className="flex flex-col items-center justify-center rounded-xl bg-white p-1.5 pb-2 shadow-card"
              >
                <span aria-hidden="true" className="grid grid-cols-3 gap-1">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <span key={i} className="h-2 w-2 rounded-sm bg-maroon" />
                  ))}
                </span>
                <span className="mt-2 text-center text-[11px] font-semibold leading-tight text-ink">
                  {t("All Categories", "सभी श्रेणियाँ")}
                </span>
              </a>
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
                    className="group flex w-36 shrink-0 snap-start flex-col items-center rounded-2xl bg-white p-2 shadow-card transition hover:-translate-y-0.5 lg:w-auto"
                  >
                    <div className="relative aspect-[5/2] w-full overflow-hidden rounded-xl">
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
                icon="🎁"
                title={t("Baina Boxes coming soon", "बैना बॉक्स जल्द आ रहे हैं")}
                message={t(
                  "Sweet houses are joining Bhojpatra — check back soon.",
                  "मिठाई घर भोजपत्र से जुड़ रहे हैं — जल्द ही देखें।",
                )}
              />
            ) : (
              <div className="no-scrollbar -mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 py-2 sm:mx-0 sm:mt-2 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-5">
                {shown.map((vendor) => (
                  <div key={vendor.id} className="w-[42%] shrink-0 snap-start sm:w-auto">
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
                <Button href="/contact" size="lg" className="shrink-0 max-sm:px-4 max-sm:text-sm">
                  {t("Request a Custom Quote →", "कस्टम कोटेशन माँगें →")}
                </Button>
              </div>
            </div>
          </section>
        </div>

        <div className="h-12" />
        <CompareTray />
      </div>
    </PublicShell>
  );
}

function SweetHouseCard({ vendor }: { vendor: VendorListing }) {
  const { t } = useLang();
  const href = `/vendors/${vendor.id}#baina-order`;
  const rating = vendor.googleRating || vendor.rating;
  const reviews = vendor.googleRating ? vendor.googleReviews ?? 0 : vendor.reviews;

  return (
    <Link
      href={href}
      className="group relative flex flex-col rounded-2xl border-[1.5px] border-cream bg-white p-3 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-maroon"
    >
      {vendor.verified && (
        <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-md bg-maroon px-2 py-0.5 text-[10px] font-bold text-white">
          <span aria-hidden="true">✓</span> {t("VERIFIED", "वेरिफाइड")}
        </span>
      )}
      <WishlistButton
        kind="vendor"
        id={vendor.id}
        name={vendor.name}
        href={href}
        image={vendor.image}
        subtitle={vendor.city}
        tone="light"
        size="sm"
        className="absolute right-3 top-3"
      />

      <div className="relative mt-6 aspect-[5/2] w-full overflow-hidden rounded-xl bg-cream/40">
        {vendor.image && (
          <Image
            src={vendor.image}
            alt={vendor.name}
            fill
            sizes="(min-width: 1024px) 220px, (min-width: 640px) 33vw, 50vw"
            className="object-contain p-1 transition-transform duration-500 group-hover:scale-105"
            unoptimized={photoNeedsUnoptimized(vendor.image)}
          />
        )}
      </div>

      <h3 className="mt-2 line-clamp-1 text-sm font-bold text-ink group-hover:text-maroon">
        {vendor.name}
      </h3>
      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink">
        <span aria-hidden="true" className="text-maroon">📍</span>
        {vendor.city}
      </p>
      <div className="mt-2 border-t border-cream-3 pt-2 text-xs text-ink">
        {rating > 0 ? (
          <>
            <span aria-hidden="true" className="text-maroon">★</span>{" "}
            <span className="font-bold text-maroon">{rating.toFixed(1)}</span>
            {reviews > 0 && <> ({reviews} {t("reviews", "रिव्यू")})</>}
          </>
        ) : (
          <span>{t("New on Bhojpatra", "भोजपत्र पर नया")}</span>
        )}
      </div>

      <span className="mt-2 inline-flex items-center justify-center whitespace-nowrap rounded-full border border-maroon px-2 py-1 text-[11px] font-semibold sm:px-3 sm:text-xs text-maroon transition-colors group-hover:bg-maroon group-hover:text-white">
        {t("View Baina Boxes →", "बैना बॉक्स देखें →")}
      </span>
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
