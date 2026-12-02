import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui";

/**
 * Shared building blocks for the /landing/* pages (Catering, Baina & Gifts,
 * Venues, Partners), so all four read as one family: the same hero (copy left,
 * photo fading in from the right on a soft cream wash), the same floating
 * feature strip, the same section titles and the same card language.
 * Colours are the four brand hexes only (alpha for washes and shadows).
 */

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
  "aria-hidden": true,
};

const PATHS = {
  chef: (
    <>
      <path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z" />
      <path d="M6 17h12" />
    </>
  ),
  cloche: (
    <>
      <path d="M3 20a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1Z" />
      <path d="M20 16a8 8 0 1 0-16 0M12 4v4M10 4h4" />
    </>
  ),
  utensils: (
    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
  ),
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
    </>
  ),
  box: (
    <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73zM12 22V12M3.29 7 12 12l8.71-5M7.5 4.27l9 5.15" />
  ),
  truck: (
    <>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </>
  ),
  building: (
    <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18ZM6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4" />
  ),
  pin: (
    <>
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  usersRound: (
    <>
      <path d="M18 21a8 8 0 0 0-16 0M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3" />
      <circle cx="10" cy="8" r="5" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      <circle cx="9" cy="7" r="4" />
    </>
  ),
  badge: (
    <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76ZM9 12l2 2 4-4" />
  ),
  store: (
    <path d="M2 7 4.4 3.2A2 2 0 0 1 6.1 2.2h11.8a2 2 0 0 1 1.7 1L22 7M2 7h20M2 7v1a3 3 0 0 0 5 2.2A3 3 0 0 0 12 10a3 3 0 0 0 5 .2A3 3 0 0 0 22 8V7M4 11.5V20a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.5M9 22v-6h6v6" />
  ),
  chart: <path d="M4 20V14h3v6ZM10.5 20V9h3v11ZM17 20V4h3v16ZM3 20h18" />,
  shield: (
    <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1ZM9 12l2 2 4-4" />
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  leaf: (
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10ZM2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  ),
  drumstick: (
    <path d="M15.4 15.63a7.88 6 135 1 1 6.23-6.23 4.5 3.43 135 0 0-6.23 6.23M8.58 13.5l-3.08 3.08a2 2 0 1 0-1.85 3.27 2 2 0 1 0 3.27-1.85l3.08-3.08" />
  ),
  hand: (
    <path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
  ),
  sprout: (
    <path d="M7 20h10M10 20c5.5-2.5.8-6.4 3-10M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8ZM14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2Z" />
  ),
  garlic: (
    <path d="M12 3c-.5 2-2 3-4 4.5C5.5 9.3 4 11.5 4 14.5 4 18.6 7.6 21 12 21s8-2.4 8-6.5c0-3-1.5-5.2-4-7C14 6 12.5 5 12 3ZM12 9c-1.5 2-2 5-1 12M12 9c1.5 2 2 5 1 12" />
  ),
  wheat: (
    <path d="M2 22 16 8M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94ZM7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94ZM11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94ZM20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4ZM11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0ZM15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0ZM19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z" />
  ),
  plate: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M2 4v6M2 7h1.5M22 4v16" />
    </>
  ),
  thali: (
    <>
      <ellipse cx="12" cy="13" rx="10" ry="5" />
      <circle cx="8" cy="12.5" r="1.6" />
      <circle cx="12" cy="11" r="1.6" />
      <circle cx="16" cy="12.5" r="1.6" />
      <path d="M8 16h8" />
    </>
  ),
  flame: (
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5Z" />
  ),
  family: (
    <>
      <circle cx="7" cy="6" r="2.5" />
      <circle cx="17" cy="6" r="2.5" />
      <circle cx="12" cy="11" r="2" />
      <path d="M3 21v-5a4 4 0 0 1 8 0M13 16a4 4 0 0 1 8 0v5M9 21v-2a3 3 0 0 1 6 0v2" />
    </>
  ),
  butler: (
    <>
      <circle cx="12" cy="6" r="3" />
      <path d="M6 21v-3a6 6 0 0 1 12 0v3M10 15l2 2 2-2M3 12h5M5.5 12v-2" />
    </>
  ),
  stall: (
    <path d="M3 9h18l-1.5-5h-15ZM3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v9h14v-9M9 21v-5h6v5" />
  ),
  heart: (
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  ),
  headset: (
    <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
  ),
  rupee: <path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10" />,
  menu: (
    <path d="M15 12h-5M15 8h-5M19 17V5a2 2 0 0 0-2-2H4M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3" />
  ),
} satisfies Record<string, ReactNode>;

export type FeatureIcon = keyof typeof PATHS;

export function Icon({ name, className }: { name: FeatureIcon; className?: string }) {
  return (
    <svg {...stroke} className={className}>
      {PATHS[name]}
    </svg>
  );
}

/** Bhojpatra lotus mark, drawn in currentColor. */
export function Lotus({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" aria-hidden className={className}>
      <path d="M32 4c-6 6-8 13-8 19s3 11 8 13c5-2 8-7 8-13S38 10 32 4Z" />
      <path d="M24 26c-4-5-10-8-16-8 0 9 9 18 24 18" />
      <path d="M40 26c4-5 10-8 16-8 0 9-9 18-24 18" />
      <path d="M22 17c-4-2-9-2-13 0M42 17c4-2 9-2 13 0" />
      <path d="M6 36h52" />
    </svg>
  );
}

/** Fades the hero photo into the page: left edge on desktop, top/bottom on phone. */
const fadeDesktop: CSSProperties = {
  maskImage:
    "linear-gradient(to right, transparent 0%, #000 34%), linear-gradient(to top, transparent 0%, #000 16%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0%, #000 34%), linear-gradient(to top, transparent 0%, #000 16%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
};
const fadeMobile: CSSProperties = {
  maskImage: "linear-gradient(to bottom, transparent 0%, #000 22%, #000 78%, transparent 100%)",
  WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, #000 22%, #000 78%, transparent 100%)",
};

function Chevron() {
  return (
    <svg {...stroke} className="h-3.5 w-3.5">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export type LandingHeroProps = {
  /** Breadcrumb label (service pages) — or an eyebrow line (partner page). */
  crumb?: string;
  eyebrow?: string;
  line1: ReactNode;
  line2: ReactNode;
  sub: string;
  subShort: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string; arrow?: boolean };
  hero: string;
  /** Phone: stack the CTAs full-width and centred (partner page). */
  stackCtasOnPhone?: boolean;
};

export function LandingHero(p: LandingHeroProps) {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(100deg,rgba(240,208,158,0.22)_0%,rgba(255,255,255,0)_55%)]">
      {/* Desktop photo: right 58%, fading in from the left */}
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[58%] md:block" style={fadeDesktop}>
        <Image src={p.hero} alt="" fill priority sizes="60vw" className="object-cover object-right" />
      </div>

      <div className="relative mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        {p.crumb && (
          <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 pt-5 text-[13px] md:flex">
            <Link href="/" className="hover:text-maroon">
              Home
            </Link>
            <Chevron />
            <span aria-current="page">{p.crumb}</span>
          </nav>
        )}

        <div className="max-w-[540px] py-5 md:flex md:min-h-[400px] md:flex-col md:justify-center md:pb-16 md:pt-8">
          {p.eyebrow && (
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.22em] md:mb-3 md:text-[13px]">
              {p.eyebrow}
            </p>
          )}
          <h1 className="mb-3 font-sans text-[clamp(1.75rem,7.4vw,2.3rem)] font-bold leading-[1.1] tracking-tight text-balance md:mb-[18px] md:text-[clamp(2.3rem,3.9vw,3.3rem)]">
            <span className="block text-ink">{p.line1}</span>
            <span className="block text-maroon">{p.line2}</span>
          </h1>
          <p className="mb-5 max-w-[30em] text-[14.5px] leading-relaxed md:mb-7 md:text-[16.5px]">
            <span className="hidden md:inline">{p.sub}</span>
            <span className="md:hidden">{p.subShort}</span>
          </p>
          <div
            className={
              p.stackCtasOnPhone
                ? "mx-auto flex w-full max-w-[300px] flex-col gap-2.5 md:mx-0 md:max-w-none md:flex-row md:gap-3.5"
                : "flex flex-wrap gap-2.5 md:gap-3.5"
            }
          >
            <Button
              href={p.primary.href}
              size="lg"
              className="rounded-full!"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {p.primary.label}
            </Button>
            <Button
              href={p.secondary.href}
              size="lg"
              variant="secondary"
              className="rounded-full! bg-white"
              rightIcon={p.secondary.arrow ? <ArrowRight className="h-4 w-4" /> : undefined}
            >
              {p.secondary.label}
            </Button>
          </div>
        </div>
      </div>

      {/* Phone photo: full-bleed under the CTAs */}
      <div className="relative aspect-[16/8] w-full md:hidden" style={fadeMobile}>
        <Image src={p.hero} alt="" fill priority sizes="100vw" className="object-cover object-right" />
      </div>
    </section>
  );
}

export type Feature = { icon: FeatureIcon; label: string; short: string };

/**
 * Four-up strip floating over the hero's bottom edge. `row` puts the icon
 * beside a two-line label on desktop (partner page); default stacks it.
 */
export function FeatureStrip({ features, row }: { features: Feature[]; row?: boolean }) {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
      <div className="relative z-[1] -mt-5 grid grid-cols-4 rounded-[14px] border border-cream/70 bg-white shadow-card md:-mt-11 md:rounded-[18px]">
        {features.map((f, i) => (
          <div
            key={f.label}
            className={`relative flex flex-col items-center gap-1.5 px-1 py-3 text-center text-[11.5px] leading-tight md:gap-3 md:px-3 md:py-[22px] md:text-[15px] ${
              row ? "md:flex-row md:justify-center md:text-left" : ""
            } ${i > 0 ? "before:absolute before:inset-y-[22%] before:left-0 before:w-px before:bg-cream" : ""}`}
          >
            <Icon name={f.icon} className="h-[22px] w-[22px] shrink-0 text-maroon md:h-[30px] md:w-[30px]" />
            <span className="hidden md:inline">{f.label}</span>
            <span className="md:hidden">{f.short}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Centred section title; `lines` adds the short rules either side. */
export function SectionTitle({ children, lines }: { children: ReactNode; lines?: boolean }) {
  return (
    <h2 className={`mb-4 flex items-center justify-center gap-3 text-center font-sans font-bold ${lines ? "text-balance text-[1.08rem] sm:whitespace-nowrap" : "text-[1.3rem]"} leading-tight tracking-tight text-maroon sm:mb-6 sm:gap-5 sm:text-[2rem]`}>
      {lines && <span aria-hidden className="h-px w-6 shrink-0 bg-maroon sm:w-12" />}
      {children}
      {lines && <span aria-hidden className="h-px w-6 shrink-0 bg-maroon sm:w-12" />}
    </h2>
  );
}

export const cardBase =
  "rounded-[14px] border border-cream/70 bg-white shadow-card transition duration-200 hover:-translate-y-[3px] hover:shadow-pop";
