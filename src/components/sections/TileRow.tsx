"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { isUnoptimized } from "@/lib/homeContent";

export type TileIcon =
  | "rings" | "house" | "briefcase" | "people" | "lotus"
  | "cloche" | "bowl" | "gift" | "cart" | "cupcake"
  | "hall" | "lawn" | "resort" | "columns" | "fort";

export type Tile = { id: string; name: string; image: string; href: string; sub?: string; icon?: TileIcon };

/** How many cards a tile row shows on phones; the rest sit behind View all. */
export const PHONE_TILES = 3;

/**
 * Section header for the /home-recreate tile rows: a letter-spaced eyebrow
 * between two hairlines, the display title, and an optional lede.
 *
 * Phones get the services-section header instead: eyebrow on the left with
 * `viewAll` (→) on the right, the title on one line, and no lede.
 */
export function TileIntro({
  eyebrow,
  title,
  subtitle,
  viewAll,
}: {
  eyebrow: string;
  title: ReactNode;
  subtitle?: ReactNode;
  viewAll?: { href: string; label: string };
}) {
  return (
    <header className="text-left sm:text-center">
      <div className="flex items-center justify-between gap-3 sm:justify-center">
        <p className="flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-maroon sm:gap-5 sm:text-sm sm:tracking-[0.34em]">
          <span aria-hidden="true" className="hidden h-px bg-cream sm:block sm:w-16" />
          {eyebrow}
          <span aria-hidden="true" className="hidden h-px bg-cream sm:block sm:w-16" />
        </p>
        {viewAll && (
          <Link
            href={viewAll.href}
            className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-maroon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon sm:hidden"
          >
            {viewAll.label}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        )}
      </div>
      <h2 className="font-display mt-1.5 whitespace-nowrap text-[clamp(15px,5.3vw,28px)] leading-tight text-maroon sm:mt-2 sm:whitespace-normal sm:text-5xl">{title}</h2>
      {subtitle && <p className="mx-auto mt-1.5 hidden max-w-2xl text-black/70 sm:block sm:text-lg">{subtitle}</p>}
    </header>
  );
}

/**
 * One row of rounded tiles with a View all card at the end.
 *
 * - `overlay` (occasions, venues): photo with the icon + name on a dark
 *   gradient along the bottom.
 * - `caption` (brands): photo on top, then icon, name and a sub-line on white.
 *
 * Desktop lays out five tiles and View all in one row; phones scroll the same
 * cards sideways.
 */
export default function TileRow({
  tiles,
  viewAll,
  variant = "overlay",
  square = false,
}: {
  tiles: Tile[];
  /** `label` is the noun line under "View All" (e.g. "Occasions"). */
  viewAll: { href: string; label: string; lead?: string };
  variant?: "overlay" | "caption";
  /** Square (1:1) photos on every screen size — used by occasions. */
  square?: boolean;
}) {
  const shown = tiles.slice(0, 5);
  const card =
    "group block h-full overflow-hidden rounded-[14px] bg-white lg:rounded-[18px] shadow-[0_2px_6px_rgba(0,0,0,0.05),0_18px_32px_-22px_rgba(0,0,0,0.45)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_4px_10px_rgba(0,0,0,0.06),0_26px_40px_-24px_rgba(185,32,37,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon";

  return (
    <>
    {/* Phones: three cards, the services-card shape — a 3:4 rectangle, 70%
        photo / 30% icon + name. More sit behind View all in the header. */}
    <ul className="mt-5 grid grid-cols-3 gap-2.5 sm:hidden">
      {tiles.slice(0, PHONE_TILES).map((tile) => (
        <li key={tile.id}>
          <Link
            href={tile.href}
            className={`${square ? "flex h-full flex-col" : "grid aspect-[3/4] grid-rows-[7fr_3fr]"} overflow-hidden rounded-xl bg-[rgba(240,208,158,0.18)] shadow-[0_6px_14px_-10px_rgba(0,0,0,0.35)] ring-1 ring-cream/70 transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon`}
          >
            <span className={`relative block overflow-hidden bg-cream ${square ? "aspect-square w-full" : ""}`}>
              {tile.image && (
                <Image src={tile.image} alt="" fill sizes="33vw" className="object-cover" unoptimized={isUnoptimized(tile.image)} />
              )}
            </span>
            <span className={`flex min-h-0 items-center justify-center gap-1 px-1 ${square ? "flex-1 py-2" : ""}`}>
              {tile.icon && <Glyph name={tile.icon} className="h-3.5 w-3.5 shrink-0 text-maroon" />}
              <span className="text-[10px] font-bold leading-[1.15] text-black">{tile.name}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
    <ul className="-mx-5 mt-5 hidden gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:-mx-8 sm:flex sm:px-8 lg:mx-0 lg:mt-10 lg:grid lg:grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,0.62fr)] lg:gap-4 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
      {shown.map((tile) => (
        <li key={tile.id} className="w-[23vw] max-w-[11rem] shrink-0 lg:w-auto lg:max-w-none">
          <Link href={tile.href} className={card}>
            {variant === "overlay" ? (
              <span className={`relative block h-full w-full bg-maroon ${square ? "aspect-square" : "aspect-[3/4] lg:aspect-[4/3]"}`}>
                {tile.image && (
                  <Image
                    src={tile.image}
                    alt=""
                    fill
                    sizes="(min-width:1024px) 260px, 208px"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                    unoptimized={isUnoptimized(tile.image)}
                  />
                )}
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 via-45% to-transparent" />
                <span className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 px-1.5 pb-2.5 text-center text-white lg:flex-row lg:gap-2 lg:px-4 lg:pb-4 lg:text-left">
                  {tile.icon && <Glyph name={tile.icon} className="h-5 w-5 shrink-0 lg:h-6 lg:w-6" />}
                  <span className="line-clamp-2 text-[12px] font-semibold leading-tight lg:text-[15px] xl:text-[16px]">{tile.name}</span>
                </span>
              </span>
            ) : (
              <>
                {/* Desktop: tall photo, slim caption (~15% of the card). */}
                <span className="relative block aspect-[3/2] w-full bg-cream lg:aspect-[3/4]">
                  {tile.image && (
                    <Image
                      src={tile.image}
                      alt=""
                      fill
                      sizes="(min-width:1024px) 260px, 208px"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                      unoptimized={isUnoptimized(tile.image)}
                    />
                  )}
                </span>
                <span className="flex flex-col items-center gap-1 px-1.5 py-2.5 text-center lg:flex-row lg:gap-2 lg:px-3 lg:py-2 lg:text-left">
                  <Glyph name={tile.icon ?? "cloche"} className="h-5 w-5 shrink-0 text-maroon lg:h-[18px] lg:w-[18px]" />
                  <span className="min-w-0 max-w-full">
                    <span className="line-clamp-2 block text-[12px] font-bold leading-tight text-black lg:truncate lg:text-[14px] lg:leading-[1.2]">{tile.name}</span>
                    {tile.sub && <span className="mt-0.5 block truncate text-[10px] text-black/65 lg:mt-0 lg:text-[11.5px] lg:leading-[1.25]">{tile.sub}</span>}
                  </span>
                </span>
              </>
            )}
          </Link>
        </li>
      ))}
      <li className="w-[23vw] max-w-[11rem] shrink-0 lg:w-auto lg:max-w-none">
        <Link
          href={viewAll.href}
          className="group flex h-full flex-col lg:min-h-[8.6rem] items-center justify-center gap-2 rounded-[14px] border border-cream bg-white px-1.5 text-center text-[12px] font-semibold leading-snug text-maroon lg:gap-3 lg:rounded-[18px] lg:px-3 lg:text-[15px] xl:text-[16px] shadow-[0_2px_6px_rgba(0,0,0,0.03)] transition-colors hover:border-maroon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
        >
          <GridIcon />
          <span>
            {viewAll.lead ?? "View All"}
            <br />
            <span className="inline-flex items-center gap-1">
              {viewAll.label}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </span>
        </Link>
      </li>
    </ul>
    </>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className="h-6 w-6 lg:h-8 lg:w-8" aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </svg>
  );
}

const GLYPHS: Record<TileIcon, ReactNode> = {
  rings: (
    <>
      <circle cx="9" cy="15" r="5" />
      <circle cx="15" cy="15" r="5" />
      <path d="M7.5 6.5 9 4h6l1.5 2.5L12 9Z" />
    </>
  ),
  house: <path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20" />,
  briefcase: (
    <>
      <rect x="3.5" y="7" width="17" height="12.5" rx="2" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12.5h17M10.5 12.5v2h3v-2" />
    </>
  ),
  people: (
    <>
      <circle cx="12" cy="7.5" r="2.8" />
      <circle cx="5.8" cy="9.5" r="2.2" />
      <circle cx="18.2" cy="9.5" r="2.2" />
      <path d="M7.2 19.5a4.8 4.8 0 0 1 9.6 0M2.5 18.5a3.6 3.6 0 0 1 4.3-3.5M21.5 18.5a3.6 3.6 0 0 0-4.3-3.5" />
    </>
  ),
  lotus: <path d="M12 19c-3-2-4.5-5-4.5-8.5C9.5 11.5 11 13 12 15c1-2 2.5-3.5 4.5-4.5 0 3.5-1.5 6.5-4.5 8.5ZM12 15c-.8-3.5-.4-6.8 0-9.5.4 2.7.8 6 0 9.5ZM7.5 12.5C5.3 12 3.6 12.3 2.5 13c1 3.5 4.5 6 9.5 6M16.5 12.5c2.2-.5 3.9-.2 5 .5-1 3.5-4.5 6-9.5 6" />,
  cloche: <path d="M3 17.5h18M4.5 17.5a7.5 7.5 0 0 1 15 0M12 10V8M10.5 8h3M4 20h16" />,
  bowl: <path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0ZM8 20h8M9 8c0-1.5 1.5-1.5 1.5-3M12.5 8c0-1.5 1.5-1.5 1.5-3" />,
  gift: (
    <>
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v8h14v-8M12 8v12M12 8c-1-3-5-4-5-1.5S10 8 12 8Zm0 0c1-3 5-4 5-1.5S14 8 12 8Z" />
    </>
  ),
  cart: (
    <>
      <path d="M3 5h2.5l2 9.5h10l2-7H7" />
      <path d="M6 3.5h12" />
      <circle cx="9" cy="18.5" r="1.6" />
      <circle cx="16" cy="18.5" r="1.6" />
    </>
  ),
  cupcake: <path d="M6 12h12l-1.5 8h-9ZM5.5 12a3 3 0 0 1 1.5-5.5A5 5 0 0 1 17 6.5a3 3 0 0 1 1.5 5.5M12 4.5V3M10 12l.5 8M14 12l-.5 8" />,
  hall: <path d="M3 20.5h18M4.5 20.5V9.5L12 4l7.5 5.5v11M9.5 20.5v-6h5v6M7 12h1.5M15.5 12H17" />,
  lawn: <path d="M3 20h18M12 20v-5M12 15c-3.5 0-5.5-2.2-5.5-5S9 4 12 4s5.5 3 5.5 6-2 5-5.5 5ZM4 20l1-3M20 20l-1-3" />,
  resort: <path d="M12 20V9M12 9C10 6 6.5 5.5 4 7c2.7.2 5.3 1 8 2Zm0 0c2-3 5.5-3.5 8-2-2.7.2-5.3 1-8 2Zm0 0c-1.5-2.5-1-5 .5-6.5.5 2.2.2 4.4-.5 6.5ZM3 20.5h18" />,
  columns: <path d="M3 20.5h18M4 9h16M12 3.5 4 9M12 3.5 20 9M6.5 9v9M10 9v9M14 9v9M17.5 9v9M4.5 18h15" />,
  fort: <path d="M3 20.5h18M4 20.5V9h3v2h2.5V9h5v2H17V9h3v11.5M10 20.5v-4.5a2 2 0 0 1 4 0v4.5M4 9V6.5M20 9V6.5" />,
};

function Glyph({ name, className = "" }: { name: TileIcon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {GLYPHS[name]}
    </svg>
  );
}

/** Picks a brand-tile icon and sub-line from the category name. */
export function brandFlavour(name: string): { icon: TileIcon; sub?: string } {
  const n = name.toLowerCase();
  if (n.includes("cater")) return { icon: "cloche", sub: "Multi-cuisine" };
  if (n.includes("chinese")) return { icon: "bowl", sub: "Indo-Chinese • Live" };
  if (n.includes("baina") || n.includes("gift")) return { icon: "gift", sub: "Sweets & Gifts" };
  if (n.includes("chaat") || n.includes("street")) return { icon: "cart", sub: "Street Favourites" };
  if (n.includes("sweet") || n.includes("cake") || n.includes("dessert")) return { icon: "cupcake", sub: "Cakes • Sweets • More" };
  return { icon: "cloche" };
}
