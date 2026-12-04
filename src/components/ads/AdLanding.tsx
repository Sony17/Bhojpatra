import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui";
import { Icon, Lotus, SectionTitle, cardBase, type FeatureIcon } from "@/components/landing/LandingParts";
import AdEnquiryForm, { type AdField } from "@/components/ads/AdEnquiryForm";

export type AdLandingConfig = {
  source: "ad-catering" | "ad-baina" | "ad-venue" | "ad-vendor";
  eyebrow: string;
  line1: string;
  line2: string;
  sub: string;
  /** Three short reasons shown as ticks under the headline. */
  ticks: string[];
  hero: string;
  form: { title: string; sub: string; cta: string; fields: AdField[] };
  /** Four-up "why Bhojpatra" strip. */
  features: { icon: FeatureIcon; title: string; text: string }[];
  /** Photo tiles: what the ad's audience can get or do. */
  tiles: { title: string; label: string; image: string; href: string }[];
  /** Optional block between the tiles and the steps (e.g. packages). */
  extra?: ReactNode;
  steps: { title: string; text: string }[];
  faqs: { q: string; a: string }[];
  closing: { title: string; text: string; secondary: { label: string; href: string } };
};

/**
 * One layout for the paid-ad landing pages (/catering-ad, /baina-ad,
 * /venue-ad, /vendor-ad). Every section is built around one action, the
 * callback form: the hero carries it beside the pitch (below the pitch on
 * phones), and every later CTA scrolls back to it. Visitors who'd rather
 * browse get one quiet link per section into the live catalogue.
 * Brand colours only (alpha for washes and shadows).
 */
export default function AdLanding({ c }: { c: AdLandingConfig }) {
  return (
    <div className="bg-white pb-12 text-ink sm:pb-16">
      {/* ── Hero + form ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-[linear-gradient(100deg,rgba(240,208,158,0.35)_0%,rgba(255,255,255,0)_60%)]">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] lg:block">
          <Image src={c.hero} alt="" fill priority sizes="46vw" className="object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#ffffff_0%,rgba(255,255,255,0.55)_28%,rgba(255,255,255,0)_60%)]" />
        </div>

        <div className="relative mx-auto grid w-full max-w-[1200px] gap-6 px-4 py-6 sm:px-6 md:py-10 lg:grid-cols-[1fr_440px] lg:items-center lg:gap-10 lg:py-14">
          <div className="max-w-[560px]">
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.22em] text-maroon md:text-[13px]">
              {c.eyebrow}
            </p>
            <h1 className="mb-3 font-sans text-[clamp(1.8rem,7.6vw,2.4rem)] font-bold leading-[1.1] tracking-tight text-balance md:text-[clamp(2.4rem,4vw,3.3rem)]">
              <span className="block">{c.line1}</span>
              <span className="block text-maroon">{c.line2}</span>
            </h1>
            <p className="mb-4 max-w-[32em] text-[14.5px] leading-relaxed md:text-[16.5px]">{c.sub}</p>
            <ul className="flex flex-col gap-2 text-[14px] md:text-[15px]">
              {c.ticks.map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-maroon text-white">
                    <Icon name="check" className="h-3 w-3" />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Phone: hero photo between the pitch and the form */}
          <div className="relative -mx-4 aspect-[16/8] sm:-mx-6 lg:hidden">
            <Image src={c.hero} alt="" fill priority sizes="100vw" className="object-cover" />
          </div>

          <AdEnquiryForm source={c.source} {...c.form} />
        </div>
      </section>

      {/* ── Why Bhojpatra ───────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-[1200px] px-4 pt-10 sm:px-6 md:pt-14">
        <SectionTitle lines>Why Bhojpatra</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {c.features.map((f) => (
            <div key={f.title} className="rounded-[14px] border border-cream bg-white p-4 shadow-card md:p-5">
              <Icon name={f.icon} className="mb-2.5 h-7 w-7 text-maroon md:h-8 md:w-8" />
              <p className="text-[14.5px] font-bold leading-tight md:text-[16px]">{f.title}</p>
              <p className="mt-1 text-[12.5px] leading-snug md:text-[13.5px]">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Tiles ───────────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-[1200px] px-4 pt-10 sm:px-6 md:pt-14">
        <SectionTitle lines>{c.tiles[0]?.title}</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {c.tiles.map((t) => (
            <Link key={t.label} href={t.href} className={`${cardBase} focus-ring group overflow-hidden`}>
              <div className="relative aspect-[4/3]">
                <Image src={t.image} alt="" fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover transition duration-300 group-hover:scale-[1.04]" />
              </div>
              <p className="flex items-center justify-between gap-2 px-3 py-2.5 text-[14px] font-semibold md:text-[15px]">
                {t.label}
                <ArrowRight className="h-4 w-4 shrink-0 text-maroon" />
              </p>
            </Link>
          ))}
        </div>
      </section>

      {c.extra}

      {/* ── How it works ────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-[1200px] px-4 pt-10 sm:px-6 md:pt-14">
        <SectionTitle lines>How it works</SectionTitle>
        <ol className="grid gap-3 md:grid-cols-3 md:gap-4">
          {c.steps.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-[14px] bg-cream/30 p-4 md:flex-col md:p-6">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon text-[15px] font-bold text-white">
                {i + 1}
              </span>
              <div>
                <p className="text-[15px] font-bold leading-tight md:text-[17px]">{s.title}</p>
                <p className="mt-1 text-[13px] leading-snug md:text-[14px]">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ── FAQ ─────────────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-[820px] px-4 pt-10 sm:px-6 md:pt-14">
        <SectionTitle lines>Questions, answered</SectionTitle>
        <div className="divide-y divide-cream rounded-[14px] border border-cream bg-white">
          {c.faqs.map((f) => (
            <details key={f.q} className="group px-4 py-3.5 md:px-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14.5px] font-semibold md:text-[15.5px]">
                {f.q}
                <span aria-hidden className="text-[20px] leading-none text-maroon transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-[13.5px] leading-relaxed md:text-[14.5px]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── Closing band ────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-[1200px] px-4 pt-10 sm:px-6 md:pt-14">
        <div className="relative overflow-hidden rounded-[18px] bg-maroon px-5 py-8 text-center text-white md:px-10 md:py-12">
          <Lotus className="pointer-events-none absolute -right-6 -top-4 h-28 w-44 text-cream/25 md:h-40 md:w-64" />
          <p className="relative text-[1.35rem] font-bold leading-tight md:text-[2rem]">{c.closing.title}</p>
          <p className="relative mx-auto mt-2 max-w-[34em] text-[14px] leading-relaxed text-cream md:text-[16px]">
            {c.closing.text}
          </p>
          <div className="relative mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <Button href="#enquire" variant="inverse" size="lg" className="rounded-full!">
              {c.form.cta}
            </Button>
            <Link href={c.closing.secondary.href} className="focus-ring text-[14.5px] font-semibold text-white underline underline-offset-4">
              {c.closing.secondary.label}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
