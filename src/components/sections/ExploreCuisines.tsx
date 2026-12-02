"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { Button } from "@/components/ui";
import { useLang } from "@/lib/i18n";
import { TileIntro, Glyph, type TileIcon } from "@/components/sections/TileRow";

/**
 * Home "Section 9" — Explore by Cuisine.
 *
 * One row of cuisine cards (photo, an icon badge on the seam, name and a
 * one-line flavour) that scrolls sideways; desktop adds prev/next arrows.
 * Each card opens /vendors filtered by that cuisine.
 */

type Cuisine = { id: string; en: string; hi: string; subEn: string; subHi: string; icon: TileIcon; image: string; cuisine: string };


const CUISINES: Cuisine[] = [
  { id: "awadhi", en: "Awadhi", hi: "अवधी", subEn: "The taste of Lucknow", subHi: "लखनऊ का स्वाद", icon: "dome", image: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=75", cuisine: "Awadhi" },
  { id: "north", en: "North Indian", hi: "नॉर्थ इंडियन", subEn: "Classic & flavourful", subHi: "क्लासिक और ज़ायकेदार", icon: "cloche", image: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=75", cuisine: "North Indian" },
  { id: "south", en: "South Indian", hi: "साउथ इंडियन", subEn: "Authentic & wholesome", subHi: "असली और पौष्टिक", icon: "leaf", image: "https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=800&q=75", cuisine: "South Indian" },
  { id: "chinese", en: "Chinese", hi: "चाइनीज़", subEn: "Indo-Chinese favourites", subHi: "इंडो-चाइनीज़ पसंदीदा", icon: "noodles", image: "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=75", cuisine: "Chinese" },
  { id: "italian", en: "Italian", hi: "इटैलियन", subEn: "Global comfort food", subHi: "दुनिया भर का पसंदीदा", icon: "chef", image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=75", cuisine: "Italian" },
  { id: "continental", en: "Continental", hi: "कॉन्टिनेंटल", subEn: "Elegant & versatile", subHi: "शानदार और बहुमुखी", icon: "cutlery", image: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=75", cuisine: "Continental" },
  { id: "street", en: "Street Food", hi: "स्ट्रीट फ़ूड", subEn: "Popular chaat & snacks", subHi: "चाट और स्नैक्स", icon: "store", image: "https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=800&q=75", cuisine: "Street Food" },
  { id: "desserts", en: "Desserts", hi: "डेज़र्ट", subEn: "Cakes, sweets & more", subHi: "केक, मिठाई और बहुत कुछ", icon: "cake", image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=75", cuisine: "Desserts" },
  { id: "mughlai", en: "Mughlai", hi: "मुग़लई", subEn: "Rich and royal flavours", subHi: "शाही और लज़ीज़ स्वाद", icon: "columns", image: "https://images.unsplash.com/photo-1606471191009-63994c53433b?auto=format&fit=crop&w=800&q=75", cuisine: "Mughlai" },
  { id: "rajasthani", en: "Rajasthani", hi: "राजस्थानी", subEn: "Traditional regional delicacies", subHi: "पारंपरिक क्षेत्रीय पकवान", icon: "fort", image: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=75", cuisine: "Rajasthani" },
  { id: "gujarati", en: "Gujarati", hi: "गुजराती", subEn: "Authentic regional favourites", subHi: "असली क्षेत्रीय पसंदीदा", icon: "mithai", image: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=75", cuisine: "Gujarati" },
  { id: "asian", en: "Asian", hi: "एशियन", subEn: "Flavours from across Asia", subHi: "पूरे एशिया के स्वाद", icon: "bowl", image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=75", cuisine: "Asian" },
];

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon";

export default function ExploreCuisines() {
  const { lang, t } = useLang();
  const track = useRef<HTMLUListElement>(null);

  const nudge = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section id="cuisines" className="relative mx-auto max-w-7xl overflow-hidden px-5 py-12 sm:px-8 sm:py-16">

      <div className="relative">
        <TileIntro
          eyebrow={t("Explore by cuisine", "कुज़ीन से खोजें")}
          title={t("A Cuisine for Every Celebration", "हर जश्न के लिए एक कुज़ीन")}
          subtitle={t(
            "From traditional Awadhi delicacies to popular global flavours — choose the cuisine that fits your occasion.",
            "पारंपरिक अवधी पकवानों से लेकर दुनिया भर के स्वाद तक — अपने मौके के लिए सही कुज़ीन चुनें।",
          )}
          viewAll={{ href: "/vendors", label: t("View all", "सभी देखें") }}
        />
      </div>

      <div className="relative mt-6 sm:mt-10 lg:px-12">
        <ArrowButton dir={-1} onClick={() => nudge(-1)} label={t("Previous cuisines", "पिछले कुज़ीन")} />
        <ul
          ref={track}
          className="-mx-5 flex snap-x snap-mandatory gap-2 overflow-x-auto sm:gap-3 scroll-px-5 px-5 pb-4 pt-1 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:scroll-px-0 lg:gap-4 lg:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {CUISINES.map((c) => (
            <li key={c.id} className="w-[29vw] max-w-[13rem] shrink-0 snap-start sm:w-[26vw] lg:w-[calc((100%-3*1rem)/4)] lg:max-w-none xl:w-[calc((100%-5*1rem)/6)]">
              <Link
                href={`/vendors?cuisine=${encodeURIComponent(c.cuisine)}`}
                className={`group grid aspect-[2/3] grid-rows-[3fr_2fr] overflow-hidden rounded-[18px] sm:flex sm:aspect-auto sm:h-full sm:flex-col bg-white shadow-[0_2px_6px_rgba(0,0,0,0.04),0_18px_32px_-22px_rgba(0,0,0,0.45)] ring-1 ring-cream transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_4px_10px_rgba(0,0,0,0.06),0_26px_40px_-24px_rgba(185,32,37,0.45)] ${ring}`}
              >
                <span className="relative block w-full overflow-hidden bg-cream sm:aspect-[4/3]">
                  <Image
                    src={c.image}
                    alt=""
                    fill
                    sizes="(min-width:1280px) 200px, (min-width:1024px) 240px, 40vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                </span>
                <span className="relative flex min-h-0 flex-1 flex-col items-center px-1 pb-1.5 pt-[18px] text-center sm:px-2 sm:pb-4 sm:pt-8">
                  <span className="absolute -top-4 left-1/2 grid h-8 w-8 -translate-x-1/2 sm:-top-6 sm:h-12 sm:w-12 place-items-center rounded-full bg-white text-maroon shadow-[0_6px_14px_-6px_rgba(0,0,0,0.35)] ring-1 ring-cream sm:h-14 sm:w-14">
                    <Glyph name={c.icon} className="h-4 w-4 sm:h-7 sm:w-7" />
                  </span>
                  <span className="font-display text-[13px] leading-tight text-maroon sm:text-[21px]">{lang === "hi" ? c.hi : c.en}</span>
                  <span className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug text-black/70 sm:mt-1 sm:line-clamp-none sm:text-[13px]">{lang === "hi" ? c.subHi : c.subEn}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <ArrowButton dir={1} onClick={() => nudge(1)} label={t("More cuisines", "और कुज़ीन")} />
      </div>

      <div className="mt-6 hidden justify-center sm:mt-8 sm:flex">
        <Button href="/vendors" variant="secondary" rightIcon={<Arrow />}>
          {t("View All Cuisines", "सभी कुज़ीन देखें")}
        </Button>
      </div>
    </section>
  );
}

function ArrowButton({ dir, onClick, label }: { dir: 1 | -1; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`absolute top-[38%] z-10 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white text-maroon shadow-[0_8px_20px_-10px_rgba(0,0,0,0.45)] ring-1 ring-cream transition-colors hover:bg-maroon hover:text-white lg:grid ${
        dir < 0 ? "left-0" : "right-0"
      } ${ring}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} className="h-5 w-5" aria-hidden="true">
        <path d={dir < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
