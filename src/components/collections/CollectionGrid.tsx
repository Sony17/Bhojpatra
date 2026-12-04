"use client";

import Image from "next/image";
import Link from "next/link";
import SectionIntro from "@/components/SectionIntro";
import { isUnoptimized } from "@/lib/homeContent";

export interface CollectionTile {
  id: string;
  name: string;
  image: string;
  href: string;
  /** Small pill label shown when there's no `sub` line (e.g. "Book", "Explore"). */
  cta: string;
  /** Optional line under the name (e.g. "From ₹999 / plate"); replaces the pill. */
  sub?: string;
}

/* Column counts per breakpoint. Phones stay at two; tablet and desktop pick
   the count that leaves no lone card on the last row (literal class names so
   Tailwind keeps them). */
const SM_COLS = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" } as const;
const LG_COLS = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" } as const;

function bestCols<T extends number>(n: number, options: readonly T[]): T {
  // Exact fit first, then a last row that is at most one short, else the first.
  return (
    options.find((c) => n % c === 0) ??
    options.find((c) => n % c === c - 1) ??
    options[0]
  );
}

/**
 * Full "View all" listing for a home rail — the same portrait tiles used in the
 * marquees, laid out as a responsive grid so every occasion / category is
 * browsable on one page.
 */
export default function CollectionGrid({
  eyebrow,
  title,
  subtitle,
  tiles,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  tiles: CollectionTile[];
}) {
  const smCols = bestCols(tiles.length, [3, 2, 4] as const);
  const lgCols = bestCols(tiles.length, [4, 5, 6, 3] as const);
  return (
    <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
      <SectionIntro eyebrow={eyebrow} title={title} subtitle={subtitle} />

      <div
        className={`mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4 ${SM_COLS[smCols]} ${LG_COLS[lgCols]}`}
      >
        {tiles.map((tile, i) => {
          // An odd count on phones leaves one card alone on the last row:
          // let it span both columns as a wide banner instead.
          const loneOnPhone = i === tiles.length - 1 && tiles.length % 2 === 1;
          return (
          <Link
            key={tile.id}
            href={tile.href}
            aria-label={tile.name}
            className={`group relative overflow-hidden border border-cream shadow-pop transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
              loneOnPhone ? "col-span-2 sm:col-span-1" : ""
            }`}
          >
            <span
              className={`relative block w-full bg-cream ${
                loneOnPhone ? "aspect-[2/1] sm:aspect-[3/4]" : "aspect-[3/4]"
              }`}
            >
              <Image
                src={tile.image}
                alt={tile.name}
                fill
                sizes={loneOnPhone ? "(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 92vw" : "(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"}
                className="object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                unoptimized={isUnoptimized(tile.image)}
              />
              {/* Light scrim only behind the text at the bottom; the photo
                  above stays bright. */}
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 via-black/30 to-transparent"
              />
              <span className="absolute inset-x-0 bottom-0 px-3 pb-3.5">
                <span className="block font-sans text-[14px] font-bold leading-tight text-cream sm:text-[15px]">
                  {tile.name}
                </span>
                {tile.sub ? (
                  <span className="mt-1 block text-[11px] font-medium text-cream/85">
                    {tile.sub}
                  </span>
                ) : (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-maroon shadow-sm">
                    {tile.cta}
                    <span aria-hidden>→</span>
                  </span>
                )}
              </span>
            </span>
          </Link>
          );
        })}
      </div>
    </section>
  );
}
