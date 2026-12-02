"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { useLang } from "@/lib/i18n";
import { PopularSearches } from "@/components/sections/Hero";

const ESSENTIALS_HREF = "/event-essentials";

/** How many services the phone row shows before "All services". */
const PHONE_COUNT = 3;

/** Single source of every Bhojpatra service, in display order. The home
 * section shows the first few on phones; /services lists them all, so a new
 * service added here appears in both. */
export type Service = {
  id: string;
  href: string;
  img: string;
  alt: string;
  title: string;
  text: string;
  /** Action label for the card's call to action ("Find Venues"). */
  cta: string;
  icon: ReactNode;
};

export function useServices(): Service[] {
  const { t } = useLang();
  return [
    {
      id: "catering",
      href: "/vendors",
      img: "/services/catering.jpg",
      alt: t("A lit buffet counter in front of a decorated mandap", "सजे मंडप के सामने रोशन बुफे काउंटर"),
      title: t("Catering", "कैटरिंग"),
      text: t(
        "Caterers, buffet packages and live food experiences",
        "कैटरर्स, बुफे पैकेज और लाइव फ़ूड अनुभव",
      ),
      cta: t("Explore Catering", "कैटरिंग देखें"),
      icon: <ClocheIcon />,
    },
    {
      id: "venues",
      href: "/venues",
      img: "/services/venue-peepals-retreat.jpg",
      alt: t("The Peepal's Retreat venue lit up for an evening event", "शाम के इवेंट के लिए सजा द पीपल्स रिट्रीट वेन्यू"),
      title: t("Venues", "वेन्यू"),
      text: t(
        "Banquets, lawns, resorts and event spaces",
        "बैंक्वेट, लॉन, रिसॉर्ट और इवेंट स्पेस",
      ),
      cta: t("Find Venues", "वेन्यू खोजें"),
      icon: <BuildingIcon />,
    },
    {
      id: "baina",
      href: "/baina-box",
      img: "/services/baina.jpg",
      alt: t("A Baina box of sweets and dry fruits", "मिठाई और मेवे का बैना बॉक्स"),
      title: t("Baina & Gifts", "बैना और गिफ्ट"),
      text: t(
        "Traditional gifts, hampers and sweets",
        "पारंपरिक उपहार, हैम्पर और मिठाइयाँ",
      ),
      cta: t("Shop Gifts", "गिफ्ट खरीदें"),
      icon: <GiftIcon />,
    },
    {
      id: "essentials",
      href: ESSENTIALS_HREF,
      img: "/gallery/event-3.jpg",
      alt: t("Lit buffet counters with decor at an evening event", "शाम के इवेंट में सजे हुए बुफे काउंटर"),
      title: t("Event Essentials", "इवेंट ज़रूरतें"),
      text: t(
        "Decor, entertainment and allied services",
        "सजावट, मनोरंजन और अन्य सेवाएं",
      ),
      cta: t("Explore Services", "सेवाएं देखें"),
      icon: <SparkleIcon />,
    },
  ];
}

/**
 * "Our Services" block: the service cards and a one-bar trust strip. Phones
 * show the first PHONE_COUNT services with "All services" → /services; tablet
 * and up show every service. Brand colours only; Ananda Neptouch 2 for the
 * section title, Open Sans for the rest.
 */
export default function ServiceCards() {
  const { t } = useLang();
  const services = useServices();

  const reasons = [
    { label: t("Verified Vendors", "सत्यापित वेंडर"), icon: <LaurelIcon /> },
    { label: t("Quality Assured", "गुणवत्ता की गारंटी"), icon: <ShieldIcon /> },
    { label: t("Transparent Pricing", "पारदर्शी कीमत"), icon: <RupeeIcon /> },
    { label: t("Dedicated Support", "समर्पित सहायता"), icon: <HeadsetIcon /> },
  ];

  return (
    <section className="home-services">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        {/* Heading: title + "More" on phones; centred title on tablet and up. */}
        <div className="flex items-end justify-between gap-3 sm:justify-center">
          <h2 className="font-display text-left text-[clamp(20px,6.6vw,28px)] leading-tight text-maroon sm:text-center sm:text-[44px]">
            {t("Everything you need for your celebration", "आपके उत्सव के लिए सब कुछ")}
          </h2>
          <Link
            href="/services"
            className="inline-flex shrink-0 items-center gap-1 pb-1 text-[13px] font-semibold text-maroon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon sm:hidden"
          >
            {t("More", "और देखें")}
            <ArrowIcon className="h-4 w-4" />
          </Link>
        </div>

        {/* Photo cards, name on the image. Phones: the first PHONE_COUNT in
            one row; tablet and up: every service. */}
        <ul className="mt-5 grid grid-cols-3 gap-2.5 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:mt-10 lg:grid-cols-4 lg:gap-5">
          {services.map((s, i) => (
            <li key={s.id} className={i >= PHONE_COUNT ? "hidden sm:block" : undefined}>
              <Link
                href={s.href}
                className="group relative block aspect-[3/4] overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon sm:aspect-[4/5] sm:rounded-2xl"
              >
                <Image
                  src={s.img}
                  alt={s.alt}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 33vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
                />
                <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-2.5 sm:p-5">
                  <span className="min-w-0 text-[12px] font-bold leading-tight text-white sm:text-xl">{s.title}</span>
                  <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-maroon transition-transform duration-300 group-hover:translate-x-0.5 sm:flex">
                    <ArrowIcon className="h-4 w-4" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {/* Phones only: the hero's Popular searches row lives here, next to
            the services its chips link to. Tablet/desktop keep it in the hero. */}
        <PopularSearches inHero={false} className="mt-4 sm:hidden" />

        {/* Trust line: four promises in one rounded box — 2×2 on phones,
            a single row from sm up. */}
        <ul className="relative z-10 mx-auto mt-5 grid w-full grid-cols-2 gap-x-3 gap-y-2.5 rounded-2xl border border-maroon/10 bg-white px-4 py-3 text-[11px] font-medium text-black/75 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.35)] sm:mt-8 sm:flex sm:w-fit sm:items-center sm:justify-center sm:gap-x-10 sm:rounded-full sm:px-10 sm:py-4 sm:text-sm">
          {reasons.map((r) => (
            <li key={r.label} className="flex items-center gap-1.5 sm:gap-2">
              <span className="text-maroon [&_svg]:h-3.5 [&_svg]:w-3.5 sm:[&_svg]:h-5 sm:[&_svg]:w-5">{r.icon}</span>
              {r.label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className={className} aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const ico = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function GiftIcon() {
  return (
    <svg {...ico} className="h-6 w-6">
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v8.5h14V12M12 8v12.5M12 8c-1.5-3-5-3.5-5-1.2C7 8 9 8 12 8Zm0 0c1.5-3 5-3.5 5-1.2C17 8 15 8 12 8Z" />
    </svg>
  );
}

function ClocheIcon() {
  return (
    <svg {...ico} className="h-6 w-6">
      <path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6M10 6h4" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg {...ico} className="h-6 w-6">
      <path d="M4 21V8h7v13M11 21V4h9v17M2.5 21h19M7 11h1M7 14h1M7 17h1M14 7h2M14 10h2M14 13h2M14 16h2" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg {...ico} className="h-6 w-6">
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5" />
    </svg>
  );
}

function RupeeIcon() {
  return (
    <svg {...ico} className="h-6 w-6">
      <path d="M7 5h10M7 9h10M10 5c3 0 5 1.5 5 4s-2 4-5 4H7l7 7" />
    </svg>
  );
}

function LaurelIcon() {
  return (
    <svg {...ico} className="h-6 w-6">
      <path d="M8 20c-3-2-4.5-5-4.5-8.5S5 5.5 7.5 4M16 20c3-2 4.5-5 4.5-8.5S19 5.5 16.5 4" />
      <path d="M4 9.5c1.2.2 2.2.9 2.6 2M3.8 13.5c1.3 0 2.4.6 3 1.7M5.5 17c1.2-.3 2.4 0 3.2.9M20 9.5c-1.2.2-2.2.9-2.6 2M20.2 13.5c-1.3 0-2.4.6-3 1.7M18.5 17c-1.2-.3-2.4 0-3.2.9M12 9.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3Z" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg {...ico} className="h-6 w-6">
      <path d="M12 3 5 6v5c0 4.5 3 8.4 7 10 4-1.6 7-5.5 7-10V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function HeadsetIcon() {
  return (
    <svg {...ico} className="h-6 w-6">
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3" y="14" width="4" height="6" rx="1.5" />
      <rect x="17" y="14" width="4" height="6" rx="1.5" />
    </svg>
  );
}
