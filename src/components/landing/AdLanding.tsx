import Image from "next/image";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui";
import LandingLeadForm from "@/components/landing/LandingLeadForm";
import { Icon, LandingHero, SectionTitle, type FeatureIcon } from "@/components/landing/LandingParts";

/**
 * Compact, mobile-first ad landing page (/catering-ad, /baina-ad, /venue-ad,
 * /vendor-ad): the shared landing hero (headline + photo + two CTAs into the
 * real flow), three or four benefit points, a small "how it works" strip with
 * a supporting photo, and a call-back form. Brand colours only.
 */

export type AdLandingConfig = {
  eyebrow: string;
  line1: string;
  line2: string;
  sub: string;
  subShort: string;
  hero: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  benefitsTitle: string;
  benefits: { icon: FeatureIcon; title: string; body: string }[];
  steps: { title: string; body: string }[];
  stepsImage: string;
  stepsImageAlt: string;
  lead: { title: string; subtitle: string; subject: string; context: string; notePlaceholder?: string };
};

export default function AdLanding({ c }: { c: AdLandingConfig }) {
  return (
    <div className="bg-white pb-10 text-ink sm:pb-14">
      <LandingHero
        eyebrow={c.eyebrow}
        line1={c.line1}
        line2={c.line2}
        sub={c.sub}
        subShort={c.subShort}
        primary={c.primary}
        secondary={{ ...c.secondary, arrow: true }}
        hero={c.hero}
      />

      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        {/* Benefits */}
        <section className="pt-6 sm:pt-10">
          <SectionTitle>{c.benefitsTitle}</SectionTitle>
          <ul
            className={`grid grid-cols-2 gap-3 sm:gap-4 ${c.benefits.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}
          >
            {c.benefits.map((b, i) => (
              <li
                key={b.title}
                className={`rounded-[14px] border border-cream/70 bg-white p-3.5 shadow-card sm:p-5 ${
                  c.benefits.length === 3 && i === 2 ? "col-span-2 lg:col-span-1" : ""
                }`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream/50 text-maroon sm:h-12 sm:w-12">
                  <Icon name={b.icon} className="h-5 w-5 sm:h-6 sm:w-6" />
                </span>
                <h3 className="mt-3 font-sans text-[14px] font-bold leading-snug text-ink sm:text-base">{b.title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft sm:text-sm">{b.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works + photo */}
        <section className="mt-8 grid items-center gap-5 overflow-hidden rounded-[18px] bg-cream/30 p-4 sm:mt-12 sm:p-6 md:grid-cols-[1.1fr_1fr] md:gap-8">
          <div>
            <h2 className="font-sans text-xl font-bold leading-tight text-maroon sm:text-2xl">How it works</h2>
            <ol className="mt-4 space-y-3">
              {c.steps.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-maroon text-sm font-bold text-white">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold text-ink">{s.title}</span>
                    <span className="block text-[13.5px] leading-relaxed text-ink-soft">{s.body}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Button
              href={c.primary.href}
              className="mt-5 w-full rounded-full! sm:w-auto"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {c.primary.label}
            </Button>
          </div>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[14px]">
            <Image src={c.stepsImage} alt={c.stepsImageAlt} fill sizes="(min-width: 768px) 520px, 100vw" className="object-cover" />
          </div>
        </section>

        <div className="mt-8 sm:mt-12">
          <LandingLeadForm {...c.lead} />
        </div>
      </div>
    </div>
  );
}
