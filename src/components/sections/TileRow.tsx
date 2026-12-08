"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { isUnoptimized } from "@/lib/homeContent";

import { Glyph, type TileIcon } from "@/components/glyphs";

export { Glyph, type TileIcon };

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
            className={`grid aspect-[3/4] grid-rows-[3fr_2fr] overflow-hidden rounded-xl bg-[rgba(240,208,158,0.18)] shadow-[0_6px_14px_-10px_rgba(0,0,0,0.35)] ring-1 ring-cream/70 transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon`}
          >
            <span className="relative block overflow-hidden bg-cream">
              {tile.image && (
                <Image src={tile.image} alt="" fill sizes="33vw" className="object-cover" unoptimized={isUnoptimized(tile.image)} />
              )}
            </span>
            <span className="flex min-h-0 items-center justify-center gap-1 px-1">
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

/** Line drawing of a Lucknow-style domed gateway, drawn in the brand cream. */
export function Monument({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 120" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M4 116h232" />
      {/* Central dome + gateway */}
      <path d="M92 116V62h56v54M92 62c0-18 12-30 28-34 16 4 28 16 28 34M120 28v-10M120 18c-2-2-2-5 0-8 2 3 2 6 0 8" />
      <path d="M108 116V88a12 12 0 0 1 24 0v28M98 72h44M100 62v-6h40v6" />
      {/* Flanking minarets */}
      <path d="M78 116V40h8v76M76 40h12M78 40c0-6 2-10 4-12 2 2 4 6 4 12M82 28v-6" />
      <path d="M154 116V40h8v76M152 40h12M154 40c0-6 2-10 4-12 2 2 4 6 4 12M158 28v-6" />
      <path d="M78 64h8M78 88h8M154 64h8M154 88h8" />
      {/* Side wings with small domes */}
      <path d="M30 116V78h48M162 78h48v38" />
      <path d="M36 78c0-8 6-14 12-15 6 1 12 7 12 15M180 78c0-8 6-14 12-15 6 1 12 7 12 15M48 63v-5M192 63v-5" />
      <path d="M38 116v-16a6 6 0 0 1 12 0v16M56 116v-16a6 6 0 0 1 12 0v16M172 116v-16a6 6 0 0 1 12 0v16M190 116v-16a6 6 0 0 1 12 0v16" />
      {/* Outer kiosks */}
      <path d="M12 116V92h18M210 92h18v24M12 92c0-6 4-10 9-10s9 4 9 10M210 92c0-6 4-10 9-10s9 4 9 10" />
    </svg>
  );
}
