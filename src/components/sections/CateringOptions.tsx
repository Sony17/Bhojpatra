"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { useLang } from "@/lib/i18n";
import { CuratedEnquiryPopup } from "@/components/sections/CuratedEnquiry";
import { Drawer } from "@/components/ui";

/**
 * Catering: the three ways to book food with Bhojpatra. Each rounded card has
 * a photo with an overlapping icon badge, a title, a two-line description and
 * a centred action (the middle one filled). A snap-scroll row on phones.
 *
 * `multiBrandPackages`: when given, Multi-Brand Feast Booking opens these
 * packages under the cards (instead of going to /book) and they stay hidden
 * until then. Bhojpatra Special opens the curated-package WhatsApp enquiry.
 */
export default function CateringOptions({ multiBrandPackages }: { multiBrandPackages?: ReactNode }) {
  const { t } = useLang();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [packagesOpen, setPackagesOpen] = useState(false);
  // Phones: tapping a card first opens this sheet explaining the option; its
  // button then does what the card does on larger screens.
  const [infoKey, setInfoKey] = useState<string | null>(null);
  const packagesRef = useRef<HTMLDivElement>(null);
  const openPackages = () => {
    setPackagesOpen(true);
    // Wait a frame so the packages exist before scrolling to them.
    requestAnimationFrame(() => packagesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const options: {
    key: string;
    href: string;
    img: string;
    icon: ReactNode;
    title: string;
    /** Shorter name for the compact phone card. */
    short: string;
    text: string;
    /** What the option includes — the bullet list in the phone info sheet. */
    points: string[];
    cta: string;
    primary?: boolean;
    action?: "packages" | "enquiry";
  }[] = [
    {
      key: "stall",
      href: "/book/stall",
      img: "/gallery/event-2.jpg",
      icon: <StallIcon />,
      title: t("Single Brand Food Stall", "सिंगल ब्रांड फूड स्टॉल"),
      short: t("Single Brand Food Stall", "सिंगल ब्रांड फूड स्टॉल"),
      text: t(
        "A signature food experience with one curated brand for your event.",
        "आपके इवेंट के लिए एक चुने हुए ब्रांड के साथ खास खाने का अनुभव।",
      ),
      points: [
        t("Pick one verified food brand you love", "अपना पसंदीदा एक सत्यापित फूड ब्रांड चुनें"),
        t("Choose their stall and menu, priced per plate", "उनका स्टॉल और मेन्यू चुनें, प्रति प्लेट कीमत पर"),
        t("Ideal for parties, pujas and smaller functions", "पार्टी, पूजा और छोटे आयोजनों के लिए बढ़िया"),
        t("Book online in a few minutes", "कुछ ही मिनटों में ऑनलाइन बुक करें"),
      ],
      cta: t("Book Now", "अभी बुक करें"),
    },
    {
      key: "multi",
      href: "/book",
      img: "/gallery/event-1.jpg",
      icon: <ClocheIcon />,
      title: t("Multi-Brand Feast Booking", "मल्टी-ब्रांड भोज बुकिंग"),
      short: t("Multi-Brand Feast Booking", "मल्टी-ब्रांड भोज बुकिंग"),
      text: t(
        "Bring together multiple cuisines and live food stalls for a diverse feast.",
        "कई व्यंजन और लाइव फूड स्टॉल एक साथ, एक शानदार भोज के लिए।",
      ),
      points: [
        t("Mix cuisines from several brands in one booking", "एक ही बुकिंग में कई ब्रांड के व्यंजन"),
        t("Add live food stalls and counters", "लाइव फूड स्टॉल और काउंटर जोड़ें"),
        t("Start from a package, then build your menu", "पैकेज से शुरू करें, फिर अपना मेन्यू बनाएं"),
        t("One order and one payment — we coordinate every vendor", "एक ऑर्डर, एक भुगतान — हर वेंडर का तालमेल हम करते हैं"),
      ],
      cta: t("Plan Your Feast", "अपना भोज प्लान करें"),
      primary: true,
      action: multiBrandPackages ? "packages" : undefined,
    },
    {
      key: "special",
      href: "/service-packages",
      img: "/gallery/event-5.jpg",
      icon: <CrownIcon />,
      title: t("Bhojpatra Special Packages", "भोजपत्र स्पेशल पैकेज"),
      short: t("Bhojpatra Picks", "भोजपत्र पिक्स"),
      text: t(
        "Thoughtfully curated catering experiences for weddings and large celebrations.",
        "शादियों और बड़े उत्सवों के लिए सोच-समझकर चुनी गई कैटरिंग।",
      ),
      points: [
        t("Curated menus for weddings and large celebrations", "शादियों और बड़े उत्सवों के लिए चुने हुए मेन्यू"),
        t("Planned with a Bhojpatra expert", "भोजपत्र विशेषज्ञ के साथ प्लान करें"),
        t("Tailored to your guest count and budget", "आपके मेहमानों और बजट के अनुसार"),
        t("Get a custom quote on WhatsApp", "WhatsApp पर कस्टम कोटेशन पाएं"),
      ],
      cta: t("Get a Custom Plan", "कस्टम प्लान पाएं"),
      action: "enquiry",
    },
  ];

  // Each option is a link, or a button when it opens packages / the enquiry.
  const target = (o: (typeof options)[number], className: string, children: ReactNode) =>
    o.action ? (
      <button
        type="button"
        onClick={() => (o.action === "packages" ? openPackages() : setEnquiryOpen(true))}
        aria-expanded={o.action === "packages" ? packagesOpen : undefined}
        className={className}
      >
        {children}
      </button>
    ) : (
      <Link href={o.href} className={className}>
        {children}
      </Link>
    );

  const info = options.find((o) => o.key === infoKey) ?? null;
  const closeInfo = () => setInfoKey(null);

  const cardCls =
    "group flex h-full min-h-[373px] w-full flex-col overflow-hidden lg:min-h-[413px] rounded-[22px] bg-white text-left shadow-[0_2px_8px_rgba(0,0,0,0.04),0_22px_44px_-24px_rgba(0,0,0,0.28)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_4px_12px_rgba(0,0,0,0.05),0_30px_54px_-26px_rgba(185,32,37,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon";

  return (
    <section id="catering" className="relative overflow-hidden bg-[rgba(240,208,158,0.22)]">
      <div className="relative mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-16 lg:px-12">
        <p className="flex items-center justify-start gap-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-maroon sm:justify-center sm:gap-6 sm:text-sm sm:tracking-[0.32em]">
          <span aria-hidden="true" className="hidden h-px bg-maroon/35 sm:block sm:w-24" />
          {t("Catering", "कैटरिंग")}
          <span aria-hidden="true" className="hidden h-px bg-maroon/35 sm:block sm:w-24" />
        </p>
        <h2 className="font-display mt-1.5 whitespace-nowrap text-left text-[clamp(20px,6.6vw,28px)] leading-tight text-maroon sm:mt-3 sm:whitespace-normal sm:text-center sm:text-6xl">
          {t("Choose how you feast", "चुनें कैसे हो आपका भोज")}
        </h2>
        <p className="mx-auto mt-3 hidden max-w-2xl text-center text-black/75 sm:block sm:text-lg">
          {t(
            "Curated catering experiences for every celebration, size and style.",
            "हर उत्सव, हर आकार और हर अंदाज़ के लिए चुनी हुई कैटरिंग।",
          )}
        </p>

        {/* Phones: three cards in one row, identical to the services cards —
            a 3:4 rectangle, 70% photo / 30% icon + full name in small text. */}
        <ul className="mt-5 grid grid-cols-3 gap-2.5 sm:hidden">
          {options.map((o) => (
            <li key={o.key}>
              <button
                type="button"
                onClick={() => setInfoKey(o.key)}
                aria-haspopup="dialog"
                className="grid aspect-[3/4] w-full grid-rows-[7fr_3fr] overflow-hidden rounded-xl bg-[rgba(240,208,158,0.18)] text-left shadow-[0_6px_14px_-10px_rgba(0,0,0,0.35)] ring-1 ring-cream/70 transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
              >
                  <span className="relative block overflow-hidden">
                    <Image src={o.img} alt="" fill sizes="33vw" className="object-cover" />
                  </span>
                  {/* Small plain text so the whole name fits the 30% strip. */}
                  <span className="flex min-h-0 items-center justify-center gap-1 px-1">
                    <span className="shrink-0 text-maroon [&_svg]:h-3.5 [&_svg]:w-3.5">{o.icon}</span>
                    <span className="text-[10px] font-bold leading-[1.15] text-black">{o.short}</span>
                  </span>
              </button>
            </li>
          ))}
        </ul>

        <ul className="-mx-4 mt-8 hidden snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto px-4 pb-6 [scrollbar-width:none] sm:mt-12 sm:flex lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-7 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
          {options.map((o) => {
            const body = (
              <>
                <span className="relative block aspect-[35/18] w-full overflow-hidden">
                  <Image
                    src={o.img}
                    alt=""
                    fill
                    sizes="(min-width:1024px) 33vw, 85vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                </span>
                {/* Cream body panel, rounded on top, riding over the photo. */}
                <span className="relative -mt-[13px] flex flex-1 flex-col rounded-t-[22px] [background:linear-gradient(rgba(240,208,158,0.14),rgba(240,208,158,0.14)),#fff] px-5 pb-[26px] pt-8 sm:px-[26px]">
                  <span className="absolute -top-8 left-5 flex h-[58px] w-[58px] items-center justify-center rounded-full bg-white text-maroon shadow-[0_6px_18px_-8px_rgba(0,0,0,0.35)] sm:left-[26px] [&_svg]:h-[29px] [&_svg]:w-[29px]">
                    {o.icon}
                  </span>
                  <span className="font-display text-[19px] leading-tight text-maroon sm:text-[22px] lg:text-[clamp(18px,1.6vw,24px)] lg:whitespace-nowrap">{o.title}</span>
                  <span className="mt-1.5 flex-1 text-[12px] leading-relaxed text-black/75 sm:text-[13.5px]">{o.text}</span>
                  <span
                    className={
                      "mx-auto mt-[22px] inline-flex items-center gap-2 rounded-full px-[26px] py-[9px] text-[10.5px] font-semibold transition-colors sm:text-[11.5px] " +
                      (o.primary
                        ? "bg-maroon text-white shadow-[0_10px_22px_-10px_rgba(185,32,37,0.8)]"
                        : "border-[1.5px] border-maroon text-maroon group-hover:bg-maroon group-hover:text-white")
                    }
                  >
                    {o.cta}
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-[13px] w-[13px] transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </span>
              </>
            );
            return (
              <li key={o.key} className="w-[85vw] max-w-[380px] shrink-0 snap-start lg:w-auto lg:max-w-none">
                {target(o, cardCls, body)}
              </li>
            );
          })}
        </ul>
      </div>
      {multiBrandPackages && packagesOpen && (
        <div ref={packagesRef} className="scroll-mt-24">
          {multiBrandPackages}
        </div>
      )}
      <Drawer open={!!info} onClose={closeInfo} className="sm:hidden">
        {info && (
          <div className="pb-1">
            <span className="relative block aspect-[16/9] w-full overflow-hidden rounded-xl">
              <Image src={info.img} alt="" fill sizes="100vw" className="object-cover" />
            </span>
            <h3 className="mt-4 flex items-center gap-2 font-sans text-[17px] font-bold leading-tight text-black">
              <span className="shrink-0 text-maroon [&_svg]:h-5 [&_svg]:w-5">{info.icon}</span>
              {info.title}
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-black/75">{info.text}</p>
            <ul className="mt-3 space-y-2">
              {info.points.map((pt) => (
                <li key={pt} className="flex items-start gap-2 text-[13.5px] leading-snug text-black">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} className="mt-0.5 h-4 w-4 shrink-0 text-maroon" aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {pt}
                </li>
              ))}
            </ul>
            {(() => {
              const cls =
                "mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-maroon px-6 text-[15px] font-semibold text-white shadow-[0_10px_22px_-10px_rgba(185,32,37,0.8)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon";
              const label = (
                <>
                  {info.cta}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </>
              );
              return info.action ? (
                <button
                  type="button"
                  className={cls}
                  onClick={() => {
                    closeInfo();
                    if (info.action === "packages") openPackages();
                    else setEnquiryOpen(true);
                  }}
                >
                  {label}
                </button>
              ) : (
                <Link href={info.href} className={cls} onClick={closeInfo}>
                  {label}
                </Link>
              );
            })()}
          </div>
        )}
      </Drawer>
      <CuratedEnquiryPopup open={enquiryOpen} onClose={() => setEnquiryOpen(false)} />
    </section>
  );
}

const ico = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function StallIcon() {
  return (
    <svg {...ico}>
      <path d="M4 9h16l-1.5-4h-13ZM4 9c0 1.4 1.1 2.5 2.5 2.5S9 10.4 9 9c0 1.4 1.1 2.5 2.5 2.5h1C13.9 11.5 15 10.4 15 9c0 1.4 1.1 2.5 2.5 2.5S20 10.4 20 9" />
      <path d="M5.5 11.5V20h13v-8.5M5.5 16h13" />
    </svg>
  );
}
function ClocheIcon() {
  return (
    <svg {...ico}>
      <path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6M10 6h4" />
    </svg>
  );
}
function CrownIcon() {
  return (
    <svg {...ico}>
      <path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 10H5Z" />
      <path d="M5 21h14" />
    </svg>
  );
}
