import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui";
import CateringFinder from "@/components/landing/CateringFinder";
import CircleRail from "@/components/landing/CircleRail";
import { Icon, Lotus, type FeatureIcon } from "@/components/landing/LandingParts";
import { packages } from "@/lib/data";
import TierPrice from "@/components/packages/TierPrice";

/**
 * /catering — compact, food-app style catering landing.
 *
 * Built on food-delivery app principles: one short hero, the search right
 * under it, then left-aligned rails ("title · See all") the eye scans without
 * scrolling far. On phones every rail swipes sideways in a single row; on
 * desktop the same rails sit in one row each. Long descriptions became
 * labels/chips; service styles + diets share one chip block; why-us and
 * how-it-works fold into one slim strip.
 *
 * Photos are crops of the approved mockup in /public/landing/catering. Package
 * cards read the real tiers from lib/data, priced through TierPrice (the same
 * admin override /book applies, so the two never disagree), and lead
 * with the per-plate rate. Brand colours only.
 */

const img = (n: string) => `/landing/catering/${n}.jpg`;
const FIND = "/vendors";
const QUOTE = "/contact";

const heroFade: CSSProperties = {
  maskImage: "linear-gradient(to right, transparent 0%, #000 30%), linear-gradient(to top, transparent 0%, #000 14%)",
  WebkitMaskImage: "linear-gradient(to right, transparent 0%, #000 30%), linear-gradient(to top, transparent 0%, #000 14%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
};

const SERVICES = [
  { t: "Full Catering", i: "svc_full_hd", href: "/vendors?category=full-catering" },
  { t: "Buffet Packages", i: "svc_buffet_hd", href: "/service-packages" },
  { t: "Live Counters", i: "svc_live_hd", href: "/book/stall" },
  { t: "Food Stalls", i: "svc_stalls_hd", href: "/vendors?category=single-stall" },
  { t: "Desserts & Mithai", i: "svc_desserts_hd", href: "/vendors?q=sweet" },
  { t: "Beverages", i: "svc_bev_hd", href: "/vendors?q=beverage" },
];

const OCCASIONS = [
  ["Wedding", "occ_wedding_hd"], ["Engagement", "occ_engagement_hd"], ["Sangeet", "occ_sangeet_hd"], ["Mehendi", "occ_mehendi_hd"], ["Haldi", "occ_haldi_hd"],
  ["Birthday", "occ_birthday_hd"], ["Anniversary", "occ_anniversary_hd"], ["Corporate", "occ_corporate_hd"], ["Social & Family", "occ_social_hd"],
];

const CUISINES = [
  ["North Indian", "cu_north_hd"], ["Awadhi", "cu_awadhi_hd"], ["Mughlai", "cu_mughlai_hd"], ["South Indian", "cu_south_hd"], ["Rajasthani", "cu_rajasthani_hd"], ["Chinese", "cu_chinese_hd"],
  ["Italian", "cu_italian_hd"], ["Continental", "cu_continental_hd"], ["Street Food", "cu_street_hd"], ["Asian", "cu_asian_hd"], ["Fusion", "cu_fusion_hd"], ["Gujarati", "cu_gujarati_hd"],
];

const COUNTERS = [
  ["Chaat", "lc_chaat_hd"], ["Tandoor", "lc_tandoor_hd"], ["Dosa", "lc_dosa_hd"], ["Pasta", "lc_pasta_hd"], ["Chinese", "lc_chinese_hd"], ["Pizza", "lc_pizza_hd"],
  ["BBQ & Grill", "lc_bbq_hd"], ["Jalebi", "lc_jalebi_hd"], ["Kulfi", "lc_kulfi_hd"], ["Waffles", "lc_waffles_hd"], ["Mocktails", "lc_mocktails_hd"], ["Tea & Coffee", "lc_tea_hd"],
];

const STYLES: { t: string; i: FeatureIcon }[] = [
  { t: "Buffet", i: "cloche" }, { t: "Plated", i: "plate" }, { t: "Thali", i: "thali" }, { t: "Live Stations", i: "flame" },
  { t: "Food Stalls", i: "stall" }, { t: "Family Style", i: "family" }, { t: "Butler Service", i: "butler" }, { t: "Full-Service", i: "badge" },
];

const DIETS: { t: string; i: FeatureIcon }[] = [
  { t: "Veg", i: "leaf" }, { t: "Non-Veg", i: "drumstick" }, { t: "Jain", i: "hand" }, { t: "Satvik", i: "flame" },
  { t: "Vegan", i: "sprout" }, { t: "No Onion & Garlic", i: "garlic" }, { t: "Gluten-Free", i: "wheat" }, { t: "Allergy-Friendly", i: "shield" },
];

const TRUST: { t: string; i: FeatureIcon }[] = [
  { t: "Verified caterers", i: "shield" },
  { t: "Per-plate pricing", i: "rupee" },
  { t: "Custom menus", i: "menu" },
  { t: "Booking support", i: "headset" },
];

const STEPS = ["Tell us your event", "Compare caterers", "Taste the food", "Confirm & relax"];

/** Photo-card rows are grids at every width, so no label is cut at the screen edge. */
const grid = "grid gap-2.5 sm:gap-3";

/** Left-aligned section header with an optional "See all" link — food-app style. */
function Rail({ title, sub, href, children, className = "" }: { title: string; sub?: string; href?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`pt-7 sm:pt-9 ${className}`}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-sans text-[1.12rem] font-bold leading-tight tracking-tight text-ink sm:text-[1.4rem]">{title}</h2>
          {sub && <p className="mt-0.5 text-[12.5px] leading-snug sm:text-[13.5px]">{sub}</p>}
        </div>
        {href && (
          <Link href={href} className="focus-ring inline-flex shrink-0 items-center gap-1 rounded-full text-[13px] font-semibold text-maroon">
            See all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Big circular photo + label (cuisines, services) — sized for CircleRail:
 *  ~3⅓ per screen on phones, ~4½ on tablets, exactly 5 per row on desktop. */
function Circle({ label, image, href }: { label: string; image: string; href: string }) {
  return (
    <Link
      href={href}
      className="focus-ring group flex w-[calc((100%-3rem)/3.3)] shrink-0 snap-start flex-col items-center gap-2 rounded-2xl text-center sm:w-[calc((100%-6rem)/4.4)] lg:w-[calc((100%-8rem)/5)] lg:gap-3"
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-full shadow-card ring-2 ring-cream">
        <Image src={image} alt="" fill sizes="(min-width:1024px) 220px, (min-width:640px) 160px, 120px" className="object-cover transition duration-300 group-hover:scale-[1.06]" />
      </span>
      <span className="text-[13px] font-semibold leading-tight sm:text-[14.5px] lg:text-[16px]">{label}</span>
    </Link>
  );
}

/** Photo card with the label laid over a black fade (occasions, counters). */
function Tile({ label, image, href, ratio = "aspect-[4/5]" }: { label: string; image: string; href: string; ratio?: string }) {
  return (
    <Link href={href} className={`focus-ring group relative block w-full min-w-0 overflow-hidden rounded-[14px] shadow-card ${ratio}`}>
      <Image src={image} alt="" fill sizes="(min-width:1024px) 200px, 160px" className="object-cover transition duration-300 group-hover:scale-[1.06]" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-[linear-gradient(to_top,rgba(0,0,0,0.82),rgba(0,0,0,0))]" />
      <span className="absolute inset-x-1.5 bottom-1.5 break-words text-[11.5px] font-bold leading-tight text-white sm:inset-x-2 sm:bottom-2 sm:text-[13.5px]">{label}</span>
    </Link>
  );
}

function Chip({ icon, label, href }: { icon: FeatureIcon; label: string; href?: string }) {
  const cls = "inline-flex items-center gap-1.5 rounded-full border border-cream bg-white px-2.5 py-1.5 text-[12px] font-semibold leading-tight sm:px-3 sm:text-[12.5px]";
  const inner = (
    <>
      <Icon name={icon} className="h-4 w-4 shrink-0 text-maroon" />
      {label}
    </>
  );
  return href ? (
    <Link href={href} className={`focus-ring ${cls} transition hover:border-maroon hover:text-maroon`}>
      {inner}
    </Link>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

export default function CateringLanding() {
  const tiers = packages.filter((p) => ["silver", "gold", "platinum", "custom"].includes(p.id));

  return (
    <div className="bg-white pb-10 text-ink sm:pb-14">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-[calc(88px+var(--safe-top))] lg:pt-[calc(92px+var(--safe-top))] md:bg-[linear-gradient(100deg,rgba(240,208,158,0.22)_0%,rgba(255,255,255,0)_55%)]">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[58%] md:block" style={heroFade}>
          <Image src={img("hero")} alt="" fill priority sizes="60vw" className="object-cover object-center" />
        </div>

        {/* Phone: one compact photo card with copy on a black fade */}
        <div className="px-4 md:hidden">
          <div className="relative h-[220px] overflow-hidden rounded-[18px] shadow-card">
            <Image src={img("hero")} alt="" fill priority sizes="100vw" className="object-cover object-[70%_center]" />
            <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.85)_0%,rgba(0,0,0,0.55)_55%,rgba(0,0,0,0.1)_100%)]" />
            <div className="absolute inset-x-4 bottom-4 text-white">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-cream">Catering Services</p>
              <h1 className="mt-1 text-balance font-sans text-[clamp(1.35rem,6.6vw,1.6rem)] font-bold leading-[1.12] tracking-tight">Catering for Every Celebration</h1>
              <p className="mt-1 text-[12.5px] leading-snug">Trusted caterers, curated menus &amp; live counters.</p>
            </div>
          </div>
        </div>

        {/* Desktop: copy left, photo fading in right */}
        <div className="relative mx-auto hidden max-w-[1200px] px-6 md:block">
          <div className="max-w-[520px] pb-14 pt-8">
            <p className="mb-2 text-[12.5px] font-semibold uppercase tracking-[0.22em] text-maroon">Catering Services</p>
            <h1 className="mb-3 font-sans text-[clamp(2.2rem,3.6vw,3rem)] font-bold leading-[1.08] tracking-tight text-maroon">Catering for Every Celebration</h1>
            <p className="mb-5 max-w-[30em] text-[15.5px] leading-relaxed">Trusted caterers, curated menus, live food counters and complete catering — for intimate gatherings to grand weddings.</p>
            <div className="flex flex-wrap gap-3">
              <Button href={FIND} size="lg" className="rounded-full!" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Find Caterers
              </Button>
              <Button href={QUOTE} size="lg" variant="secondary" className="rounded-full! bg-white">
                Get a Quote
              </Button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        {/* ── Finder ───────────────────────────────────────────── */}
        <div className="mt-3 md:-mt-10">
          <CateringFinder />
        </div>

        {/* ── Trust strip ──────────────────────────────────────── */}
        <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 px-1 text-[12px] font-semibold sm:flex sm:justify-center sm:gap-8 sm:px-0 sm:text-[13px]">
          {TRUST.map((w) => (
            <li key={w.t} className="flex items-center gap-1.5">
              <Icon name={w.i} className="h-4 w-4 shrink-0 text-maroon" />
              {w.t}
            </li>
          ))}
        </ul>

        {/* ── What are you looking for? ────────────────────────── */}
        <Rail title="What are you looking for?" href={FIND}>
          <CircleRail>
            {SERVICES.map((s) => (
              <Circle key={s.t} label={s.t} image={img(s.i)} href={s.href} />
            ))}
          </CircleRail>
        </Rail>

        {/* ── Occasions ────────────────────────────────────────── */}
        <Rail title="Catering by occasion" href={FIND}>
          <div className={`${grid} grid-cols-3 sm:grid-cols-5 lg:grid-cols-9`}>
            {OCCASIONS.map(([t, i]) => (
              <Tile key={t} label={t} image={img(i)} href={FIND} ratio="aspect-[4/3] lg:aspect-[4/5]" />
            ))}
          </div>
        </Rail>

        {/* ── Cuisines ─────────────────────────────────────────── */}
        <Rail title="Explore by cuisine" href={FIND}>
          <CircleRail>
            {CUISINES.map(([t, i]) => (
              <Circle key={t} label={t} image={img(i)} href={`/vendors?cuisine=${encodeURIComponent(t)}`} />
            ))}
          </CircleRail>
        </Rail>

        {/* ── Packages ─────────────────────────────────────────── */}
        <Rail title="Catering packages" sub="Per-plate rates from verified caterers" href="/service-packages">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
            {tiers.map((p) => (
              <Link
                key={p.id}
                href={p.id === "custom" ? "/book/stall" : "/service-packages"}
                className="focus-ring group flex min-w-0 flex-col rounded-[14px] border border-cream bg-white p-3 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop"
              >
                <p className="text-[15px] font-bold leading-tight text-maroon">{p.name}</p>
                <p className="mt-0.5 text-[11.5px] leading-snug">{p.tagline}</p>
                <ul className="mt-2 flex-1 space-y-1 text-[11.5px] leading-snug">
                  {(p.differentiator ?? []).slice(0, 2).map((f) => (
                    <li key={f} className="flex gap-1">
                      <Icon name="check" className="mt-px h-3.5 w-3.5 shrink-0 text-maroon" />
                      <span className="min-w-0">{f}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2.5 border-t border-dashed border-cream pt-2 text-[17px] font-bold leading-tight">
                  {p.id === "custom" ? "Per stall" : <TierPrice id={p.id} fallback={p.price} />}
                  {p.id !== "custom" && <span className="text-[11.5px] font-semibold"> {p.unit}</span>}
                </p>
              </Link>
            ))}
            <Link
              href={QUOTE}
              className="focus-ring col-span-2 flex flex-col justify-between rounded-[14px] bg-maroon p-3 text-white shadow-card transition hover:-translate-y-0.5 hover:shadow-pop lg:col-span-1"
            >
              <span>
                <span className="block text-[15px] font-bold leading-tight">Custom Menu</span>
                <span className="mt-1 block text-[11.5px] leading-snug">Your dishes, service style &amp; add-ons — quoted for you.</span>
              </span>
              <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold">
                Get a quote <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>
        </Rail>

        {/* ── Live counters ────────────────────────────────────── */}
        <Rail title="Popular live counters" sub="Add a little theatre to your food" href="/book/stall">
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12 lg:gap-2.5">
            {COUNTERS.map(([t, i]) => (
              <Tile key={t} label={t} image={img(i)} href="/book/stall" ratio="aspect-square" />
            ))}
          </div>
        </Rail>

        {/* ── Service style + dietary (chips) ──────────────────── */}
        <section className="mt-7 grid gap-4 rounded-[18px] bg-cream/25 p-4 sm:mt-9 sm:p-5 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0">
            <h2 className="mb-2.5 font-sans text-[15px] font-bold leading-tight sm:text-[16px]">Serve it your way</h2>
            <div className="flex flex-wrap gap-2">
              {STYLES.map((s) => (
                <Chip key={s.t} icon={s.i} label={s.t} />
              ))}
            </div>
          </div>
          <div className="min-w-0">
            <h2 className="mb-2.5 font-sans text-[15px] font-bold leading-tight sm:text-[16px]">Every diet covered</h2>
            <div className="flex flex-wrap gap-2">
              {DIETS.map((d) => (
                <Chip key={d.t} icon={d.i} label={d.t} href={d.t === "Veg" || d.t === "Jain" ? "/vendors?diet=Veg" : d.t === "Non-Veg" ? "/vendors?diet=Non-Veg" : undefined} />
              ))}
            </div>
          </div>
        </section>

        {/* ── How it works (slim) ──────────────────────────────── */}
        <section className="pt-7 sm:pt-9">
          <h2 className="mb-3 font-sans text-[1.12rem] font-bold leading-tight tracking-tight sm:text-[1.4rem]">How it works</h2>
          <ol className="grid grid-cols-4 gap-2 sm:gap-4">
            {STEPS.map((s, i) => (
              <li key={s} className="relative flex flex-col items-center text-center">
                {i < STEPS.length - 1 && <span aria-hidden className="absolute left-1/2 top-4 h-px w-full border-t border-dashed border-maroon" />}
                <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-maroon text-[13px] font-bold text-white ring-4 ring-white">{i + 1}</span>
                <span className="mt-1.5 text-balance text-[11px] font-semibold leading-tight sm:text-[13px]">{s}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* ── Closing banner ───────────────────────────────────── */}
        <section className="mt-7 overflow-hidden rounded-[18px] bg-maroon text-white shadow-pop sm:mt-9">
          <div className="flex items-center gap-4 p-4 sm:gap-6 sm:px-8 sm:py-5">
            <div className="relative hidden h-20 w-28 shrink-0 overflow-hidden rounded-xl sm:block">
              <Image src={img("cu_rajasthani_hd")} alt="" fill sizes="112px" className="object-cover" />
            </div>
            <Lotus className="h-9 w-12 shrink-0 sm:hidden" />
            <div className="min-w-0 flex-1">
              <p className="text-[1.05rem] font-bold leading-tight sm:text-[1.45rem]">Build your perfect menu</p>
              <p className="mt-0.5 text-[12px] sm:text-[14px]">Mix cuisines, add live counters and get a custom quote.</p>
            </div>
            <div className="hidden shrink-0 gap-3 sm:flex">
              <Link href={FIND} className="focus-ring inline-flex items-center gap-2 rounded-full border border-white px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-white hover:text-maroon">
                Find Caterers
              </Link>
              <Link href={QUOTE} className="focus-ring inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-maroon transition hover:-translate-y-px">
                Get a Quote <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 px-4 pb-4 sm:hidden">
            <Link href={FIND} className="focus-ring rounded-full border border-white py-2 text-center text-[13.5px] font-semibold">
              Find Caterers
            </Link>
            <Link href={QUOTE} className="focus-ring rounded-full bg-white py-2 text-center text-[13.5px] font-semibold text-maroon">
              Get a Quote
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
