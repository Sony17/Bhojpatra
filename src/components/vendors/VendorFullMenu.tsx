"use client";

import { LineIcon } from "@/components/glyphs";
import { useState } from "react";
import Image from "next/image";
import { photoNeedsUnoptimized } from "@/lib/photoLinks";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { useBookingBarDock } from "@/lib/bookingBar";
import { AppBar, Button, Card, CategoryChip, CategoryChips } from "@/components/ui";
import { StarIcon, ratingBadgeClass } from "@/components/reviews/reviewDisplay";
import type { PublicVendorProfile, VendorBainaBox, VendorEssentialService } from "@/lib/vendorMenus";
import { packageCategoryItems, type VendorListing } from "@/lib/data";
import type { VendorTier } from "@/lib/admin/types";
import { dishOnTier, tierRate } from "@/lib/tiers";
import {
  ctaLabel,
  leadTimeLabel,
  listingCta,
  profileCta,
  type BookableStall,
} from "@/lib/vendorStorefront";

export interface FullMenuItem {
  name: string;
  nameHi?: string;
  diet?: string;
  photo?: string;
  icon?: string;
  /** Feast bands this dish is served on — absent means every band the caterer
   *  sells, which is the norm, so the marks only appear where they inform. */
  tiers?: VendorTier[];
  /** Own price of a pick-your-dishes stall dish (₹). */
  price?: number;
}

/** What one feast band buys from a course, already resolved the way the /book
 *  wizard will resolve it: the caterer's own dish count (or the platform's when
 *  they set none), capped at the dishes actually on that band, plus the rate
 *  they charge there. `dishes: 0` means the course isn't served on that band. */
export interface CourseBand {
  tier: VendorTier;
  dishes: number;
  perPlate: number;
}

export interface FullMenuCategory {
  id: string;
  name: string;
  nameHi?: string;
  icon?: string;
  perPlate?: number;
  /** Per-band breakdown; empty for the static-listing fallback, which has no
   *  published menu to break down. */
  bands?: CourseBand[];
  items: FullMenuItem[];
  /** Cuisine-generic placeholder content (a sample listing with no bookable
   *  stall) — rendered with an "Indicative sample" label, never as a menu. */
  sample?: boolean;
  /** Stall course billing: a set menu at `perPlate`, or pick-your-dishes. */
  stallMode?: "fixed" | "varied";
}

/** Signature dishes for static vendors keyed by cuisine */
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

export default function VendorFullMenu({
  vendorId,
  profile,
  listing,
  stall = null,
}: {
  vendorId: string;
  profile: PublicVendorProfile | null;
  listing: VendorListing | null;
  /** The booking-roster stall this vendor's Book button sells, or null. */
  stall?: BookableStall | null;
}) {
  const { t, lang } = useLang();
  const dockRef = useBookingBarDock<HTMLDivElement>();
  const [selectedCat, setSelectedCat] = useState<string>("all");

  const vendorName = profile?.business ?? listing?.name ?? "";
  const city = profile?.city ?? listing?.city ?? "";
  const state = profile?.state ?? listing?.state ?? "";
  // Ratings: a live vendor's own record only; a curated sample's seed rating
  // is a placeholder and never shown. No Verified badge on samples either.
  const rating = profile?.rating ?? 0;
  const reviews = profile?.reviews ?? 0;
  const verified = profile?.verified ?? false;
  const cuisines = profile?.cuisines ?? listing?.cuisines ?? [];
  // Same CTA (gate, href with city, price) as the storefront page.
  const cta = profile
    ? profileCta(profile, stall, { bainaHref: `/vendors/${vendorId}#baina-order` })
    : listing
      ? listingCta({ ...listing, stall: stall ? { stallId: stall.stallId, fromPerPlate: stall.fromPerPlate } : null })
      : null;
  const bookHref = cta?.href ?? "/contact";
  const bookText =
    cta?.kind === "stall" ? t("Book Now", "अभी बुक करें") : ctaLabel(cta?.kind ?? "enquire", t);
  const ctaPrice =
    cta?.kind === "stall" && stall && stall.fromPerPlate > 0
      ? { amount: stall.fromPerPlate, label: t("Single stall from", "सिंगल स्टॉल") }
      : cta?.kind === "feast" && profile
        ? { amount: profile.priceFrom, label: t("Feast from", "भोज") }
        : null;
  const leadText = leadTimeLabel(stall?.leadHours ?? profile?.leadHours, t);
  const minGuests = stall?.minGuests ?? profile?.minPax;

  // Assemble full menu categories
  const categories: FullMenuCategory[] = [];

  if (profile) {
    for (const m of profile.menu) {
      categories.push({
        id: m.categoryId,
        name: m.name,
        nameHi: m.nameHi,
        icon: m.icon,
        perPlate: m.perPlate,
        // Resolve each band exactly as the wizard does — caterer's count first,
        // platform's as the fallback, capped at the dishes really on that band —
        // so what a customer reads here is what the booking flow will offer.
        bands: profile.tiers.map((tier) => {
          const available = m.items.filter((it) => dishOnTier(it, tier)).length;
          const asked =
            m.tierItems?.[tier] ??
            packageCategoryItems[tier.toLowerCase()]?.[m.categoryId] ??
            0;
          return {
            tier,
            dishes: Math.min(asked, available),
            perPlate: tierRate(m, tier),
          };
        }),
        items: m.items.map((it) => ({
          name: it.name,
          diet: it.diet,
          photo: it.photo,
          tiers: it.tiers,
        })),
      });
    }
  } else if (listing && stall) {
    // A curated sample bridged to a bookable stall: show exactly what the
    // stall wizard sells — the roster stall's own courses, dishes and rates.
    for (const c of stall.courses) {
      categories.push({
        id: c.categoryId,
        name: c.name,
        nameHi: c.nameHi,
        icon: c.icon,
        perPlate: c.fixed ? c.perPlate : undefined,
        stallMode: c.fixed ? "fixed" : "varied",
        items: c.items.map((it) => ({
          name: it.name,
          diet: it.diet,
          photo: it.photo,
          ...(!c.fixed ? { price: it.price ?? c.perPlate } : {}),
        })),
      });
    }
  } else if (listing) {
    // Check cuisines
    for (const c of listing.cuisines) {
      const famous = FAMOUS_FOR[c];
      if (famous && famous.length > 0) {
        categories.push({
          id: c.toLowerCase().replace(/\s+/g, "-"),
          name: c,
          nameHi: c,
          sample: true,
          items: famous.map((f) => ({
            name: f.name,
            nameHi: f.nameHi,
            icon: f.icon,
            diet: listing.diet === "Veg" ? "veg" : "non-veg",
          })),
        });
      }
    }
  }

  const bainaBoxes = profile?.bainaBoxes ?? [];
  const counters = profile?.counters ?? [];

  const visibleCategories =
    selectedCat === "all"
      ? categories
      : categories.filter((c) => c.id === selectedCat);

  return (
    <div className="min-h-screen bg-cream/20 pb-24">
      {/* ── App Bar ─────────────────────────────────────────────── */}
      <AppBar
        title={vendorName}
        subtitle={t("Full Menu", "पूरा मेन्यू")}
        backHref={`/vendors/${vendorId}`}
      />

      <div className="mx-auto max-w-4xl px-4 pt-4 sm:px-6">
        {/* ── Vendor Summary Card ───────────────────────────────── */}
        <Card padding="none" className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-bold text-ink sm:text-2xl">
                  {vendorName}
                </h1>
                {verified && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-cream-2 px-2 py-0.5 text-[10px] font-bold text-maroon">
                    ✓ {t("Verified", "वेरिफाइड")}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-ink-soft sm:text-sm">
                {city}{state ? `, ${state}` : ""}
              </p>
              {cuisines.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {cuisines.map((c) => (
                    <span
                      key={c}
                      className="rounded-full bg-cream-2 px-2.5 py-0.5 text-[11px] font-medium text-ink"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Price & Rating */}
            <div className="shrink-0 text-right">
              {ctaPrice ? (
                <>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-soft">
                    {ctaPrice.label}
                  </p>
                  <p className="font-display text-lg font-bold text-maroon sm:text-2xl">
                    ₹{ctaPrice.amount.toLocaleString("en-IN")}
                    <span className="text-xs font-normal text-ink-soft">
                      {" "}/ {t("plate", "प्लेट")}
                    </span>
                  </p>
                </>
              ) : (
                <p className="text-sm font-semibold text-ink-soft">
                  {t("Price on enquiry", "कीमत पूछताछ पर")}
                </p>
              )}
              {(minGuests || leadText) && (
                <p className="mt-1 text-[11px] text-ink-soft">
                  {[
                    minGuests ? t(`Min ${minGuests} guests`, `न्यूनतम ${minGuests} मेहमान`) : "",
                    leadText ?? "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {reviews > 0 && (
                <div className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${ratingBadgeClass(Number(rating))}`}>
                  <StarIcon className="h-3 w-3" />
                  {rating} ({reviews})
                </div>
              )}
              {listing && (
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">
                  {t("Sample listing", "नमूना लिस्टिंग")}
                </p>
              )}
            </div>
          </div>
        </Card>

        {/* ── Category Navigation Chips ───────────────────────────── */}
        {categories.length > 1 && (
          <div className="mt-5">
            <CategoryChips label={t("Menu categories", "मेन्यू श्रेणियाँ")}>
              <CategoryChip
                selected={selectedCat === "all"}
                onClick={() => setSelectedCat("all")}
              >
                {t("All Categories", "सभी श्रेणियाँ")}
              </CategoryChip>
              {categories.map((cat) => (
                <CategoryChip
                  key={cat.id}
                  selected={selectedCat === cat.id}
                  onClick={() => setSelectedCat(cat.id)}
                  leftIcon={cat.icon ? <LineIcon name={cat.icon} className="h-4 w-4" /> : undefined}
                >
                  {lang === "hi" ? cat.nameHi ?? cat.name : cat.name}
                </CategoryChip>
              ))}
            </CategoryChips>
          </div>
        )}

        {/* ── Menu Categories & Dish Items ───────────────────────── */}
        <div className="mt-6 space-y-6">
          {visibleCategories.map((cat) => (
            <Card key={cat.id} padding="none" className="p-4 sm:p-6">
              <div className="flex items-center justify-between border-b border-cream-3 pb-3">
                <div className="flex items-center gap-2.5">
                  {cat.icon && (
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cream text-lg text-maroon">
                      <LineIcon name={cat.icon} />
                    </span>
                  )}
                  <div>
                    <h2 className="font-display text-lg font-bold text-ink sm:text-xl">
                      {lang === "hi" ? cat.nameHi ?? cat.name : cat.name}
                    </h2>
                    <p className="text-xs text-ink-soft">
                      {cat.sample
                        ? t(
                            "Indicative sample — not this vendor's bookable menu",
                            "सांकेतिक नमूना — बुक करने योग्य मेन्यू नहीं",
                          )
                        : cat.stallMode === "fixed"
                          ? t(
                              `Set stall menu · all ${cat.items.length} items served`,
                              `सेट स्टॉल मेन्यू · सभी ${cat.items.length} डिश`,
                            )
                          : cat.stallMode === "varied"
                            ? t("Pick your dishes · priced per dish", "अपनी डिश चुनें · प्रति डिश कीमत")
                            : `${cat.items.length} ${t("items available", "डिश उपलब्ध")}`}
                    </p>
                  </div>
                </div>
                {cat.perPlate !== undefined && cat.perPlate > 0 && (
                  <span className="rounded-full bg-cream-2 px-3 py-1 text-xs font-semibold text-maroon">
                    {cat.stallMode ? "" : "+"}₹{cat.perPlate}/{t("plate", "प्लेट")}
                  </span>
                )}
              </div>

              {/* What each feast band buys from this course. Tier badges alone
                  said which bands this caterer sits in but never what a band
                  actually gets, so the numbers only surfaced deep in the booking
                  flow. These are the same numbers /book will enforce. */}
              {cat.bands && cat.bands.length > 0 && (
                <div className="mt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                    {t("What each tier gets", "हर टियर में क्या मिलता है")}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {cat.bands.map((b) => (
                      <span
                        key={b.tier}
                        className={
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] " +
                          (b.dishes === 0
                            ? "border-cream-3 bg-cream/40 text-ink-soft"
                            : "border-maroon/30 bg-white text-ink")
                        }
                      >
                        <span className="font-bold text-maroon">{b.tier}</span>
                        {b.dishes === 0 ? (
                          <span>{t("not served", "उपलब्ध नहीं")}</span>
                        ) : (
                          <>
                            <span>
                              {b.dishes}{" "}
                              {t(b.dishes === 1 ? "dish" : "dishes", "डिश")}
                            </span>
                            {b.perPlate > 0 && (
                              <span className="text-ink-soft">
                                · +₹{b.perPlate}/{t("plate", "प्लेट")}
                              </span>
                            )}
                          </>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Items Grid */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {cat.items.map((item, idx) => {
                  const isVeg = item.diet === "veg" || item.diet === "Veg";
                  const isNonVeg = item.diet === "non-veg" || item.diet === "Non-Veg";

                  return (
                    <div
                      key={`${item.name}-${idx}`}
                      className="flex items-center gap-3 rounded-xl border border-cream-3 bg-white p-3 shadow-xs transition hover:border-maroon/20"
                    >
                      {/* Photo or Icon */}
                      {item.photo ? (
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-cream-3">
                          <Image
                            src={item.photo}
                            alt={item.name}
                            unoptimized={photoNeedsUnoptimized(item.photo)}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                      ) : item.icon ? (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cream text-xl text-maroon">
                          <LineIcon name={item.icon} />
                        </span>
                      ) : null}

                      {/* Item Name & Diet indicator */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {(isVeg || isNonVeg) && (
                            <span
                              className={
                                "inline-block h-3 w-3 shrink-0 rounded-xs border " +
                                (isVeg
                                  ? "border-maroon bg-white"
                                  : "border-maroon bg-maroon")
                              }
                              title={isVeg ? "Vegetarian" : "Non-Vegetarian"}
                            />
                          )}
                          <p className="truncate text-sm font-semibold text-ink sm:text-base">
                            {lang === "hi" && item.nameHi ? item.nameHi : item.name}
                          </p>
                          {item.price != null && (
                            <span className="ml-auto shrink-0 text-xs font-semibold text-maroon">
                              ₹{item.price.toLocaleString("en-IN")}
                            </span>
                          )}
                        </div>
                        {/* A dish the caterer keeps off some bands says so —
                            otherwise a Silver guest reads the full spread and
                            then can't find half of it in the booking flow.
                            Dishes served everywhere carry no list, so no mark. */}
                        {item.tiers && item.tiers.length > 0 && (
                          <p className="mt-1 text-[11px] font-semibold text-maroon">
                            {t(
                              `${item.tiers.join(" · ")} only`,
                              `केवल ${item.tiers.join(" · ")}`,
                            )}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}

          {/* ── Baina Boxes (if vendor offers box packages) ─────── */}
          {bainaBoxes.length > 0 && (
            <Card padding="none" className="p-4 sm:p-6">
              <h2 className="font-display text-lg font-bold text-ink sm:text-xl">
                {t("Baina Boxes / Gift Boxes", "बैना बॉक्स / गिफ़्ट बॉक्स")}
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {bainaBoxes.map((box, i) => (
                  <div
                    key={`${box.name}-${i}`}
                    className="rounded-xl border border-cream-3 bg-white p-3.5 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-ink">{box.name}</p>
                        {box.contents && (
                          <p className="mt-1 text-xs text-ink-soft">{box.contents}</p>
                        )}
                      </div>
                      <span className="shrink-0 font-display text-sm font-bold text-maroon">
                        ₹{box.price.toLocaleString("en-IN")} / {box.sizeLabel || "½ kg"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* ── Live Counters & Services (if offered) ─────────────── */}
          {counters.length > 0 && (
            <Card padding="none" className="p-4 sm:p-6">
              <h2 className="font-display text-lg font-bold text-ink sm:text-xl">
                {t("Live Counters & Services", "लाइव काउंटर और सेवाएं")}
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {counters.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-cream-3 bg-white p-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xl text-maroon"><LineIcon name={c.icon} /></span>
                        <span className="text-sm font-semibold text-ink">
                          {lang === "hi" ? c.nameHi : c.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-maroon">
                        ₹{c.price.toLocaleString("en-IN")}
                        {c.perPlate ? ` / ${t("plate", "प्लेट")}` : ""}
                      </span>
                    </div>
                    {/* The caterer's own spread on this counter. */}
                    {c.items.length > 0 && (
                      <ul className="mt-2.5 flex flex-wrap gap-1.5 border-t border-cream-3 pt-2.5">
                        {c.items.map((item) => (
                          <li
                            key={item.name}
                            className="rounded-full border border-cream-3 bg-cream/40 px-2.5 py-1 text-[11px] text-ink"
                          >
                            {lang === "hi" ? item.nameHi : item.name}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* ── Sticky Bottom Action Bar ────────────────────────────── */}
        {/* Phones: rides above the tab bar (it sat underneath it). */}
        <div
          ref={dockRef}
          className="fixed inset-x-0 bottom-[calc(var(--tab-bar-h)+var(--safe-bottom))] z-40 border-t border-maroon/10 bg-white/95 p-3.5 shadow-pop-up backdrop-blur-md lg:bottom-0"
        >
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
            <div>
              {ctaPrice ? (
                <>
                  <p className="text-xs text-ink-soft">{ctaPrice.label}</p>
                  <p className="font-display text-lg font-bold text-maroon">
                    ₹{ctaPrice.amount.toLocaleString("en-IN")}
                    <span className="text-xs font-normal text-ink-soft"> / {t("plate", "प्लेट")}</span>
                  </p>
                </>
              ) : (
                <p className="text-sm font-semibold text-ink-soft">
                  {t("Price on enquiry", "कीमत पूछताछ पर")}
                </p>
              )}
            </div>

            <Button href={bookHref} variant="primary" size="lg" className="px-6">
              {bookText}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
