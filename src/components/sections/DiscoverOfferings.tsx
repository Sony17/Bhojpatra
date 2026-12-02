"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import { TileIntro, Glyph, type TileIcon } from "@/components/sections/TileRow";

/**
 * Home "Section 8" — Discover Food, Brands & Experiences.
 *
 * Three deliberately separate groups, each with its own listing page:
 * - Food Brands: catering businesses and restaurant partners (→ full catering)
 * - Food Experiences: individual offerings — counters, stalls, drinks, desserts (→ single stalls)
 * - Baina & Gifts: products to browse, customise and buy (→ /baina-box)
 *
 * Desktop (lg+): the tab bar picks a group; its tiles fill one row ending in a
 * View All card for that group's listing.
 * Phones/tablets: the three groups are cards in a swipe row; a tab scrolls to
 * its card and swiping updates the selected tab.
 */

type GroupId = "brands" | "experiences" | "gifts";
type Item = { id: string; en: string; hi: string; sub: string; subHi: string; icon: TileIcon; href: string; image: string;
  /** object-position crop, so tiles that share a photo show different parts. */
  focus?: string };


const ITEMS: Record<GroupId, Item[]> = {
  brands: [
    { id: "multi", en: "Multi-Brand Caterers", hi: "मल्टी-ब्रांड कैटरर्स", sub: "A curated selection of trusted catering brands.", subHi: "भरोसेमंद कैटरिंग ब्रांड का चुनिंदा संग्रह।", icon: "cloche", image: "https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=full-catering&q=Multi" },
    { id: "speciality", en: "Speciality Caterers", hi: "स्पेशलिटी कैटरर्स", sub: "Masters of one cuisine, from Awadhi to South Indian.", subHi: "एक व्यंजन के उस्ताद — अवधी से साउथ इंडियन तक।", icon: "award", image: "https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=full-catering&q=Speciality" },
    { id: "restaurant", en: "Restaurant Partners", hi: "रेस्टोरेंट पार्टनर", sub: "Your favourite restaurants, catering your event.", subHi: "आपके पसंदीदा रेस्टोरेंट, आपके आयोजन में।", icon: "cutlery", image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=full-catering&q=Restaurant" },
    { id: "catering", en: "Catering Brands", hi: "कैटरिंग ब्रांड", sub: "Full-service teams for menus, setup and service.", subHi: "मेन्यू, सेटअप और सर्विस के लिए पूरी टीम।", icon: "chef", image: "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=full-catering" },
  ],
  experiences: [
    { id: "live", en: "Live Food Counters", hi: "लाइव फ़ूड काउंटर", sub: "Freshly prepared dishes at your event.", subHi: "आपके आयोजन में ताज़ा बने व्यंजन।", icon: "store", image: "/hero-slides/m-live-counters.jpg", href: "/vendors?category=live-stall" },
    { id: "chaat", en: "Chaat Stalls", hi: "चाट स्टॉल", sub: "Popular chaat and street-style favourites.", subHi: "लोकप्रिय चाट और स्ट्रीट-स्टाइल पसंदीदा।", icon: "cart", image: "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=single-stall&q=Chaat" },
    { id: "chinese", en: "Chinese Stalls", hi: "चाइनीज़ स्टॉल", sub: "Indo-Chinese favourites for every gathering.", subHi: "हर महफ़िल के लिए इंडो-चाइनीज़ पसंदीदा।", icon: "bowl", image: "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=single-stall&q=Chinese" },
    { id: "sweet", en: "Sweet Stalls", hi: "स्वीट स्टॉल", sub: "Traditional and premium sweets.", subHi: "पारंपरिक और प्रीमियम मिठाइयाँ।", icon: "mithai", image: "/services/baina.jpg", focus: "scale-[1.6] origin-[45%_60%]", href: "/vendors?category=single-stall&q=Sweet" },
    { id: "bev", en: "Beverages & Mocktails", hi: "बेवरेज और मॉकटेल", sub: "Mocktails, juices, tea and welcome drinks.", subHi: "मॉकटेल, जूस, चाय और वेलकम ड्रिंक।", icon: "glass", image: "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=single-stall&q=Beverage" },
    { id: "cakes", en: "Cakes & Desserts", hi: "केक और डेज़र्ट", sub: "Cakes, desserts and signature treats.", subHi: "केक, डेज़र्ट और खास मिठास।", icon: "cake", image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=single-stall&q=Dessert" },
  ],
  gifts: [
    { id: "baina", en: "Baina Sets", hi: "बैना सेट", sub: "Traditional Baina, packed for the occasion.", subHi: "मौके के लिए सजा पारंपरिक बैना।", icon: "gift", image: "/hero-slides/baina-box.jpg", focus: "object-[80%_55%] scale-[1.3] origin-[50%_30%]", href: "/baina-box" },
    { id: "dry", en: "Dry Fruits", hi: "ड्राई फ्रूट्स", sub: "Premium dry fruits in festive boxes.", subHi: "त्योहारी डिब्बों में प्रीमियम ड्राई फ्रूट्स।", icon: "nuts", image: "/services/baina.jpg", focus: "scale-[2] origin-[38%_8%]", href: "/baina-box" },
    { id: "mithai", en: "Sweets & Mithai", hi: "मिठाई", sub: "Classic mithai from trusted sweet makers.", subHi: "भरोसेमंद हलवाइयों की क्लासिक मिठाई।", icon: "mithai", image: "/services/baina.jpg", focus: "scale-[1.9] origin-[42%_72%]", href: "/baina-box" },
    { id: "hampers", en: "Gift Hampers", hi: "गिफ्ट हैम्पर", sub: "Curated hampers you can customise.", subHi: "अपनी पसंद से सजाए जाने वाले हैम्पर।", icon: "gift", image: "/landing/gif_hero.jpg", focus: "object-center", href: "/baina-box" },
    { id: "wedding", en: "Wedding Gifts", hi: "शादी के उपहार", sub: "Return gifts and shagun for the big day.", subHi: "बड़े दिन के लिए रिटर्न गिफ्ट और शगुन।", icon: "rings", image: "/hero-slides/m-baina-gifts.jpg", focus: "object-[50%_8%]", href: "/baina-box" },
    { id: "corporate", en: "Corporate Gifts", hi: "कॉर्पोरेट उपहार", sub: "Branded gifting for teams and clients.", subHi: "टीम और क्लाइंट के लिए ब्रांडेड उपहार।", icon: "briefcase", image: "/landing/gif_hero.jpg", focus: "scale-[1.9] origin-[62%_28%]", href: "/baina-box" },
  ],
};

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon";
const card =
  "shadow-[0_2px_6px_rgba(0,0,0,0.04),0_18px_32px_-22px_rgba(0,0,0,0.45)] ring-1 ring-cream transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_4px_10px_rgba(0,0,0,0.06),0_26px_40px_-24px_rgba(185,32,37,0.45)]";

export default function DiscoverOfferings() {
  const { lang, t } = useLang();
  const [active, setActive] = useState<GroupId>("brands");
  const rowRef = useRef<HTMLUListElement>(null);

  const groups: { id: GroupId; icon: TileIcon; title: string; short: string; listing: { href: string; label: string } }[] = [
    { id: "brands", icon: "chef", title: t("Food Brands", "फ़ूड ब्रांड"), short: t("Brands", "ब्रांड"), listing: { href: "/vendors?category=full-catering", label: t("Food Brands", "फ़ूड ब्रांड") } },
    { id: "experiences", icon: "cutlery", title: t("Food Experiences", "फ़ूड एक्सपीरियंस"), short: t("Experiences", "एक्सपीरियंस"), listing: { href: "/vendors?category=single-stall", label: t("Food Experiences", "फ़ूड एक्सपीरियंस") } },
    { id: "gifts", icon: "gift", title: t("Baina & Gifts", "बैना और उपहार"), short: t("Gifts", "उपहार"), listing: { href: "/baina-box", label: t("Baina & Gifts", "बैना और उपहार") } },
  ];
  const group = groups.find((g) => g.id === active)!;
  const items = ITEMS[active];
  const name = (i: Item) => (lang === "hi" ? i.hi : i.en);
  const cardsRef = useRef<HTMLDivElement>(null);

  const desc: Record<GroupId, string> = {
    brands: t("Verified caterers, multi-cuisine menus and restaurant partners.", "वेरिफाइड कैटरर्स, मल्टी-कुज़ीन मेन्यू और रेस्टोरेंट पार्टनर।"),
    experiences: t("Live counters, stalls, beverages and desserts for every celebration.", "हर जश्न के लिए लाइव काउंटर, स्टॉल, बेवरेज और डेज़र्ट।"),
    gifts: t("Traditional Baina, dry fruits, sweets and gift hampers to customise and buy.", "पारंपरिक बैना, ड्राई फ्रूट्स, मिठाई और गिफ्ट हैम्पर — अपनी पसंद से।"),
  };
  const cta: Record<GroupId, string> = {
    brands: t("Explore Caterers", "कैटरर्स देखें"),
    experiences: t("Explore Experiences", "एक्सपीरियंस देखें"),
    gifts: t("Shop Baina & Gifts", "बैना और उपहार देखें"),
  };

  const pick = (id: GroupId) => {
    setActive(id);
    // Desktop: a new group starts at its first tile.
    rowRef.current?.scrollTo({ left: 0 });
    // Phones: swipe the card row to that group's card.
    const box = cardsRef.current;
    const el = box?.querySelector<HTMLElement>(`[data-group="${id}"]`);
    if (box && el && box.offsetParent !== null) {
      box.scrollTo({ left: el.offsetLeft - box.offsetLeft - 20, behavior: "smooth" });
    }
  };

  // Phones: the card nearest the left edge after a swipe becomes the active tab.
  const onCardsScroll = () => {
    const box = cardsRef.current;
    if (!box) return;
    const cards = Array.from(box.querySelectorAll<HTMLElement>("[data-group]"));
    let best = cards[0];
    for (const c of cards) {
      if (Math.abs(c.offsetLeft - box.offsetLeft - 20 - box.scrollLeft) < Math.abs(best.offsetLeft - box.offsetLeft - 20 - box.scrollLeft)) best = c;
    }
    const id = best?.dataset.group as GroupId | undefined;
    if (id && id !== active) setActive(id);
  };

  return (
    <section id="services" className="relative mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <TileIntro
        eyebrow={t("Explore our offerings", "हमारी पेशकश देखें")}
        title={t("Discover Food, Brands & Experiences", "फ़ूड, ब्रांड और एक्सपीरियंस खोजें")}
        subtitle={t(
          "From trusted caterers and exciting food counters to traditional Baina and gifts — find everything for your celebration.",
          "भरोसेमंद कैटरर्स और लाइव काउंटर से लेकर पारंपरिक बैना और उपहार तक — आपके जश्न की हर चीज़।",
        )}
      />

      <div role="tablist" aria-label={t("Offering groups", "पेशकश के समूह")} className="mx-auto mt-6 grid max-w-3xl grid-cols-[1fr_1.35fr_1fr] gap-0.5 sm:grid-cols-3 sm:gap-1 rounded-full bg-white p-1 shadow-[0_10px_28px_-18px_rgba(0,0,0,0.45)] ring-1 ring-cream sm:mt-8">
        {groups.map((g) => {
          const on = g.id === active;
          return (
            <button
              key={g.id}
              type="button"
              role="tab"
              id={`offer-tab-${g.id}`}
              aria-selected={on}
              aria-controls="offer-row"
              onClick={() => pick(g.id)}
              className={`relative flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-full px-1.5 py-2.5 text-[12px] font-semibold transition-colors sm:gap-2.5 sm:px-4 sm:py-3 sm:text-[16px] ${ring} ${
                on ? "bg-maroon text-white shadow-[0_8px_18px_-10px_rgba(185,32,37,0.8)]" : "text-black hover:text-maroon"
              }`}
            >
              <Glyph name={g.icon} className={`h-3.5 w-3.5 shrink-0 sm:h-6 sm:w-6 ${on ? "text-white" : "text-maroon"}`} />
              <span className="sm:hidden">{g.short}</span>
              <span className="hidden truncate sm:inline">{g.title}</span>
              {on && <span aria-hidden className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-maroon" />}
            </button>
          );
        })}
      </div>

      {/* Phones & tablets: the three group cards in a sideways swipe row. */}
      <div
        ref={cardsRef}
        onScroll={onCardsScroll}
        className="-mx-5 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-5 pt-1 [scrollbar-width:none] sm:-mx-8 sm:mt-8 sm:scroll-px-8 sm:px-8 lg:hidden [&::-webkit-scrollbar]:hidden"
      >
        {groups.map((g) => (
          <article
            key={g.id}
            data-group={g.id}
            aria-label={g.title}
            className={`flex w-[86vw] max-w-[26rem] shrink-0 snap-start flex-col rounded-[20px] bg-white p-4 shadow-[0_2px_6px_rgba(0,0,0,0.04),0_18px_32px_-24px_rgba(0,0,0,0.45)] ring-1 transition-shadow ${g.id === active ? "ring-maroon/40" : "ring-cream"}`}
          >
            <header className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[rgba(240,208,158,0.35)] text-maroon">
                <Glyph name={g.icon} className="h-7 w-7" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[22px] leading-tight text-maroon">{g.title}</h3>
                <p className="mt-0.5 text-[13px] leading-snug text-black/70">{desc[g.id]}</p>
              </div>
            </header>

            {g.id === "brands" ? (
              <>
                <div className="relative mt-4 aspect-[16/9] overflow-hidden rounded-2xl bg-cream">
                  <Image src="/hero-slides/m-chef-buffet.jpg" alt="" fill sizes="86vw" className="object-cover" />
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-2">
                  {ITEMS.brands.map((i) => (
                    <li key={i.id}>
                      <Link
                        href={i.href}
                        className={`flex h-full items-center gap-2 rounded-xl bg-[rgba(240,208,158,0.18)] px-2.5 py-2 ring-1 ring-cream transition-colors hover:ring-maroon ${ring}`}
                      >
                        <Glyph name={i.icon} className="h-5 w-5 shrink-0 text-maroon" />
                        <span className="text-[12.5px] font-semibold leading-tight text-black">{name(i)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <ul className="mt-4 grid grid-cols-3 gap-2">
                {ITEMS[g.id].map((i) => (
                  <li key={i.id}>
                    <Link
                      href={i.href}
                      className={`grid aspect-[4/5] grid-rows-[3fr_2fr] overflow-hidden rounded-[14px] bg-white shadow-[0_6px_16px_-12px_rgba(0,0,0,0.45)] ring-1 ring-cream ${ring}`}
                    >
                      <span className="relative block w-full overflow-hidden bg-cream">
                        <Image src={i.image} alt="" fill sizes="28vw" className={`object-cover ${i.focus ?? ""}`} />
                      </span>
                      <span className="relative flex min-h-0 flex-col items-center justify-center px-1 pb-1 pt-3.5 text-center">
                        <span className="absolute -top-3.5 left-1/2 grid h-7 w-7 -translate-x-1/2 place-items-center rounded-full bg-white text-maroon shadow-[0_4px_10px_-4px_rgba(0,0,0,0.35)] ring-1 ring-cream">
                          <Glyph name={i.icon} className="h-4 w-4" />
                        </span>
                        <span className="text-[11px] font-semibold leading-tight text-black">{name(i)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-auto flex justify-center pt-4">
              <Link
                href={g.listing.href}
                className={`inline-flex items-center gap-2 rounded-full border border-maroon px-5 py-2 text-[14px] font-semibold text-maroon transition-colors hover:bg-maroon hover:text-white ${ring}`}
              >
                {cta[g.id]}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
          </article>
        ))}
      </div>

      {/* Desktop: the active group's tiles in one row, then a narrower View All. */}
      <ul
        ref={rowRef}
        id="offer-row"
        role="tabpanel"
        aria-labelledby={`offer-tab-${active}`}
        style={{ ["--n" as string]: items.length }}
        className="mt-9 hidden gap-4 lg:grid lg:grid-cols-[repeat(var(--n),minmax(0,1fr))_minmax(0,0.62fr)]"
      >
        {items.map((i) => (
          <li key={i.id}>
            <Link href={i.href} className={`group flex h-full flex-col overflow-hidden rounded-[18px] bg-white ${card} ${ring}`}>
              <span className="relative block aspect-[4/3] w-full overflow-hidden bg-cream">
                <Image
                  src={i.image}
                  alt=""
                  fill
                  sizes="(min-width:1024px) 200px, 64vw"
                  className={`object-cover ${i.focus ?? "transition-transform duration-500 group-hover:scale-[1.05]"}`}
                />
              </span>
              <span className="relative flex flex-1 flex-col px-3.5 pb-4 pt-7 lg:px-3 xl:px-4">
                <span className="absolute -top-6 left-3.5 grid h-12 w-12 place-items-center rounded-full bg-white text-maroon shadow-[0_6px_14px_-6px_rgba(0,0,0,0.4)] lg:left-3 xl:left-4">
                  <Glyph name={i.icon} className="h-6 w-6" />
                </span>
                <span className="text-[16px] font-bold leading-tight text-maroon lg:text-[15px] xl:text-[17px]">{lang === "hi" ? i.hi : i.en}</span>
                <span className="mt-1 text-[12.5px] leading-snug text-black/70 xl:text-[13px]">{lang === "hi" ? i.subHi : i.sub}</span>
              </span>
            </Link>
          </li>
        ))}
        <li>
          <Link
            href={group.listing.href}
            className={`group flex h-full min-h-[14rem] flex-col items-center justify-center gap-3 rounded-[18px] border border-cream bg-white px-3 text-center text-[15px] font-semibold leading-snug text-maroon transition-colors hover:border-maroon xl:text-[16px] ${ring}`}
          >
            <Glyph name="grid" className="h-8 w-8" />
            <span>
              {t("View All", "सभी देखें")}
              <br />
              {group.listing.label}
            </span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-5 w-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </li>
      </ul>
    </section>
  );
}
