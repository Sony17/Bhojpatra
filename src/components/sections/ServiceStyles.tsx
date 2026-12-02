"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useLang } from "@/lib/i18n";
import { TileIntro, Glyph, type TileIcon } from "@/components/sections/TileRow";
import { CuratedEnquiryPopup } from "@/components/sections/CuratedEnquiry";

/**
 * Home "Section 10" — Food Service Styles.
 *
 * Six serving formats (photo, icon badge on the seam, name, one-line pitch),
 * then a strip of reassurances ending in a "Get a Customized Quote" CTA that
 * opens the curated enquiry popup. Desktop shows all six in a row; phones
 * scroll them sideways.
 */

type Style = { id: string; en: string; hi: string; subEn: string; subHi: string; icon: TileIcon; image: string; href: string; focus?: string };

const STYLES: Style[] = [
  { id: "buffet", en: "Buffet Service", hi: "बुफ़े सर्विस", subEn: "A wide variety with something for everyone.", subHi: "हर किसी के लिए ढेर सारी वैरायटी।", icon: "cloche", image: "/hero-slides/catering-copper.jpg", focus: "object-[78%_30%]", href: "/vendors?category=full-catering" },
  { id: "plated", en: "Plated Service", hi: "प्लेटेड सर्विस", subEn: "A premium, elegant dining experience.", subHi: "एक प्रीमियम, शानदार डाइनिंग अनुभव।", icon: "cutlery", image: "/hero-slides/table-service.jpg", focus: "object-[72%_35%]", href: "/vendors?category=full-catering" },
  { id: "thali", en: "Thali Service", hi: "थाली सर्विस", subEn: "Traditional, wholesome and full of flavour.", subHi: "पारंपरिक, पौष्टिक और स्वाद से भरपूर।", icon: "bowl", image: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=full-catering" },
  { id: "live", en: "Live Stations", hi: "लाइव स्टेशन", subEn: "Freshly prepared dishes right at your event.", subHi: "आपके इवेंट पर ही ताज़ा बने पकवान।", icon: "chef", image: "/hero-slides/m-live-counters.jpg", focus: "object-[50%_30%]", href: "/vendors?category=live-stall" },
  { id: "stalls", en: "Food Stalls", hi: "फ़ूड स्टॉल", subEn: "Curated counters for a fun, festive vibe.", subHi: "मज़ेदार, त्योहारी माहौल के लिए चुने हुए काउंटर।", icon: "store", image: "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=800&q=75", href: "/vendors?category=single-stall" },
  { id: "custom", en: "Customized Menu", hi: "कस्टमाइज़्ड मेन्यू", subEn: "Create a menu that's uniquely yours.", subHi: "अपनी पसंद का मेन्यू बनाइए।", icon: "sliders", image: "/hero-slides/corporate-buffet.jpg", focus: "object-[80%_35%]", href: "/book" },
];

const PERKS: { icon: TileIcon; en: string; hi: string }[] = [
  { icon: "cloche", en: "Multiple Service Options", hi: "कई सर्विस विकल्प" },
  { icon: "award", en: "Menu Customization", hi: "मेन्यू कस्टमाइज़ेशन" },
  { icon: "people", en: "Suitable for All Event Sizes", hi: "हर साइज़ के इवेंट के लिए" },
  { icon: "leaf", en: "Veg & Non-Veg Options", hi: "वेज और नॉन-वेज विकल्प" },
  { icon: "gem", en: "Premium Presentation", hi: "प्रीमियम प्रेज़ेंटेशन" },
];

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon";

export default function ServiceStyles() {
  const { lang, t } = useLang();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const pick = (en: string, hi: string) => (lang === "hi" ? hi : en);

  return (
    <section id="service-styles" className="relative mx-auto max-w-7xl overflow-hidden px-5 py-12 sm:px-8 sm:py-16">

      <div className="relative">
        <TileIntro
          eyebrow={t("Food service styles", "फ़ूड सर्विस स्टाइल")}
          title={
            <>
              <span className="sm:hidden">{t("Choose Your Service Style", "अपना सर्विस स्टाइल चुनें")}</span>
              <span className="hidden sm:inline">{t("Choose Your Preferred Food Service Style", "अपना पसंदीदा फ़ूड सर्विस स्टाइल चुनें")}</span>
            </>
          }
          subtitle={t(
            "Flexible catering formats for every kind of celebration — traditional, modern or fully customized.",
            "हर तरह के जश्न के लिए लचीले कैटरिंग फ़ॉर्मैट — पारंपरिक, मॉडर्न या पूरी तरह कस्टमाइज़्ड।",
          )}
        />
      </div>

      <ul className="-mx-5 mt-6 flex snap-x snap-mandatory gap-2 overflow-x-auto sm:gap-3 scroll-px-5 px-5 pb-4 pt-1 [scrollbar-width:none] sm:-mx-8 sm:mt-10 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-6 lg:gap-4 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        {STYLES.map((s) => (
          <li key={s.id} className="w-[29vw] max-w-[14rem] shrink-0 snap-start sm:w-[28vw] lg:w-auto lg:max-w-none">
            <Link
              href={s.href}
              className={`group grid aspect-[2/3] grid-rows-[3fr_2fr] overflow-hidden rounded-[18px] sm:flex sm:aspect-auto sm:h-full sm:flex-col bg-white shadow-[0_2px_6px_rgba(0,0,0,0.04),0_18px_32px_-22px_rgba(0,0,0,0.45)] ring-1 ring-cream transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_4px_10px_rgba(0,0,0,0.06),0_26px_40px_-24px_rgba(185,32,37,0.45)] ${ring}`}
            >
              <span className="relative block w-full overflow-hidden bg-cream sm:aspect-[4/3]">
                <Image
                  src={s.image}
                  alt=""
                  fill
                  sizes="(min-width:1024px) 220px, 44vw"
                  className={`object-cover ${s.focus ?? ""} transition-transform duration-500 group-hover:scale-[1.05]`}
                />
              </span>
              <span className="relative flex min-h-0 flex-1 flex-col items-center px-1 pb-1.5 pt-[18px] text-center sm:px-3 sm:pb-4 sm:pt-8">
                <span className="absolute -top-4 left-1/2 grid h-8 w-8 -translate-x-1/2 sm:-top-6 sm:h-12 sm:w-12 place-items-center rounded-full bg-white text-maroon shadow-[0_6px_14px_-6px_rgba(0,0,0,0.35)] ring-1 ring-cream sm:h-14 sm:w-14">
                  <Glyph name={s.icon} className="h-4 w-4 sm:h-7 sm:w-7" />
                </span>
                <span className="font-display text-[13px] leading-tight text-maroon sm:text-[21px]">{pick(s.en, s.hi)}</span>
                <span className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug text-black/70 sm:mt-1 sm:line-clamp-none sm:text-[13px]">{pick(s.subEn, s.subHi)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {/* Reassurance strip + quote CTA */}
      <div className="mt-6 flex flex-col items-center gap-5 sm:mt-8 lg:flex-row lg:justify-between lg:gap-4">
        <ul className="grid w-full grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-3 lg:flex lg:flex-1 lg:items-center lg:gap-0">
          {PERKS.map((p, i) => (
            <li
              key={p.icon}
              className={`flex items-center gap-2.5 lg:flex-1 lg:justify-center lg:px-3 ${i > 0 ? "lg:border-l lg:border-cream" : ""}`}
            >
              <Glyph name={p.icon} className="h-7 w-7 shrink-0 text-maroon sm:h-9 sm:w-9" />
              <span className="text-[12.5px] font-semibold leading-tight text-black sm:text-[14px]">{pick(p.en, p.hi)}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setEnquiryOpen(true)}
          className={`inline-flex shrink-0 items-center gap-2 rounded-full bg-maroon px-6 py-3 text-[15px] font-semibold text-white shadow-[0_12px_24px_-12px_rgba(185,32,37,0.8)] transition-transform hover:-translate-y-0.5 sm:text-[16px] ${ring}`}
        >
          {t("Get a Customized Quote", "कस्टमाइज़्ड कोटेशन पाएं")}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <CuratedEnquiryPopup open={enquiryOpen} onClose={() => setEnquiryOpen(false)} />
    </section>
  );
}
