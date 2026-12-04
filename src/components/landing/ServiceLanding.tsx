import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import LandingLeadForm from "@/components/landing/LandingLeadForm";
import {
  FeatureStrip,
  LandingHero,
  SectionTitle,
  cardBase,
  type Feature,
} from "@/components/landing/LandingParts";

/**
 * Service landing page (Catering / Baina & Gift Boxes / Venues).
 *
 * One layout, three configs: hero (breadcrumb, copy left, photo fading in from
 * the right), the floating four-up feature strip, then two photo-tile grids.
 * Phone: the photo sits under the CTAs and each tile grid becomes a swipeable
 * two-up rail with the arrow on the right. Photos live in /public/landing.
 */

export type { FeatureIcon } from "@/components/landing/LandingParts";

type Tile = { label: string; image: string; href: string; arrow?: boolean };

export type ServiceLandingConfig = {
  crumb: string;
  line1: ReactNode;
  line2: ReactNode;
  sub: string;
  subShort: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  hero: string;
  features: Feature[];
  first: { title: string; tiles: Tile[]; cols: 4 | 5; ratio: string };
  second: { title: string; tiles: Tile[]; cols: 4 | 5; ratio: string };
  /** Optional short "how it works" strip under the tile grids. */
  steps?: { title: string; body: string }[];
  /** Optional call-back form at the foot of the page. */
  lead?: { title: string; subtitle: string; subject: string; context: string; notePlaceholder?: string };
};

function Steps({ steps }: { steps: NonNullable<ServiceLandingConfig["steps"]> }) {
  return (
    <section className="pt-7 sm:pt-11">
      <SectionTitle>How it works</SectionTitle>
      <ol className="grid gap-3 sm:grid-cols-3 sm:gap-[18px]">
        {steps.map((s, i) => (
          <li key={s.title} className={`flex gap-3 p-4 sm:flex-col sm:p-5 ${cardBase}`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon text-sm font-bold text-white">
              {i + 1}
            </span>
            <span>
              <span className="block text-[15px] font-semibold text-ink">{s.title}</span>
              <span className="mt-0.5 block text-[13.5px] leading-relaxed text-ink-soft">{s.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TileGrid({ title, tiles, cols, ratio }: ServiceLandingConfig["first"]) {
  return (
    <section className="pt-7 sm:pt-11">
      <SectionTitle>{title}</SectionTitle>
      <div
        className={`-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:gap-[18px] md:overflow-visible md:px-0 md:pb-0 ${
          cols === 5 ? "md:grid-cols-5" : "md:grid-cols-4"
        }`}
      >
        {tiles.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className={`focus-ring group flex w-[46%] shrink-0 snap-start flex-col overflow-hidden md:w-auto ${cardBase}`}
          >
            <span className="relative block w-full overflow-hidden" style={{ aspectRatio: ratio }}>
              <Image
                src={t.image}
                alt={t.label}
                fill
                sizes="(min-width: 768px) 240px, 46vw"
                className="object-cover transition duration-300 group-hover:scale-[1.03]"
              />
            </span>
            <span className="flex items-center justify-between gap-2.5 px-3 py-2.5 text-[13px] font-semibold text-maroon md:justify-center md:py-3.5 md:text-[15px]">
              {t.label}
              <ArrowRight className={`h-4 w-4 shrink-0 ${t.arrow ? "" : "md:hidden"}`} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function ServiceLanding({ c, picks }: { c: ServiceLandingConfig; picks?: ReactNode }) {
  return (
    <div className="bg-white pb-12 text-ink sm:pb-16">
      <LandingHero
        crumb={c.crumb}
        line1={c.line1}
        line2={c.line2}
        sub={c.sub}
        subShort={c.subShort}
        primary={c.primary}
        secondary={c.secondary}
        hero={c.hero}
      />
      <FeatureStrip features={c.features} />
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <TileGrid {...c.first} />
        <TileGrid {...c.second} />
        {picks}
        {c.steps && <Steps steps={c.steps} />}
        {c.lead && (
          <div className="pt-7 sm:pt-11">
            <LandingLeadForm {...c.lead} />
          </div>
        )}
      </div>
    </div>
  );
}
