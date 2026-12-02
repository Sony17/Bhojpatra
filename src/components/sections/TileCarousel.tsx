"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { Button } from "@/components/ui";
import { useLang } from "@/lib/i18n";
import { TileIntro, Glyph, type TileIcon } from "@/components/sections/TileRow";

/**
 * Home tile carousel shared by the photo-card rows (Live Counters, Dietary
 * Type): photo, icon badge on the seam, display-font name, one-line pitch.
 * Desktop shows six per view with arrow buttons; phones swipe.
 */

export type CarouselTile = {
  id: string;
  en: string;
  hi: string;
  subEn: string;
  subHi: string;
  icon: TileIcon;
  image: string;
  href: string;
};

type Copy = { en: string; hi: string };

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon";

export default function TileCarousel({
  id,
  eyebrow,
  title,
  subtitle,
  tiles,
  cta,
}: {
  id: string;
  eyebrow: Copy;
  title: Copy;
  subtitle: Copy;
  tiles: CarouselTile[];
  cta: Copy & { href: string };
}) {
  const { lang, t } = useLang();
  const track = useRef<HTMLUListElement>(null);
  const pick = (c: Copy) => (lang === "hi" ? c.hi : c.en);

  const nudge = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section id={id} className="relative mx-auto max-w-7xl overflow-hidden px-5 py-12 sm:px-8 sm:py-16">

      <div className="relative">
        <TileIntro
          eyebrow={pick(eyebrow)}
          title={pick(title)}
          subtitle={pick(subtitle)}
          viewAll={{ href: cta.href, label: t("View all", "सभी देखें") }}
        />
      </div>

      <div className="relative mt-6 sm:mt-10 lg:px-12">
        <ArrowButton dir={-1} onClick={() => nudge(-1)} label={t("Previous", "पिछले")} />
        <ul
          ref={track}
          className="-mx-5 flex snap-x snap-mandatory gap-2 overflow-x-auto sm:gap-3 scroll-px-5 px-5 pb-4 pt-1 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:scroll-px-0 lg:gap-4 lg:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {tiles.map((c) => (
            <li key={c.id} className="w-[29vw] max-w-[13rem] shrink-0 snap-start sm:w-[26vw] lg:w-[calc((100%-3*1rem)/4)] lg:max-w-none xl:w-[calc((100%-5*1rem)/6)]">
              <Link
                href={c.href}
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
        <ArrowButton dir={1} onClick={() => nudge(1)} label={t("More", "और")} />
      </div>

      <div className="mt-6 hidden justify-center sm:mt-8 sm:flex">
        <Button href={cta.href} variant="secondary" rightIcon={<Arrow />}>
          {pick(cta)}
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
