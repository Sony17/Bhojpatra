"use client";

import { LineIcon as GlyphIcon } from "@/components/glyphs";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import { photoNeedsUnoptimized } from "@/lib/photoLinks";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import {
  vendorListings,
  listingCateringCategories,
  type VendorListing,
} from "@/lib/data";
import {
  slugifyName,
  fetchMyBookings,
  onStoredBookingsChange,
  type StoredBooking,
} from "@/lib/bookings";
import { useVendorRatings, storefrontStat } from "@/lib/vendorRatings";
import {
  ctaLabel,
  leadTimeLabel,
  storefrontCta,
  type BookableStall,
} from "@/lib/vendorStorefront";
import { useVendorReviews } from "@/components/vendors/useVendorReviews";
import { useCompare } from "@/lib/compare";
import { openCompareTable } from "@/lib/compareTray";
import CompareTray from "@/components/vendors/CompareTray";
import StickyBookingBar from "@/components/StickyBookingBar";
import VendorReviewPanel from "@/components/vendors/VendorReviewPanel";
import ReviewCard from "@/components/vendors/ReviewCard";
import VendorActionRow from "@/components/vendors/VendorActionRow";
import { Stars, StarIcon, ratingBadgeClass } from "@/components/reviews/reviewDisplay";
import { AppBar, BackLink, WishlistButton } from "@/components/ui";
import WhatsAppShareButton, { SITE_ORIGIN } from "@/components/WhatsAppShareButton";

/** A small cream disc with a red check — the trust marker in the summary. */
function CheckBadge() {
  return (
    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cream-2">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3 w-3 text-maroon"
        aria-hidden="true"
      >
        <path d="M5 13l4 4L19 7" />
      </svg>
    </span>
  );
}

/** Brand-aligned tier badge styling (mirrors the catalogue card). */
function tierBadgeClass(tier: VendorListing["tiers"][number]): string {
  switch (tier) {
    case "Platinum":
      return "bg-maroon text-cream";
    case "Gold":
      return "bg-cream-3 text-ink";
    default:
      return "bg-cream-2 text-ink";
  }
}

/**
 * Signature dishes for the "Famous For" strip, keyed by cuisine — the first of
 * the vendor's cuisines with an entry wins. Placeholder content for the curated
 * seed listings; real onboarded vendors will declare their own.
 */
const FAMOUS_FOR: Record<
  string,
  { name: string; nameHi: string; icon: string }[]
> = {
  Chaat: [
    { name: "Gol Gappe", nameHi: "गोल गप्पे", icon: "dosa" },
    { name: "Aloo Tikki Chaat", nameHi: "आलू टिक्की चाट", icon: "bowl" },
    { name: "Dahi Bhalla", nameHi: "दही भल्ला", icon: "bowl" },
    { name: "Papdi Chaat", nameHi: "पापड़ी चाट", icon: "dosa" },
  ],
  Mughlai: [
    { name: "Galouti Kebab", nameHi: "गलौटी कबाब", icon: "flame" },
    { name: "Dum Biryani", nameHi: "दम बिरयानी", icon: "bowl" },
    { name: "Mutton Korma", nameHi: "मटन कोरमा", icon: "bowl" },
    { name: "Sheermal", nameHi: "शीरमाल", icon: "dosa" },
  ],
  "North Indian": [
    { name: "Dal Makhani", nameHi: "दाल मखनी", icon: "bowl" },
    { name: "Paneer Lababdar", nameHi: "पनीर लबाबदार", icon: "bowl" },
    { name: "Tandoori Platter", nameHi: "तंदूरी प्लैटर", icon: "flame" },
    { name: "Gulab Jamun", nameHi: "गुलाब जामुन", icon: "mithai" },
  ],
  Punjabi: [
    { name: "Chole Bhature", nameHi: "छोले भटूरे", icon: "dosa" },
    { name: "Butter Chicken", nameHi: "बटर चिकन", icon: "flame" },
    { name: "Amritsari Kulcha", nameHi: "अमृतसरी कुलचा", icon: "dosa" },
    { name: "Lassi", nameHi: "लस्सी", icon: "glass" },
  ],
  "South Indian": [
    { name: "Masala Dosa", nameHi: "मसाला डोसा", icon: "dosa" },
    { name: "Idli Sambar", nameHi: "इडली सांभर", icon: "bowl" },
    { name: "Chettinad Curry", nameHi: "चेट्टीनाड करी", icon: "bowl" },
    { name: "Filter Coffee", nameHi: "फ़िल्टर कॉफ़ी", icon: "cup" },
  ],
  Bengali: [
    { name: "Kosha Mangsho", nameHi: "कोशा मांग्शो", icon: "bowl" },
    { name: "Fish Curry", nameHi: "मछली करी", icon: "bowl" },
    { name: "Rosogolla", nameHi: "रसगुल्ला", icon: "mithai" },
    { name: "Mishti Doi", nameHi: "मिष्टी दोई", icon: "bowl" },
  ],
  Chinese: [
    { name: "Hakka Noodles", nameHi: "हक्का नूडल्स", icon: "noodles" },
    { name: "Veg Manchurian", nameHi: "वेज मंचूरियन", icon: "noodles" },
    { name: "Spring Rolls", nameHi: "स्प्रिंग रोल", icon: "dosa" },
    { name: "Chilli Paneer", nameHi: "चिली पनीर", icon: "flame" },
  ],
  Continental: [
    { name: "Wood-fired Pizza", nameHi: "वुड-फ़ायर्ड पिज़्ज़ा", icon: "flame" },
    { name: "Pasta Station", nameHi: "पास्ता स्टेशन", icon: "noodles" },
    { name: "Grilled Sizzlers", nameHi: "ग्रिल्ड सिज़लर", icon: "bowl" },
    { name: "Salad Bar", nameHi: "सलाद बार", icon: "leaf" },
  ],
  "Baina Boxes": [
    { name: "Motichoor Ladoo", nameHi: "मोतीचूर लड्डू", icon: "mithai" },
    { name: "Kaju Katli", nameHi: "काजू कतली", icon: "mithai" },
    { name: "Dry Fruit Box", nameHi: "ड्राई फ्रूट बॉक्स", icon: "nuts" },
    { name: "Gujiya", nameHi: "गुझिया", icon: "dosa" },
  ],
  Beverages: [
    { name: "Masala Shikanji", nameHi: "मसाला शिकंजी", icon: "glass" },
    { name: "Thandai", nameHi: "ठंडाई", icon: "glass" },
    { name: "Mocktail Counter", nameHi: "मॉकटेल काउंटर", icon: "glass" },
    { name: "Fresh Juices", nameHi: "ताज़ा जूस", icon: "glass" },
  ],
  Decor: [
    { name: "Mandap Styling", nameHi: "मंडप सज्जा", icon: "lotus" },
    { name: "Floral Themes", nameHi: "पुष्प थीम", icon: "lotus" },
    { name: "Stage Backdrops", nameHi: "स्टेज बैकड्रॉप", icon: "sparkle" },
    { name: "Festive Lighting", nameHi: "उत्सव रोशनी", icon: "diya" },
  ],
};

/** Shared shell for the maroon line icons used across the detail sections. */
function LineIcon({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function MapPinIcon({ className }: { className?: string }) {
  return (
    <LineIcon className={className}>
      <path d="M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </LineIcon>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <LineIcon className={className}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </LineIcon>
  );
}

function ShareIcon({ className }: { className?: string }) {
  return (
    <LineIcon className={className}>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
    </LineIcon>
  );
}

function CompareIcon({ className }: { className?: string }) {
  return (
    <LineIcon className={className}>
      <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="M7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
    </LineIcon>
  );
}

function RosetteIcon({ className }: { className?: string }) {
  return (
    <LineIcon className={className}>
      <circle cx="12" cy="8" r="6" />
      <path d="m15.48 12.89 1.51 8.52a.5.5 0 0 1-.81.47l-3.58-2.68a1 1 0 0 0-1.2 0l-3.59 2.68a.5.5 0 0 1-.81-.47l1.52-8.52" />
    </LineIcon>
  );
}

function LeafIcon({ className }: { className?: string }) {
  return (
    <LineIcon className={className}>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </LineIcon>
  );
}

function PeopleIcon({ className }: { className?: string }) {
  return (
    <LineIcon className={className}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </LineIcon>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <LineIcon className={className}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </LineIcon>
  );
}

export default function VendorDetail({
  id,
  stall = null,
}: {
  id: string;
  /** The booking-roster stall this curated sample is bridged to (by brand
   *  name, as the stall wizard bridges it), or null when it has none. */
  stall?: BookableStall | null;
}) {
  const { t } = useLang();
  const vendor = useMemo(
    () => vendorListings.find((v) => v.id === id) ?? null,
    [id],
  );

  if (!vendor) {
    return (
      <section className="mx-auto max-w-5xl px-5 py-16 text-center">
        <h1 className="font-display text-2xl text-ink">
          {t("Caterer not found", "कैटरर नहीं मिला")}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {t(
            "This caterer may have been removed. Browse all caterers instead.",
            "यह कैटरर हटाया जा चुका हो सकता है। सभी कैटरर देखें।",
          )}
        </p>
        <BackLink
          href="/vendors"
          label={t("Back to Caterers", "कैटरर पर वापस")}
          className="mt-6"
        />
      </section>
    );
  }

  return <VendorProfile vendor={vendor} stall={stall} t={t} />;
}

function VendorProfile({
  vendor,
  stall,
  t,
}: {
  vendor: VendorListing;
  stall: BookableStall | null;
  t: (en: string, hi: string) => string;
}) {
  const ratings = useVendorRatings();
  // Sample listing: the seed bridge (catalogue id → bridged stall id → name).
  const stats = storefrontStat(ratings, {
    ...vendor,
    stall: stall ? { stallId: stall.stallId } : null,
  });

  const { has, toggle, isFull, count: compareCount } = useCompare();
  const inCompare = has(vendor.id);
  const compareDisabled = !inCompare && isFull;

  // "Share" quick action — native share sheet where available, else copy link.
  const [linkCopied, setLinkCopied] = useState(false);
  const profileUrl = `${SITE_ORIGIN}/vendors/${vendor.id}`;
  const handleShare = () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      navigator.share({ title: vendor.name, url: profileUrl }).catch(() => {});
      return;
    }
    void navigator.clipboard?.writeText(profileUrl).then(() => {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  // "Famous for" — the bookable stall's REAL dishes when there is one (what
  // the wizard will actually serve); otherwise a cuisine-generic strip that is
  // clearly labelled as an indicative sample.
  const stallDishes = useMemo(
    () =>
      stall
        ? stall.courses
            .flatMap((c) =>
              c.items.map((it) => ({ name: it.name, nameHi: it.name, icon: c.icon })),
            )
            .slice(0, 4)
        : [],
    [stall],
  );
  const famousFor = stallDishes.length
    ? stallDishes
    : vendor.cuisines.map((c) => FAMOUS_FOR[c]).find(Boolean);
  const famousIsSample = stallDishes.length === 0;

  // Real, customer-submitted reviews for this vendor — filtered server-side
  // (`?vendorId=`, plus the bridged stall id and the seed name bridge), so the
  // page never downloads every review on the platform. `loadReviews` re-pulls
  // after a fresh submit from the panel below.
  const { reviews, reload: loadReviews, stat: liveStat } = useVendorReviews({
    ids: [vendor.id, stall?.stallId ?? ""],
    name: vendor.name,
  });

  const session = useSession();

  // The signed-in customer's own orders — kept live so a review whose booking id
  // matches one of these can be told apart as "theirs" and made editable inline.
  const [myBookings, setMyBookings] = useState<StoredBooking[]>([]);
  useEffect(() => {
    let active = true;
    const load = () => {
      void fetchMyBookings().then((list) => {
        if (active) setMyBookings(list);
      });
    };
    load();
    const unsub = onStoredBookingsChange(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);
  const myBookingById = useMemo(
    () => new Map(myBookings.map((b) => [b.id, b] as const)),
    [myBookings],
  );

  const localize = (value: string): string => {
    switch (value) {
      case "Veg":
        return t("Veg", "वेज");
      case "Non-Veg":
        return t("Non-Veg", "नॉन-वेज");
      case "Veg & Non-Veg":
        return t("Veg & Non-Veg", "वेज और नॉन-वेज");
      case "Silver":
        return t("Silver", "सिल्वर");
      case "Gold":
        return t("Gold", "गोल्ड");
      case "Platinum":
        return t("Platinum", "प्लैटिनम");
      case "Breakfast":
        return t("Breakfast", "नाश्ता");
      case "Lunch":
        return t("Lunch", "दोपहर का भोजन");
      case "Dinner":
        return t("Dinner", "रात्रि भोज");
      case "Starters":
        return t("Starters", "स्टार्टर");
      case "Main Course":
        return t("Main Course", "मुख्य व्यंजन");
      case "Desserts":
        return t("Desserts", "मिठाई");
      case "Live Counters":
        return t("Live Counters", "लाइव काउंटर");
      default:
        return value;
    }
  };

  // "Book" starts a Single Stall with this listing pre-selected (the wizard
  // bridges it to its roster stall by brand name, exactly as `stall` was
  // resolved here) and its city carried along. Only when there IS a bookable
  // stall — a decor / service listing gets an enquiry instead of a Book button
  // that would dead-end on "brand unavailable".
  const cta = storefrontCta({
    id: vendor.id,
    city: vendor.city,
    categories: listingCateringCategories(vendor),
    stall,
  });
  const bookHref = cta.href;
  const bookText =
    cta.kind === "stall" ? t("Book this stall", "यह स्टॉल बुक करें") : ctaLabel(cta.kind, t);
  // The price beside the CTA is what the wizard charges for that stall.
  const ctaPrice =
    cta.kind === "stall" && stall && stall.fromPerPlate > 0 ? stall.fromPerPlate : null;
  const leadText = leadTimeLabel(stall?.leadHours, t);

  // Real ratings only — the live list just loaded, else the shared aggregate.
  // A sample listing's seed rating is a placeholder and is never shown.
  const verified = liveStat ?? stats;
  const shownRating = verified?.rating ?? 0;
  const shownCount = verified?.count ?? 0;

  // Star breakdown for the ratings summary, built from the written reviews we
  // actually loaded. The headline count equals this list's length whenever any
  // written review exists, so the breakdown and headline never disagree.
  const hasWritten = reviews.length > 0;
  const dist = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0]; // [5★, 4★, 3★, 2★, 1★]
    for (const r of reviews) {
      const s = Math.round(r.rating);
      if (s >= 1 && s <= 5) buckets[5 - s] += 1;
    }
    return buckets;
  }, [reviews]);

  return (
    <section
      className={
        "app-bottom-safe mx-auto max-w-6xl sm:px-5 sm:py-6 lg:py-10 " +
        (compareCount > 0 ? "pb-32 sm:pb-36" : "")
      }
    >
      <AppBar
        title={vendor.name}
        subtitle={`${vendor.city}, ${vendor.state}`}
        backHref="/vendors"
        className="mb-2 sm:rounded-b-hero"
      />

      <div className="mx-auto mt-2 max-w-4xl px-4 sm:px-0 lg:mt-4">
        {/* ── Hero ──────────────────────────────────────────────────── */}
        <div className="relative -mx-4 aspect-[16/9.5] w-[calc(100%+2rem)] overflow-hidden bg-cream sm:mx-0 sm:aspect-[16/9] sm:w-full sm:rounded-hero sm:border sm:border-maroon/6 sm:shadow-card">
          <Image
            src={vendor.image} unoptimized={photoNeedsUnoptimized(vendor.image)}
            alt={vendor.name}
            fill
            priority
            sizes="(min-width: 1024px) 896px, 100vw"
            className="object-cover"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent sm:hidden"
          />
          <span className="absolute left-3 top-3 flex flex-wrap gap-1.5 sm:left-4 sm:top-4">
            {vendor.tiers.map((tier) => (
              <span
                key={tier}
                className={
                  "rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-sm sm:px-3 sm:text-xs " +
                  tierBadgeClass(tier)
                }
              >
                {localize(tier)}
              </span>
            ))}
          </span>
          {/* Curated demo listing — never a Verified badge. */}
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-maroon shadow-sm backdrop-blur-sm sm:right-4 sm:top-4 sm:px-3 sm:text-xs">
            {t("Sample listing", "नमूना लिस्टिंग")}
          </span>
          {/* Rating pill — only real, published reviews. */}
          {verified && (
            <a
              href="#reviews"
              className="absolute bottom-3 left-3 flex overflow-hidden rounded-full shadow-sm sm:bottom-4 sm:left-4"
            >
              <span className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold ${ratingBadgeClass(Number(shownRating))}`}>
                <StarIcon className="h-3.5 w-3.5" />
                {shownRating}
              </span>
              <span className="flex items-center bg-white px-2.5 py-1.5 text-xs font-medium text-ink">
                ({shownCount.toLocaleString("en-IN")} {t("Reviews", "समीक्षाएँ")})
              </span>
            </a>
          )}
        </div>

        {/* ── Header Info + Right-Aligned Price Card ────────────────── */}
        <div className="mt-3.5 flex flex-row items-start justify-between gap-2.5 sm:mt-7 sm:gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2">
              <h1 className="min-w-0 flex-1 font-sans text-lg font-bold tracking-tight text-ink sm:text-3xl">
                {vendor.name}
              </h1>
              <WishlistButton
                kind="vendor"
                id={vendor.id}
                name={vendor.name}
                href={`/vendors/${vendor.id}`}
                image={vendor.image}
                subtitle={`${vendor.city}, ${vendor.state}`}
                tone="light"
              />
            </div>
            <p className="mt-1 flex items-center gap-1 text-xs text-ink-soft sm:mt-2 sm:gap-1.5 sm:text-base">
              <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-maroon sm:h-4 sm:w-4" />
              {vendor.city}, {vendor.state}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:mt-3.5 sm:gap-2">
              {vendor.cuisines.map((c) => (
                <span
                  key={c}
                  className="rounded-full bg-cream-2 px-2.5 py-0.5 text-xs font-medium text-ink sm:px-3.5 sm:py-1.5 sm:text-sm"
                >
                  {c}
                </span>
              ))}
              <span className="rounded-full border border-cream-3 bg-white px-2.5 py-0.5 text-xs font-medium text-ink sm:px-3.5 sm:py-1.5 sm:text-sm">
                {localize(vendor.diet)}
              </span>
            </div>

            {vendor.mealTypes.length > 0 && (
              <p className="mt-1.5 text-[11px] text-ink/60 sm:mt-3 sm:text-sm sm:text-ink-soft">
                <span className="font-semibold text-ink">{t("Serves", "परोसता है")}:</span>{" "}
                {vendor.mealTypes.map(localize).join(" · ")}
              </p>
            )}
          </div>

          {/* Right-aligned Price Card Box */}
          <div className="shrink-0 self-start">
            <div className="rounded-xl border border-cream-3 bg-white p-2.5 text-right shadow-xs min-w-[125px] sm:min-w-[210px] sm:rounded-2xl sm:p-4 sm:shadow-sm">
              {ctaPrice != null ? (
                <>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-ink-soft sm:text-[11px]">
                    {t("Single stall from", "सिंगल स्टॉल")}
                  </p>
                  <p className="mt-0.5 font-display text-xl font-bold leading-tight text-maroon sm:text-3xl">
                    ₹{ctaPrice.toLocaleString("en-IN")}{" "}
                    <span className="text-[10px] font-normal text-ink-soft sm:text-sm">
                      / {t("plate", "प्लेट")}
                    </span>
                  </p>
                  {(stall?.minGuests || leadText) && (
                    <div className="mt-1 flex flex-col items-end gap-0.5 text-[9px] font-medium text-ink sm:mt-2 sm:text-[11px]">
                      {stall?.minGuests ? (
                        <span>{t(`Min ${stall.minGuests} guests`, `न्यूनतम ${stall.minGuests} मेहमान`)}</span>
                      ) : null}
                      {leadText && <span>{leadText}</span>}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-ink-soft sm:text-[11px]">
                    {t("Pricing", "कीमत")}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold leading-tight text-ink sm:text-base">
                    {t("On enquiry", "पूछताछ पर")}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ── Famous For ───────────────────────────────────────────── */}
        {famousFor && (
          <div className="mt-3 rounded-xl border border-cream-3 bg-cream/40 p-3 sm:mt-6 sm:rounded-2xl sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-maroon sm:text-base">
                {famousIsSample
                  ? t("Indicative sample menu", "सांकेतिक नमूना मेन्यू")
                  : t("On the stall menu", "स्टॉल मेन्यू में")}
              </p>
              <Link
                href={`/vendors/${vendor.id}/menu`}
                className="text-xs font-semibold text-maroon hover:underline sm:text-sm"
              >
                {t("View Full Menu →", "पूरा मेन्यू देखें →")}
              </Link>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-4 sm:grid-cols-4 sm:gap-x-0 sm:divide-x sm:divide-cream-3">
              {famousFor.map((dish) => (
                <div
                  key={dish.name}
                  className="flex items-center gap-1.5 sm:gap-2.5 sm:px-4 sm:first:pl-0"
                >
                  <span className="text-lg text-maroon sm:text-2xl" aria-hidden="true">
                    <GlyphIcon name={dish.icon} />
                  </span>
                  <span className="text-xs font-semibold leading-tight text-ink sm:text-sm sm:font-medium">
                    {t(dish.name, dish.nameHi)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Trust highlights ─────────────────────────────────────── */}
        <div className="mt-2.5 rounded-xl border border-cream-3 bg-white p-2.5 shadow-xs sm:mt-4 sm:rounded-2xl sm:p-5 sm:shadow-sm">
          <div className="grid grid-cols-4 divide-x divide-cream-3 text-center sm:text-left">
            {[
              {
                icon: <RosetteIcon className="h-4 w-4 sm:h-6 sm:w-6" />,
                label: t("Hygienic Preparation", "स्वच्छ तैयारी"),
              },
              {
                icon: <LeafIcon className="h-4 w-4 sm:h-6 sm:w-6" />,
                label: t("Fresh Ingredients", "ताज़ी सामग्री"),
              },
              {
                icon: <PeopleIcon className="h-4 w-4 sm:h-6 sm:w-6" />,
                label: t("10+ Years Trust", "10+ वर्ष भरोसा"),
              },
              {
                icon: <ClockIcon className="h-4 w-4 sm:h-6 sm:w-6" />,
                label: t("Quick Service", "तेज़ सेवा"),
              },
            ].map((f) => (
              <div
                key={f.label}
                className="flex flex-col items-center justify-center gap-1 px-1 sm:flex-row sm:justify-start sm:gap-2.5 sm:px-4 sm:first:pl-0"
              >
                <span className="shrink-0 text-maroon">{f.icon}</span>
                <span className="text-[9.5px] font-semibold leading-tight text-ink sm:text-[13px]">
                  {f.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Single Vendor Action Row ─────────────────────────────── */}
        <div className="mt-3 sm:mt-6">
          <VendorActionRow
            bookHref={bookHref}
            bookLabel={cta.kind === "stall" ? undefined : bookText}
            vendorName={vendor.name}
            vendorCity={vendor.city}
            priceFrom={ctaPrice ?? undefined}
            inCompare={inCompare}
            compareDisabled={compareDisabled}
            onToggleCompare={() => toggle(vendor.id)}
          />
          {compareCount >= 2 && (
            <button
              type="button"
              onClick={openCompareTable}
              className="mt-3 block w-full text-center text-sm font-semibold text-maroon hover:underline"
            >
              {t(
                `Compare ${compareCount} selected →`,
                `${compareCount} चुने हुए की तुलना करें →`,
              )}
            </button>
          )}
        </div>

        {/* ── Ideal For ────────────────────────────────────────────── */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-cream-3 bg-white px-3 py-2.5 shadow-xs sm:mt-4 sm:rounded-2xl sm:px-5 sm:py-4 sm:shadow-sm">
          <span className="flex items-center gap-1.5 text-xs font-bold text-maroon sm:gap-2 sm:text-sm">
            <PeopleIcon className="h-4 w-4 sm:h-5 sm:w-5" />
            {t("Ideal For", "इनके लिए उपयुक्त")}
          </span>
          <span className="text-xs text-ink sm:text-sm">
            {[
              t("Parties", "पार्टियाँ"),
              t("Weddings", "शादियाँ"),
              t("Corporate Events", "कॉर्पोरेट आयोजन"),
              t("Family Functions", "पारिवारिक समारोह"),
            ].join(" • ")}
          </span>
        </div>

        {/* ── Browse Menu CTA ──────────────────────────────────────── */}
        <div className="mt-3 sm:mt-5">
          <Link
            href={`/vendors/${vendor.id}/menu`}
            className="focus-ring flex items-center justify-between rounded-xl border border-cream-3 bg-white p-3.5 shadow-xs transition hover:border-maroon/20 hover:bg-cream/30 active:scale-[0.99] sm:rounded-2xl sm:p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cream text-base sm:h-10 sm:w-10 sm:text-lg">
                <GlyphIcon name="doc" className="h-[1em] w-[1em] text-maroon" />
              </span>
              <div>
                <p className="text-xs font-bold text-ink sm:text-base">
                  {t("Browse Menu", "मेन्यू देखें")}
                </p>
                <p className="text-[11px] text-ink-soft sm:text-xs">
                  {t("View complete dishes & categories", "सभी व्यंजन और श्रेणियाँ देखें")}
                </p>
              </div>
            </div>
            <span className="flex items-center gap-1 text-xs font-bold text-maroon sm:text-sm">
              {t("Explore", "देखें")} →
            </span>
          </Link>
        </div>
      </div>

      {/* ── Ratings & reviews ─────────────────────────────────────────── */}
      <div id="reviews" className="mt-14 scroll-mt-32 border-t border-cream-3 pt-10">
        <div className="text-center">
          <p className="eyebrow text-xs font-semibold text-maroon">
            {t("Ratings & reviews", "रेटिंग और समीक्षाएँ")}
          </p>
          <h2 className="mt-1 font-display text-2xl text-ink sm:text-3xl">
            {t("What guests say", "मेहमान क्या कहते हैं")}
          </h2>
        </div>

        {/* Summary — headline score alongside the star breakdown (or, until
            written reviews land, the reasons the rating can be trusted). */}
        <div className="mt-6 overflow-hidden rounded-3xl border border-cream-3 bg-white shadow-sm">
          <div className="grid gap-8 p-6 sm:p-8 md:grid-cols-[minmax(0,auto)_1fr] md:gap-10">
            <div className="flex flex-col items-center justify-center text-center md:min-w-52 md:border-r md:border-cream-3 md:pr-10">
              {verified ? (
                <>
                  <p className="font-display text-6xl leading-none text-ink">
                    {shownRating}
                    <span className="align-top text-2xl text-ink-soft">/5</span>
                  </p>
                  <div className="mt-3">
                    <Stars
                      rating={shownRating}
                      size={22}
                      label={t(
                        `${shownRating} out of 5 stars`,
                        `5 में से ${shownRating} स्टार`,
                      )}
                    />
                  </div>
                  <p className="mt-3 text-sm text-ink-soft">
                    {t(
                      `Rated by ${shownCount} ${shownCount === 1 ? "guest" : "guests"}`,
                      `${shownCount} मेहमानों द्वारा रेट किया गया`,
                    )}
                  </p>
                </>
              ) : (
                <p className="font-display text-xl text-ink">
                  {t("No ratings yet", "अभी कोई रेटिंग नहीं")}
                </p>
              )}
            </div>

            {hasWritten ? (
              <ul className="flex flex-col justify-center gap-2.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = dist[5 - star];
                  const pct = reviews.length
                    ? Math.round((count / reviews.length) * 100)
                    : 0;
                  return (
                    <li key={star} className="flex items-center gap-3 text-sm">
                      <span className="flex w-11 shrink-0 items-center gap-1 font-medium text-ink">
                        {star}
                        <StarIcon className="h-3.5 w-3.5 text-maroon" />
                      </span>
                      <span
                        className="h-2.5 flex-1 overflow-hidden rounded-full bg-cream-2"
                        role="presentation"
                      >
                        <span
                          className="block h-full rounded-full bg-maroon transition-[width] duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                      <span className="w-9 shrink-0 text-right tabular-nums text-ink-soft">
                        {count}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="flex flex-col justify-center gap-4">
                {[
                  t(
                    "Every review comes from a completed Bhojpatra booking.",
                    "हर समीक्षा एक पूर्ण Bhojpatra बुकिंग से आती है।",
                  ),
                  t(
                    "Real photos from real events — never stock imagery.",
                    "असली आयोजनों की असली तस्वीरें — कभी स्टॉक नहीं।",
                  ),
                  t(
                    "Nothing paid or incentivised — just honest hosts.",
                    "कोई भुगतान या प्रोत्साहन नहीं — बस ईमानदार मेज़बान।",
                  ),
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3 text-sm text-ink">
                    <CheckBadge />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Signed-in customers who've completed a booking can rate this caterer
            right here — mirrors the My Bookings review flow. */}
        <VendorReviewPanel vendor={vendor} onReviewed={loadReviews} />

        {reviews.length > 0 ? (
          <>
            <h3 className="mt-10 font-display text-lg text-ink">
              {t(
                `${reviews.length} written ${reviews.length === 1 ? "review" : "reviews"}`,
                `${reviews.length} लिखित समीक्षाएँ`,
              )}
            </h3>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2">
              {reviews.map((r) => {
                // The customer can edit a review only when it hangs off one of
                // their own orders (proven by the booking id matching).
                const ownBooking =
                  session?.type === "customer"
                    ? myBookingById.get(r.bookingId)
                    : undefined;
                return (
                  <ReviewCard
                    key={`${r.bookingId}:${r.vendorId || slugifyName(r.vendor)}`}
                    review={r}
                    editable={
                      ownBooking
                        ? { booking: ownBooking, onSaved: loadReviews }
                        : undefined
                    }
                  />
                );
              })}
            </ul>
          </>
        ) : (
          <div className="mt-8 rounded-3xl border border-dashed border-cream-3 bg-white p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cream-2">
              <StarIcon className="h-6 w-6 text-maroon" />
            </span>
            <p className="mt-4 font-display text-lg text-ink">
              {t("No written reviews yet", "अभी कोई लिखित समीक्षा नहीं")}
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">
              {t(
                "Written reviews from guests of completed bookings will show up here.",
                "पूर्ण बुकिंग के मेहमानों की लिखित समीक्षाएँ यहाँ दिखेंगी।",
              )}
            </p>
          </div>
        )}
      </div>

      <CompareTray />

      {/* Mobile sticky booking bar — steps aside for the compare tray. */}
      <StickyBookingBar
        price={
          ctaPrice != null
            ? `₹${ctaPrice.toLocaleString("en-IN")}`
            : t("On enquiry", "पूछताछ पर")
        }
        priceNote={ctaPrice != null ? t("per plate · single stall", "प्रति प्लेट · सिंगल स्टॉल") : ""}
        cta={bookText}
        href={bookHref}
      />
    </section>
  );
}
