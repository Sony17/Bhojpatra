"use client";

/**
 * Caterer storefront — /vendors/[id] and /vendors/[id]/menu for a live vendor.
 * Built from the "Caterer page · Mobile" handoff (docs/Caterer page · Mobile-html):
 * a compact hero (logo, name, Verified, rating, cuisines, three key numbers,
 * WhatsApp · Compare · Check dates), sticky section tabs (Menu, Baina boxes,
 * Live counters, Services, Reviews) and a Book bar. Phones get the handoff's
 * single column with the Book bar docked above the tab bar; desktop puts the
 * hero + booking card in a sticky left rail and the tabs on the right.
 *
 * The CTA, price and availability gate are the same ones the old profile page
 * used (`profileCta`, `useStallAvailabilityGate`), so booking behaves exactly
 * as before — only the presentation changed.
 */

import { LineIcon } from "@/components/glyphs";
import { useMemo, useState, type MouseEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { PublicVendorProfile } from "@/lib/vendorMenus";
import { useLang } from "@/lib/i18n";
import { useCompare } from "@/lib/compare";
import { useBookingBarDock } from "@/lib/bookingBar";
import { DISH_PLACEHOLDER, photoNeedsUnoptimized } from "@/lib/photoLinks";
import { addOns } from "@/lib/data";
import { inr } from "@/lib/money";
import { bainaProductsFromVendorBoxes } from "@/lib/bainaBoxData";
import {
  ctaLabel,
  profileBookOptions,
  profileCta,
  serviceEnquiryHref,
  serviceIsBookable,
  vendorServiceHref,
  type BookableStall,
} from "@/lib/vendorStorefront";
import BookServiceSheet from "@/components/vendors/BookServiceSheet";
import { Button, DietMark, WishlistButton } from "@/components/ui";
import BainaBoxOrderPanel from "@/components/vendors/BainaBoxOrderPanel";
import ReviewCard from "@/components/vendors/ReviewCard";
import { useVendorReviews } from "@/components/vendors/useVendorReviews";
import { useStallAvailabilityGate } from "@/components/booking/VendorAvailability";
import { ratingBadgeClass } from "@/components/reviews/reviewDisplay";

type TabId = "menu" | "baina" | "counters" | "services" | "reviews";

/** Vendors often type dish / course names in capitals — show them in title
 *  case. Mixed-case names are the vendor's own styling and stay as typed. */
function tidy(name: string): string {
  const s = name.trim();
  if (!/[A-Z]/.test(s) || s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s(/+&-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** 72 → "3 days", 6 → "6 hrs", 0 → "Same day". */
function leadShort(hours: number | undefined, t: (en: string, hi: string) => string): string | null {
  if (hours == null) return null;
  if (hours <= 0) return t("Same day", "उसी दिन");
  if (hours < 24) return t(`${hours} hrs`, `${hours} घंटे`);
  const d = Math.ceil(hours / 24);
  return t(`${d} ${d === 1 ? "day" : "days"}`, `${d} दिन`);
}

export default function VendorStorefront({
  profile,
  stall,
  initialTab = "menu",
}: {
  profile: PublicVendorProfile;
  /** The Single Stall this vendor sells in the booking roster, or null. */
  stall: BookableStall | null;
  initialTab?: TabId;
}) {
  const { t, lang } = useLang();
  const dockRef = useBookingBarDock<HTMLDivElement>();
  const { has, toggle, isFull } = useCompare();
  const inCompare = has(profile.id);
  const gate = useStallAvailabilityGate();
  const { reviews, stat } = useVendorReviews({ ids: [profile.id] });

  const bainaProducts = useMemo(
    () => bainaProductsFromVendorBoxes(profile.bainaBoxes),
    [profile.bainaBoxes],
  );
  const counters = profile.counters;
  const service = profile.essentialService;

  // All five section boxes always show; an empty one says so in its panel.
  const tabs = (
    [
      ["menu", t("Menu", "मेन्यू"), profile.menu.length],
      ["baina", t("Baina boxes", "बैना बॉक्स"), bainaProducts.length],
      ["counters", t("Live counters", "लाइव काउंटर"), counters.length],
      ["services", t("Services", "सेवाएं"), service ? 1 : 0],
      ["reviews", t("Reviews", "समीक्षाएँ"), 1],
    ] as [TabId, string, number][]
  );
  // A photo for each section box — the same pictures the booking flows show:
  // the vendor's own dish / box photos, the counter photos from the wizard's
  // Extras step, and the Event Essentials picture.
  const counterImage = (id: string) => addOns.find((a) => a.id === id)?.image;
  const firstDishPhoto = profile.menu.flatMap((m) => m.items).find((it) => it.photo)?.photo;
  const tabImage: Record<TabId, string | undefined> = {
    menu: firstDishPhoto ?? profile.gallery[0] ?? "/services/catering.jpg",
    baina: bainaProducts.find((b) => b.image)?.image || "/services/baina.jpg",
    counters: counters.map((c) => counterImage(c.id)).find(Boolean) ?? "/gallery/event-2.jpg",
    services: "/gallery/event-3.jpg",
    reviews: undefined,
  };
  const firstTab =
    tabs.find(([id, , n]) => id === initialTab && n > 0)?.[0] ??
    tabs.find(([, , n]) => n > 0)?.[0] ??
    "reviews";
  const [tab, setTab] = useState<TabId>(firstTab);
  const [openCat, setOpenCat] = useState<string | null>(profile.menu[0]?.categoryId ?? null);

  // ── What the Book button sells (unchanged from the old profile page) ──
  const cta = profileCta(profile, stall, { bainaHref: "#vendor-tabs" });
  const bookHref = cta.href;
  // A vendor can sell several services — Book then asks which one, listing
  // only the services this vendor opted into, each to its own booking page.
  const bookOptions = profileBookOptions(profile, stall, { bainaHref: "#vendor-tabs" });
  const askService = bookOptions.length > 1;
  const [chooserOpen, setChooserOpen] = useState(false);
  const showBaina = () => {
    setTab("baina");
    document.getElementById("vendor-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const bookText = askService
    ? t("Book", "बुक करें")
    : cta.kind === "stall"
      ? t("Book now", "अभी बुक करें")
      : ctaLabel(cta.kind, t);
  const onBook = (e: MouseEvent<HTMLElement>) => {
    if (askService) {
      e.preventDefault();
      setChooserOpen(true);
    } else if (cta.kind === "stall") {
      gate.onSelect(e, { vendorId: profile.id, vendorName: profile.business, href: bookHref });
    } else if (cta.kind === "baina") {
      e.preventDefault();
      showBaina();
    }
  };
  const boxFrom = bainaProducts.length ? Math.min(...bainaProducts.map((p) => p.price)) : 0;
  const ctaPrice =
    cta.kind === "stall" && stall && stall.fromPerPlate > 0
      ? { amount: stall.fromPerPlate, unit: t("/ plate", "/ प्लेट"), note: t("Single Stall / plate", "सिंगल स्टॉल / प्लेट") }
      : cta.kind === "baina" && boxFrom
        ? { amount: boxFrom, unit: t("/ box", "/ बॉक्स"), note: t("per box", "प्रति बॉक्स") }
        : cta.kind === "service" && service?.perGuest
          ? { amount: service.perGuest, unit: t("/ guest", "/ मेहमान"), note: t("per guest", "प्रति मेहमान") }
          : cta.kind === "feast" && profile.priceFrom > 0
            ? { amount: profile.priceFrom, unit: t("/ plate", "/ प्लेट"), note: t("per plate", "प्रति प्लेट") }
            : null;
  const minGuests = stall?.minGuests ?? profile.minPax;
  const lead = leadShort(stall?.leadHours ?? profile.leadHours, t);
  const barSub = askService
    ? [
        t(`${bookOptions.length} services`, `${bookOptions.length} सेवाएँ`),
        cta.kind === "stall" ? t("Single Stall from", "सिंगल स्टॉल") : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : cta.kind === "stall"
      ? [t("Single stall", "सिंगल स्टॉल"), minGuests ? t(`min ${minGuests} guests`, `न्यूनतम ${minGuests} मेहमान`) : ""]
          .filter(Boolean)
          .join(" · ")
      : ctaPrice
        ? t("Starting from", "शुरुआत")
        : t("Price on enquiry", "कीमत पूछताछ पर");

  const place = [profile.city, profile.state].filter(Boolean).join(", ");
  const pageUrl = () => (typeof window !== "undefined" ? window.location.href : "");
  const onShare = async () => {
    const url = pageUrl();
    if (navigator.share) {
      await navigator.share({ title: `${profile.business} — Bhojpatra`, url }).catch(() => {});
    } else {
      await navigator.clipboard?.writeText(url).catch(() => {});
    }
  };
  const onWhatsApp = () => {
    const msg = `Check out ${profile.business} on Bhojpatra — a caterer in ${profile.city || "India"}${
      ctaPrice ? ` from ₹${inr.format(ctaPrice.amount)}${ctaPrice.unit.replace("/ ", "/")}` : ""
    }: ${pageUrl()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  // ── Hero ────────────────────────────────────────────────────────────
  const heroMark = profile.logo || profile.image;
  const hero = (
    <section className="bg-white px-4 pb-3.5 pt-3 lg:rounded-2xl lg:border lg:border-cream-3 lg:p-5">
      <div className="flex items-center gap-3">
        <div className="relative h-[72px] w-24 shrink-0 overflow-hidden rounded-xl bg-cream-2 lg:h-24 lg:w-32">
          {heroMark ? (
            <Image
              src={heroMark}
              alt={t(`${profile.business} logo`, `${profile.business} लोगो`)}
              unoptimized={photoNeedsUnoptimized(heroMark)}
              fill
              sizes="128px"
              // A real logo sits whole on the tile; a cover photo standing in
              // for one fills it instead of letterboxing.
              className={profile.logo ? "object-contain p-1.5" : "object-cover"}
              priority
            />
          ) : (
            <span aria-hidden="true" className="flex h-full items-center justify-center text-2xl text-maroon"><LineIcon name="cutlery" className="h-[1em] w-[1em]" /></span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-extrabold leading-tight text-ink lg:text-2xl">{profile.business}</h1>
          <p className="mt-0.5 text-xs text-ink-soft lg:text-sm">
            {profile.city}
            {profile.verified && (
              <>
                {" · "}
                <span className="font-bold text-maroon">✓ {t("Verified", "वेरिफाइड")}</span>
              </>
            )}
          </p>
          <RatingLine profile={profile} stat={stat} t={t} />
        </div>
      </div>

      {profile.cuisines.length > 0 && (
        <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
          {profile.cuisines.map((c) => (
            <span key={c} className="shrink-0 rounded-md bg-cream-2 px-2 py-1 text-xs text-ink">
              {c}
            </span>
          ))}
        </div>
      )}

      <dl className="mt-3 grid grid-cols-3 gap-1.5 text-center">
        <Stat value={ctaPrice ? `₹${inr.format(ctaPrice.amount)}` : t("On enquiry", "पूछताछ")} label={ctaPrice?.note ?? t("price", "कीमत")} />
        <Stat value={minGuests ? `${minGuests}+` : "—"} label={t("guests", "मेहमान")} />
        <Stat value={lead ?? "—"} label={t("book ahead", "पहले बुक करें")} />
      </dl>

      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={onWhatsApp}
          className="focus-ring flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-cream-3 text-sm font-bold text-ink transition hover:border-maroon"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-maroon" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a8 8 0 01-11.8 7L4 20l1.1-4.6A8 8 0 1121 12z" />
          </svg>
          WhatsApp
        </button>
        <button
          type="button"
          onClick={() => toggle(profile.id)}
          disabled={!inCompare && isFull}
          aria-pressed={inCompare}
          className={`focus-ring flex h-10 flex-1 items-center justify-center rounded-xl border text-sm font-bold transition disabled:opacity-50 ${
            inCompare ? "border-maroon bg-cream text-maroon" : "border-cream-3 text-ink hover:border-maroon"
          }`}
        >
          {inCompare ? t("✓ Comparing", "✓ तुलना में") : t("Compare", "तुलना करें")}
        </button>
        {cta.kind === "stall" && (
          <button
            type="button"
            onClick={() => gate.openCalendar({ vendorId: profile.id, vendorName: profile.business, href: bookHref })}
            className="focus-ring flex h-10 flex-[1.3] items-center justify-center rounded-xl border-[1.5px] border-maroon text-sm font-bold text-maroon transition hover:bg-cream"
          >
            {t("Check dates", "तारीख देखें")}
          </button>
        )}
      </div>

      {profile.about && <p className="mt-3 hidden text-sm leading-relaxed text-ink-soft lg:block">{profile.about}</p>}
    </section>
  );

  // ── Book button (bar on phones, card on desktop) ────────────────────
  const bookButton = (className: string) => (
    <Link
      href={bookHref}
      onClick={onBook}
      className={`focus-ring flex h-[54px] items-center justify-between rounded-xl bg-maroon px-4 text-white shadow-brand transition hover:shadow-pop active:scale-[0.99] ${className}`}
    >
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-xs opacity-90">{barSub}</span>
        {ctaPrice ? (
          <b className="text-base leading-tight">
            ₹{inr.format(ctaPrice.amount)} <span className="text-xs font-normal">{ctaPrice.unit}</span>
          </b>
        ) : null}
      </span>
      <b className="shrink-0 text-sm">{bookText} →</b>
    </Link>
  );

  // ── Tab panels ──────────────────────────────────────────────────────
  const menuBase = cta.kind === "stall" && stall?.fromPerPlate ? stall.fromPerPlate : 0;
  const empty = (msg: string) => (
    <p className="rounded-2xl border border-dashed border-cream-3 bg-white px-4 py-6 text-center text-sm text-ink-soft">
      {msg}
    </p>
  );
  const panels: Record<TabId, ReactNode> = {
    menu: profile.menu.length === 0 ? empty(t("This caterer hasn't published a menu yet.", "इस कैटरर ने अभी मेन्यू नहीं डाला है।")) : (
      <>
        {profile.menu.some((m) => m.perPlate > 0) && (
          <p className="rounded-xl border border-cream bg-cream-2 px-3 py-2 text-xs leading-snug text-ink">
            {menuBase
              ? t(
                  `Each course is priced per plate — a Single Stall costs its course's rate (from ₹${inr.format(menuBase)} / plate), nothing added on top.`,
                  `हर कोर्स की कीमत प्रति प्लेट है — सिंगल स्टॉल उसी कोर्स की कीमत पर (₹${inr.format(menuBase)} / प्लेट से), ऊपर से कुछ नहीं जुड़ता।`,
                )
              : t("Course prices are per plate.", "कोर्स की कीमत प्रति प्लेट है।")}
          </p>
        )}
        <div className="mt-2.5 flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3">
          {profile.menu.map((m) => {
            const open = openCat === m.categoryId;
            const panelId = `course-${m.categoryId}`;
            return (
              <div key={m.categoryId} className="rounded-2xl border border-cream-3 bg-white">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenCat(open ? null : m.categoryId)}
                  className="focus-ring flex w-full items-center gap-2 rounded-2xl px-3.5 py-3 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <b className="block text-[15px] text-ink">{lang === "hi" && m.nameHi ? m.nameHi : tidy(m.name)}</b>
                    <span className="mt-px block text-xs text-ink-soft">
                      {m.items.length} {t(m.items.length === 1 ? "item" : "items", "डिश")}
                      {m.perPlate > 0 && (
                        <>
                          {" · "}
                          <b className="text-maroon">₹{inr.format(m.perPlate)}/{t("plate", "प्लेट")}</b>
                        </>
                      )}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-lg leading-none text-ink-soft">{open ? "−" : "+"}</span>
                </button>
                {open && (
                  <ul id={panelId} className="px-3.5 pb-2">
                    {m.items.map((it, i) => (
                      <li key={`${it.name}-${i}`} className="flex items-center gap-2.5 border-t border-dashed border-cream-3 py-2 text-sm text-ink">
                        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-cream-2">
                          <Image
                            src={it.photo || DISH_PLACEHOLDER}
                            alt=""
                            unoptimized={photoNeedsUnoptimized(it.photo || DISH_PLACEHOLDER)}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </span>
                        <DietMark
                          diet={it.diet === "non-veg" ? "non-veg" : "veg"}
                          label={it.diet === "non-veg" ? t("Non-veg", "नॉन-वेज") : t("Veg", "वेज")}
                          className="h-3 w-3"
                        />
                        <span className="min-w-0 flex-1">
                          {tidy(it.name)}
                          {it.tiers && it.tiers.length > 0 && (
                            <span className="block text-xs font-semibold text-maroon">
                              {t(`${it.tiers.join(" · ")} only`, `केवल ${it.tiers.join(" · ")}`)}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </>
    ),
    baina: bainaProducts.length === 0 ? empty(t("No Baina boxes from this caterer.", "इस कैटरर के कोई बैना बॉक्स नहीं।")) : (
      <div className="-mt-5">
        <BainaBoxOrderPanel
          compact
          groupSizes
          data={{
            vendorId: profile.id,
            name: profile.business,
            location: profile.city,
            products: bainaProducts,
            ...(profile.seller ? { seller: profile.seller } : {}),
          }}
          heading={t("Baina boxes", "बैना बॉक्स")}
        />
      </div>
    ),
    counters: counters.length === 0 ? empty(t("No live counters from this caterer.", "इस कैटरर के कोई लाइव काउंटर नहीं।")) : (
      <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:gap-3">
        {counters.map((c) => (
          <div key={c.id} className="overflow-hidden rounded-2xl border border-cream-3 bg-white">
            <div className="relative aspect-[16/7] w-full bg-cream-2">
              <Image
                src={counterImage(c.id) || DISH_PLACEHOLDER}
                alt=""
                fill
                sizes="(min-width:1024px) 360px, 100vw"
                className="object-cover"
              />
            </div>
            <div className="px-3.5 py-3">
            <div className="flex items-start justify-between gap-3">
              <b className="text-[15px] text-ink">{lang === "hi" ? c.nameHi : c.name}</b>
              <b className="shrink-0 text-sm text-maroon">
                ₹{inr.format(c.price)} {c.perPlate ? t("/ plate", "/ प्लेट") : t("flat", "एकमुश्त")}
              </b>
            </div>
            {c.items.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {c.items.map((i) => (
                  <span key={i.name} className="rounded-full bg-cream-2 px-2.5 py-1 text-xs text-ink">
                    {lang === "hi" ? i.nameHi : i.name}
                  </span>
                ))}
              </div>
            )}
            </div>
          </div>
        ))}
      </div>
    ),
    services: service ? (
      <div className="overflow-hidden rounded-2xl border border-cream-3 bg-white">
        <div className="relative aspect-[16/6] w-full bg-cream-2">
          <Image src="/gallery/event-3.jpg" alt="" fill sizes="(min-width:1024px) 720px, 100vw" className="object-cover" />
        </div>
        <div className="p-3.5 lg:p-5">
        <div className="flex items-start justify-between gap-3">
          <b className="text-[15px] text-ink">{t("Crew, setup & essentials", "स्टाफ, सेटअप और ज़रूरी सामान")}</b>
          <span className="shrink-0 text-xs font-bold text-maroon">
            {service.perGuest > 0
              ? `₹${inr.format(service.perGuest)} / ${t("guest", "मेहमान")}`
              : service.onRequest || !profile.serviceCategories.some((c) => c.id === "full-catering")
                ? t("Rate on request", "दर अनुरोध पर")
                : t("Included with feast", "दावत में शामिल")}
          </span>
        </div>
        <ul className="mt-2.5 grid grid-cols-2 gap-x-2.5 gap-y-2 text-sm text-ink lg:grid-cols-3">
          {service.includes.map((v) => (
            <li key={v} className="flex gap-1.5">
              <span aria-hidden="true" className="font-extrabold text-maroon">✓</span>
              {v}
            </li>
          ))}
        </ul>
        {/* Booked on its own (priced per guest band) — or, unpriced, the
            enquiry naming this vendor. "Ask a question" stays either way. */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {serviceIsBookable(profile) ? (
            <Button href={vendorServiceHref(profile)} size="sm">
              {t("Book this service", "यह सेवा बुक करें")} →
            </Button>
          ) : null}
          <Link
            href={serviceEnquiryHref(profile.id, profile.business)}
            className="text-sm font-semibold text-maroon underline-offset-2 hover:underline"
          >
            {t("Ask a question", "सवाल पूछें")}
          </Link>
        </div>
        </div>
      </div>
    ) : empty(t("No event services from this caterer.", "इस कैटरर की कोई इवेंट सेवा नहीं।")),
    reviews: (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 rounded-2xl border border-cream-3 bg-white p-3.5">
          {profile.googleRating ? (
            <div className="rounded-xl bg-maroon px-3 py-2 text-center text-white">
              <div className="text-xl font-extrabold leading-none">{profile.googleRating.toFixed(1)}</div>
              <div className="mt-1 text-xs">Google</div>
            </div>
          ) : null}
          <p className="text-sm text-ink-soft">
            {stat ? (
              <>
                <b className="text-ink">
                  ★ {stat.rating}/5 · {stat.count} {t(stat.count === 1 ? "Bhojpatra review" : "Bhojpatra reviews", "भोजपत्र समीक्षाएँ")}
                </b>
                <br />
                {t("From completed bookings.", "पूरी हुई बुकिंग से।")}
              </>
            ) : (
              <>
                <b className="text-ink">{t("No Bhojpatra reviews yet", "अभी कोई भोजपत्र समीक्षा नहीं")}</b>
                <br />
                {t("They appear after completed bookings.", "पूरी हुई बुकिंग के बाद दिखेंगी।")}
              </>
            )}
          </p>
        </div>
        {reviews.length > 0 && (
          <ul className="grid gap-3 lg:grid-cols-2">
            {reviews.slice(0, 6).map((r) => (
              <ReviewCard key={`${r.bookingId}:${r.vendorId}`} review={r} />
            ))}
          </ul>
        )}
      </div>
    ),
  };

  return (
    <div className="min-h-full bg-cream/20 pb-28 lg:pb-12">
      {/* Top bar — back · share · save */}
      <div className="flex items-center gap-2 border-b border-cream-3 bg-white px-3 py-2.5 lg:mx-auto lg:max-w-6xl lg:border-0 lg:bg-transparent lg:px-5 lg:pt-6">
        <Link
          href="/vendors"
          aria-label={t("Back to caterers", "कैटरर्स पर वापस")}
          className="focus-ring flex h-9 w-9 items-center justify-center rounded-full bg-cream-2 text-ink lg:h-auto lg:w-auto lg:gap-1.5 lg:bg-transparent lg:text-sm lg:font-semibold"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          <span className="hidden lg:inline">{t("All caterers", "सभी कैटरर्स")}</span>
        </Link>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onShare}
          aria-label={t("Share", "शेयर करें")}
          className="focus-ring flex h-9 w-9 items-center justify-center rounded-full bg-cream-2 text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
          </svg>
        </button>
        <WishlistButton
          kind="vendor"
          id={profile.id}
          name={profile.business}
          href={`/vendors/${profile.id}`}
          image={profile.image}
          subtitle={place}
          tone="light"
        />
      </div>

      <div className="lg:mx-auto lg:grid lg:max-w-6xl lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-5">
        {/* Left rail on desktop: hero + booking card, sticky */}
        <aside className="lg:sticky lg:top-28 lg:flex lg:flex-col lg:gap-4">
          {hero}
          <div className="hidden rounded-2xl border border-cream-3 bg-white p-4 lg:block">{bookButton("w-full")}</div>
        </aside>

        <div className="min-w-0">
          {/* Sticky section tabs */}
          <div
            id="vendor-tabs"
            role="tablist"
            aria-label={t("Caterer sections", "कैटरर सेक्शन")}
            className="sticky top-0 z-20 grid scroll-mt-0 grid-cols-5 gap-1.5 border-y border-cream-3 bg-white px-3 py-2 lg:top-24 lg:scroll-mt-28 lg:gap-2.5 lg:rounded-2xl lg:border lg:px-4 lg:py-2.5"
          >
            {tabs.map(([id, label]) => {
              const on = tab === id;
              return (
                <button
                  key={id}
                  id={`vendor-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="vendor-tab-panel"
                  onClick={() => setTab(id)}
                  className={`focus-ring flex min-w-0 flex-col overflow-hidden rounded-xl border bg-white text-center transition ${
                    on ? "border-maroon ring-1 ring-maroon" : "border-cream-3 hover:border-maroon"
                  }`}
                >
                  <span className="relative block h-11 w-full bg-cream-2 lg:h-16">
                    {tabImage[id] ? (
                      <Image
                        src={tabImage[id]!}
                        alt=""
                        unoptimized={photoNeedsUnoptimized(tabImage[id])}
                        fill
                        sizes="104px"
                        className="object-cover"
                      />
                    ) : (
                      <span aria-hidden="true" className="flex h-full items-center justify-center bg-maroon text-[15px] font-extrabold text-cream">
                        ★ {stat?.rating ?? profile.googleRating?.toFixed(1) ?? ""}
                      </span>
                    )}
                  </span>
                  <span
                    className={`flex min-h-[2.1rem] items-center justify-center px-1 py-1 text-[10.5px] leading-[1.15] lg:min-h-0 lg:py-1.5 lg:text-[12px] ${
                      on ? "bg-maroon font-bold text-white" : "font-semibold text-ink"
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          <div id="vendor-tab-panel" role="tabpanel" aria-labelledby={`vendor-tab-${tab}`} className="px-4 pt-3 lg:px-0 lg:pt-4">
            {panels[tab]}
          </div>
        </div>
      </div>

      {/* Phones: Book bar docked above the bottom tab bar */}
      <div
        ref={dockRef}
        className="fixed inset-x-0 bottom-[calc(var(--tab-bar-h)+var(--safe-bottom))] z-40 rounded-t-2xl bg-white px-3.5 pb-3 pt-2.5 shadow-[0_-6px_18px_rgba(0,0,0,0.08)] lg:hidden"
      >
        {bookButton("")}
      </div>
      <BookServiceSheet
        open={chooserOpen}
        onClose={() => setChooserOpen(false)}
        vendorName={profile.business}
        options={bookOptions}
        onPick={(o, e) => {
          if (o.kind === "stall") {
            gate.onSelect(e, { vendorId: profile.id, vendorName: profile.business, href: o.href });
          } else if (o.kind === "baina") {
            e.preventDefault();
            showBaina();
          }
        }}
      />
      {gate.sheet}
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-cream-3 px-1 py-1.5">
      <dt className="sr-only">{label}</dt>
      <dd className="text-sm font-bold text-ink">{value}</dd>
      <dd aria-hidden="true" className="text-xs text-ink-soft">{label}</dd>
    </div>
  );
}

function RatingLine({
  profile,
  stat,
  t,
}: {
  profile: PublicVendorProfile;
  stat: { rating: number | string; count: number } | null | undefined;
  t: (en: string, hi: string) => string;
}) {
  if (!profile.googleRating && !stat) {
    return <p className="mt-1.5 text-xs font-semibold text-maroon">{t("New on Bhojpatra", "भोजपत्र पर नया")}</p>;
  }
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-ink">
      {profile.googleRating ? (
        <>
          <span className={`rounded-md px-1.5 py-0.5 font-bold ${ratingBadgeClass(profile.googleRating)}`}>
            {profile.googleRating.toFixed(1)} ★
          </span>
          {profile.googleReviews
            ? t(`${inr.format(profile.googleReviews)} Google reviews`, `${inr.format(profile.googleReviews)} गूगल समीक्षाएँ`)
            : "Google"}
        </>
      ) : null}
      {stat && (
        <span className="text-ink-soft">
          · ★ {stat.rating} ({stat.count} {t("on Bhojpatra", "भोजपत्र पर")})
        </span>
      )}
    </p>
  );
}
