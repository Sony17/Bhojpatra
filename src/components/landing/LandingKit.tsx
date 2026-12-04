import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui";
import LandingLeadForm from "@/components/landing/LandingLeadForm";
import { Icon, Lotus, cardBase, type FeatureIcon } from "@/components/landing/LandingParts";

/**
 * Building blocks for the four service landing pages (/catering,
 * /baina-gifts, /event-venues, /partners). /catering set the bar; the others
 * reuse the same hero, finder slot, panels, photo tiles, red band, why/how row,
 * call-back form and closing banner, so all four read as one family.
 * Brand colours only (alpha for washes and shadows).
 */

const heroFade: CSSProperties = {
  maskImage: "linear-gradient(to right, transparent 0%, #000 30%), linear-gradient(to top, transparent 0%, #000 14%)",
  WebkitMaskImage: "linear-gradient(to right, transparent 0%, #000 30%), linear-gradient(to top, transparent 0%, #000 14%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
};

export type HeroTrust = readonly [icon: FeatureIcon, line1: string, line2: string];

/** Copy on the left, photo fading in from the right (stacked under on phones). */
export function ServiceHero({
  eyebrow,
  title,
  sub,
  trust,
  primary,
  secondary,
  image,
  imageClass = "object-center",
}: {
  eyebrow: string;
  title: ReactNode;
  sub: string;
  trust: readonly HeroTrust[];
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  image: string;
  imageClass?: string;
}) {
  return (
    // The header floats over these pages (Header `overlayHeader`), so the
    // section pads its top by the header's height and the photo runs under it.
    <section className="relative overflow-hidden bg-[linear-gradient(100deg,rgba(240,208,158,0.22)_0%,rgba(255,255,255,0)_55%)] pt-[calc(84px+var(--safe-top,0px))] md:pt-[calc(80px+var(--safe-top,0px))]">
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[60%] md:block" style={heroFade}>
        <Image src={image} alt="" fill priority sizes="60vw" className={`object-cover ${imageClass}`} />
      </div>
      <div className="relative mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="max-w-[560px] py-6 md:pb-20 md:pt-12">
          <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.22em] text-maroon md:text-[13px]">{eyebrow}</p>
          <h1 className="mb-3 font-sans text-[clamp(1.9rem,7.4vw,2.4rem)] font-bold leading-[1.08] tracking-tight text-maroon md:text-[clamp(2.4rem,4vw,3.4rem)]">
            {title}
          </h1>
          <p className="mb-5 max-w-[32em] text-[14.5px] leading-relaxed md:text-[16px]">{sub}</p>
          <ul className="mb-6 flex flex-wrap gap-x-6 gap-y-3 text-[13px] leading-tight">
            {trust.map(([i, a, b]) => (
              <li key={a} className="flex items-center gap-2">
                <Icon name={i} className="h-7 w-7 text-maroon" />
                <span>
                  {a}
                  <br />
                  {b}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Button href={primary.href} size="lg" className="rounded-full!" rightIcon={<ArrowRight className="h-4 w-4" />}>
              {primary.label}
            </Button>
            <Button href={secondary.href} size="lg" variant="secondary" className="rounded-full! bg-white">
              {secondary.label}
            </Button>
          </div>
        </div>
      </div>
      <div className="relative aspect-[16/8] w-full md:hidden">
        <Image src={image} alt="" fill priority sizes="100vw" className={`object-cover ${imageClass}`} />
      </div>
    </section>
  );
}

/** White rounded panel with a left-aligned title — the mockup's section box. */
export function Panel({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-[18px] border border-cream/70 bg-white p-4 shadow-card sm:p-5 ${className}`}>
      <h2 className="mb-4 font-sans text-[1.25rem] font-bold leading-tight tracking-tight text-maroon sm:text-[1.45rem]">{title}</h2>
      {children}
    </section>
  );
}

export function PhotoTile({
  label,
  image,
  href,
  ratio = "16 / 10",
  small = false,
  unoptimized = false,
}: {
  label: string;
  image: string;
  href: string;
  ratio?: string;
  small?: boolean;
  unoptimized?: boolean;
}) {
  return (
    <Link href={href} className={`focus-ring group flex flex-col overflow-hidden ${cardBase}`}>
      <span className="relative block w-full overflow-hidden" style={{ aspectRatio: ratio }}>
        <Image
          src={image}
          alt=""
          fill
          unoptimized={unoptimized}
          sizes="(min-width:1024px) 180px, 40vw"
          className="object-cover transition duration-300 group-hover:scale-[1.05]"
        />
      </span>
      <span className={`px-1 py-2 text-center font-semibold leading-tight text-maroon ${small ? "text-[12px] lg:text-[11.5px]" : "text-[12.5px] sm:text-[13.5px]"}`}>
        {label}
      </span>
    </Link>
  );
}

/** Centred section title with the short rules either side + an optional line. */
export function BandTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <>
      <h2 className="mb-4 flex items-center justify-center gap-3 text-center font-sans text-[1.08rem] font-bold leading-tight tracking-tight text-balance text-maroon sm:mb-6 sm:gap-5 sm:whitespace-nowrap sm:text-[2rem]">
        <span aria-hidden className="h-px w-6 shrink-0 bg-maroon sm:w-12" />
        {title}
        <span aria-hidden className="h-px w-6 shrink-0 bg-maroon sm:w-12" />
      </h2>
      {sub && <p className="-mt-2 mb-5 text-center text-[14px] sm:-mt-3 sm:text-[15px]">{sub}</p>}
    </>
  );
}

export type ServiceCard = { title: string; text: string; image: string; href: string };

/** The six-up "everything you need" row: swipes on phones, one line on desktop. */
export function ServiceCards({ title, sub, cards }: { title: string; sub?: string; cards: ServiceCard[] }) {
  return (
    <section className="pt-9 sm:pt-12">
      <BandTitle title={title} sub={sub} />
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
        {cards.map((s) => (
          <Link key={s.title} href={s.href} className={`focus-ring group flex w-[46%] shrink-0 snap-start flex-col overflow-hidden sm:w-[30%] lg:w-auto ${cardBase}`}>
            <span className="relative block aspect-[16/10] w-full overflow-hidden">
              <Image src={s.image} alt="" fill sizes="(min-width:1024px) 190px, 46vw" className="object-cover transition duration-300 group-hover:scale-[1.05]" />
            </span>
            <span className="flex flex-1 flex-col items-center px-2.5 pb-3 pt-2.5 text-center">
              <span className="text-[15px] font-bold leading-tight text-maroon">{s.title}</span>
              <span className="mt-1 text-[12px] leading-snug">{s.text}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Icon + title (+ line) tiles, e.g. service styles, packaging, amenities. */
export function IconGrid({
  items,
  cols = "grid-cols-2 sm:grid-cols-4",
}: {
  items: { t: string; d?: string; i: FeatureIcon }[];
  cols?: string;
}) {
  return (
    <div className={`grid gap-2.5 ${cols}`}>
      {items.map((s) => (
        <div key={s.t} className="flex flex-col items-center justify-center rounded-[14px] border border-cream/70 bg-white px-2 py-3 text-center shadow-card">
          <Icon name={s.i} className="h-7 w-7 text-maroon" />
          <span className={`mt-1.5 font-bold leading-tight ${s.d ? "text-[13.5px] text-maroon" : "text-[11.5px] font-semibold"}`}>{s.t}</span>
          {s.d && <span className="mt-0.5 text-[11.5px] leading-snug">{s.d}</span>}
        </div>
      ))}
    </div>
  );
}

/** Photo + tick list + one CTA, the "Build your perfect menu" panel shape. */
export function FeaturePanel({
  title,
  image,
  imageAlt,
  points,
  cta,
}: {
  title: string;
  image: string;
  imageAlt: string;
  points: string[];
  cta: { label: string; href: string };
}) {
  return (
    <Panel title={title}>
      <div className="grid items-center gap-5 sm:grid-cols-[1fr_1.1fr]">
        <div className="relative aspect-[5/4] w-full overflow-hidden rounded-[14px]">
          <Image src={image} alt={imageAlt} fill sizes="(min-width:1024px) 260px, 90vw" className="object-cover" />
        </div>
        <div>
          <ul className="space-y-2.5 text-[14px]">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-2.5">
                <Icon name="check" className="h-[18px] w-[18px] shrink-0 text-maroon" />
                {p}
              </li>
            ))}
          </ul>
          <Button href={cta.href} size="lg" className="mt-5 w-full rounded-full!" rightIcon={<ArrowRight className="h-4 w-4" />}>
            {cta.label}
          </Button>
        </div>
      </div>
    </Panel>
  );
}

/** Red band with a white strip of photo tiles (swipes on phones). */
export function RedBand({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <section className="mt-6 overflow-hidden rounded-[18px] bg-maroon shadow-pop">
      <div className="px-5 pb-3 pt-5 text-white sm:px-7">
        <h2 className="font-sans text-[1.35rem] font-bold leading-tight sm:text-[1.75rem]">{title}</h2>
        <p className="mt-1 text-[13px] sm:text-[14px]">{sub}</p>
      </div>
      <div className="bg-white px-3 py-3 sm:px-4">{children}</div>
    </section>
  );
}

/** Horizontal strip inside a RedBand: `cols` is the desktop column count. */
export function BandStrip({ children, cols }: { children: ReactNode; cols: 4 | 6 | 8 | 12 }) {
  const grid = { 4: "lg:grid-cols-4", 6: "lg:grid-cols-6", 8: "lg:grid-cols-8", 12: "lg:grid-cols-12" }[cols];
  return (
    <div className={`-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:-mx-4 sm:px-4 lg:mx-0 lg:grid lg:overflow-visible lg:px-0 ${grid}`}>
      {children}
    </div>
  );
}

/** "Why choose Bhojpatra?" beside "How it works", as on /catering. */
export function WhyHow({ why, steps }: { why: { t: string; d: string; i: FeatureIcon }[]; steps: string[] }) {
  return (
    <div className="grid gap-5 pt-5 lg:grid-cols-[1.45fr_1fr]">
      <Panel title="Why Choose Bhojpatra?">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {why.map((w) => (
            <li key={w.t} className="flex items-start gap-2">
              <Icon name={w.i} className="h-7 w-7 shrink-0 text-maroon" />
              <span>
                <span className="block text-[12.5px] font-bold leading-tight text-maroon">{w.t}</span>
                <span className="mt-0.5 block text-[11.5px] leading-snug">{w.d}</span>
              </span>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="How It Works">
        <ol className="flex items-start justify-between gap-1">
          {steps.map((s, i) => (
            <li key={s} className="flex flex-1 items-start">
              <span className="flex flex-1 flex-col items-center text-center">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-maroon text-[14px] font-bold text-white">{i + 1}</span>
                <span className="mt-2 text-[11.5px] leading-snug">{s}</span>
              </span>
              {i < steps.length - 1 && <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-maroon" />}
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}

/**
 * The page's call-back form. Every "Get a quote" / "Bulk enquiry" CTA on the
 * page points at `#enquire`; ad clicks land on the same page, so this is what
 * replaced the separate *-ad pages.
 */
export function EnquireSection(props: {
  title: string;
  subtitle: string;
  subject: string;
  context: string;
  notePlaceholder?: string;
}) {
  return (
    <div className="pt-8 sm:pt-10">
      <LandingLeadForm {...props} />
    </div>
  );
}

export function ClosingBanner({
  title,
  text,
  primary,
  secondary,
}: {
  title: string;
  text: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
}) {
  return (
    <section className="mt-6 flex flex-col items-center gap-4 rounded-[18px] bg-maroon px-6 py-6 text-center text-white shadow-pop md:flex-row md:gap-7 md:px-12 md:text-left">
      <Lotus className="h-10 w-16 shrink-0 md:h-12 md:w-20" />
      <div className="md:flex-1">
        <p className="text-[1.3rem] font-bold leading-tight md:text-[1.6rem]">{title}</p>
        <p className="mt-1 text-[13px] md:text-[15px]">{text}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href={primary.href} className="focus-ring inline-flex items-center gap-2 rounded-full border border-white px-6 py-2.5 text-[15px] font-semibold text-white transition hover:bg-white hover:text-maroon">
          {primary.label} <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href={secondary.href} className="focus-ring inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-[15px] font-semibold text-maroon transition hover:-translate-y-px">
          {secondary.label}
        </Link>
      </div>
    </section>
  );
}
