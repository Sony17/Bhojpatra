import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui";
import CateringFinder from "@/components/landing/CateringFinder";
import { Icon, Lotus, SectionTitle, cardBase, type FeatureIcon } from "@/components/landing/LandingParts";
import { packages } from "@/lib/data";
import CmsTierPrice from "@/components/landing/CmsTierPrice";

/**
 * /landing/catering — the full catering landing page: hero, caterer finder,
 * service types, occasions + service styles, cuisines + custom menu, live
 * counters, packages + dietary needs, why us + how it works, closing banner.
 *
 * Photos are crops of the approved mockup in /public/landing/catering. Package
 * cards read the real tiers from lib/data (never invented prices). Brand
 * colours only; on phones every two-up panel stacks and wide rows scroll.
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
  { t: "Full-Service Catering", d: "End-to-end food planning, preparation, setup and service.", i: "svc_full", href: "/vendors?category=full-catering" },
  { t: "Buffet Packages", d: "Curated buffet spreads for every guest count and budget.", i: "svc_buffet", href: "/service-packages" },
  { t: "Live Food Counters", d: "Freshly prepared food at live stations.", i: "svc_live", href: "/book/stall" },
  { t: "Food Stalls", d: "Individual food stalls with popular snacks and cuisines.", i: "svc_stalls", href: "/vendors?category=single-stall" },
  { t: "Desserts & Mithai", d: "Traditional sweets, desserts and signature treats.", i: "svc_desserts", href: "/vendors?q=sweet" },
  { t: "Beverage Stations", d: "Mocktails, juices, tea, coffee and welcome drinks.", i: "svc_bev", href: "/vendors?q=beverage" },
];

const OCCASIONS = [
  ["Wedding", "occ_wedding"], ["Engagement", "occ_engagement"], ["Sangeet", "occ_sangeet"], ["Mehendi", "occ_mehendi"], ["Haldi", "occ_haldi"],
  ["Birthday", "occ_birthday"], ["Anniversary", "occ_anniversary"], ["Corporate", "occ_corporate"], ["Social & Family", "occ_social"],
];

const STYLES: { t: string; d: string; i: FeatureIcon }[] = [
  { t: "Buffet", d: "Self-service food arrangement", i: "cloche" },
  { t: "Plated Service", d: "Individual meals served at tables", i: "plate" },
  { t: "Thali Service", d: "Complete meal in a traditional style", i: "thali" },
  { t: "Live Stations", d: "Food prepared fresh at the event", i: "flame" },
  { t: "Food Stalls", d: "Dedicated counters for specific items", i: "stall" },
  { t: "Family Style", d: "Shared dishes at dining tables", i: "family" },
  { t: "Butler Service", d: "Staff serve food to guests", i: "butler" },
  { t: "Full-Service", d: "Food, staff, setup and service management", i: "badge" },
];

const CUISINES = [
  ["North Indian", "cu_north"], ["Awadhi", "cu_awadhi"], ["Mughlai", "cu_mughlai"], ["South Indian", "cu_south"], ["Rajasthani", "cu_rajasthani"], ["Chinese", "cu_chinese"],
  ["Italian", "cu_italian"], ["Continental", "cu_continental"], ["Street Food", "cu_street"], ["Asian", "cu_asian"], ["Fusion", "cu_fusion"], ["Gujarati", "cu_gujarati"],
];

const COUNTERS = [
  ["Chaat", "lc_chaat"], ["Tandoor", "lc_tandoor"], ["Dosa", "lc_dosa"], ["Pasta", "lc_pasta"], ["Chinese", "lc_chinese"], ["Pizza", "lc_pizza"],
  ["BBQ & Grill", "lc_bbq"], ["Jalebi", "lc_jalebi"], ["Kulfi", "lc_kulfi"], ["Waffles", "lc_waffles"], ["Mocktails", "lc_mocktails"], ["Tea & Coffee", "lc_tea"],
];

const DIETS: { t: string; i: FeatureIcon }[] = [
  { t: "Vegetarian", i: "leaf" }, { t: "Non-Vegetarian", i: "drumstick" }, { t: "Jain Food", i: "hand" }, { t: "Satvik Food", i: "flame" },
  { t: "Vegan", i: "sprout" }, { t: "No Onion & No Garlic", i: "garlic" }, { t: "Gluten-Free", i: "wheat" }, { t: "Allergy-Friendly", i: "shield" },
];

const WHY: { t: string; d: string; i: FeatureIcon }[] = [
  { t: "Verified Partners", d: "Trusted & reviewed caterers", i: "shield" },
  { t: "Multiple Choices", d: "Cuisines, menus & service styles", i: "heart" },
  { t: "Transparent Pricing", d: "Compare per-plate rates & inclusions", i: "rupee" },
  { t: "Custom Menus", d: "Personalise to your taste & budget", i: "menu" },
  { t: "Booking Support", d: "End-to-end assistance & coordination", i: "headset" },
];

const STEPS = ["Tell Us About Your Event", "Explore & Compare Caterers", "Arrange Food Tasting", "Confirm Your Booking"];

/** White rounded panel with a left-aligned title — the mockup's section box. */
function Panel({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-[18px] border border-cream/70 bg-white p-4 shadow-card sm:p-5 ${className}`}>
      <h2 className="mb-4 font-sans text-[1.25rem] font-bold leading-tight tracking-tight text-maroon sm:text-[1.45rem]">{title}</h2>
      {children}
    </section>
  );
}

function PhotoTile({ label, image, href, ratio = "16 / 10", small = false }: { label: string; image: string; href: string; ratio?: string; small?: boolean }) {
  return (
    <Link href={href} className={`focus-ring group flex flex-col overflow-hidden ${cardBase}`}>
      <span className="relative block w-full overflow-hidden" style={{ aspectRatio: ratio }}>
        <Image src={image} alt="" fill sizes="(min-width:1024px) 180px, 40vw" className="object-cover transition duration-300 group-hover:scale-[1.05]" />
      </span>
      <span className={`px-1 py-2 text-center font-semibold leading-tight text-maroon ${small ? "text-[12px] lg:text-[11.5px]" : "text-[12.5px] sm:text-[13.5px]"}`}>{label}</span>
    </Link>
  );
}

export default function CateringLanding() {
  const tiers = packages.filter((p) => ["silver", "gold", "platinum", "custom"].includes(p.id));

  return (
    <div className="bg-white pb-12 text-ink sm:pb-16">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-[linear-gradient(100deg,rgba(240,208,158,0.22)_0%,rgba(255,255,255,0)_55%)]">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[60%] md:block" style={heroFade}>
          <Image src={img("hero")} alt="" fill priority sizes="60vw" className="object-cover object-center" />
        </div>
        <div className="relative mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="max-w-[560px] py-6 md:pb-20 md:pt-12">
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.22em] text-maroon md:text-[13px]">Catering Services</p>
            <h1 className="mb-3 font-sans text-[clamp(1.9rem,7.4vw,2.4rem)] font-bold leading-[1.08] tracking-tight text-maroon md:text-[clamp(2.4rem,4vw,3.4rem)]">
              Catering for
              <br />
              Every Celebration
            </h1>
            <p className="mb-5 max-w-[32em] text-[14.5px] leading-relaxed md:text-[16px]">
              From intimate family gatherings to grand weddings, discover trusted caterers, curated menus, live food counters and complete catering services.
            </p>
            <ul className="mb-6 flex flex-wrap gap-x-6 gap-y-3 text-[13px] leading-tight">
              {([["shield", "Verified", "Caterers"], ["cloche", "Custom", "Menus"], ["chef", "Live Food", "Experiences"]] as const).map(([i, a, b]) => (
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
              <Button href={FIND} size="lg" className="rounded-full!" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Find Caterers
              </Button>
              <Button href={QUOTE} size="lg" variant="secondary" className="rounded-full! bg-white">
                Get a Quote
              </Button>
            </div>
          </div>
        </div>
        <div className="relative aspect-[16/8] w-full md:hidden">
          <Image src={img("hero")} alt="" fill priority sizes="100vw" className="object-cover" />
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        {/* ── Finder ───────────────────────────────────────────── */}
        <div className="-mt-4 md:-mt-12">
          <CateringFinder />
        </div>

        {/* ── Everything you need ──────────────────────────────── */}
        <section className="pt-9 sm:pt-12">
          <SectionTitle lines>Everything You Need for a Perfect Food Experience</SectionTitle>
          <p className="-mt-2 mb-5 text-center text-[14px] sm:-mt-3 sm:text-[15px]">Choose from complete catering solutions to individual food experiences.</p>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
            {SERVICES.map((s) => (
              <Link key={s.t} href={s.href} className={`focus-ring group flex w-[46%] shrink-0 snap-start flex-col overflow-hidden sm:w-[30%] lg:w-auto ${cardBase}`}>
                <span className="relative block aspect-[16/10] w-full overflow-hidden">
                  <Image src={img(s.i)} alt="" fill sizes="(min-width:1024px) 190px, 46vw" className="object-cover transition duration-300 group-hover:scale-[1.05]" />
                </span>
                <span className="flex flex-1 flex-col items-center px-2.5 pb-3 pt-2.5 text-center">
                  <span className="text-[15px] font-bold leading-tight text-maroon">{s.t}</span>
                  <span className="mt-1 text-[12px] leading-snug">{s.d}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* ── Occasions | Service styles ───────────────────────── */}
        <div className="grid gap-5 pt-8 lg:grid-cols-[1.05fr_1fr]">
          <Panel title="Food Arrangements for Every Occasion">
            <div className="flex flex-wrap justify-center gap-2.5">
              {OCCASIONS.map(([t, i]) => (
                <div key={t} className="w-[calc((100%-1.25rem)/3)] sm:w-[calc((100%-2.5rem)/5)]">
                  <PhotoTile label={t} image={img(i)} href={FIND} ratio="16 / 9" />
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Choose Your Food Service Style">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {STYLES.map((s) => (
                <div key={s.t} className="flex flex-col items-center rounded-[14px] border border-cream/70 bg-white px-2 py-3 text-center shadow-card">
                  <Icon name={s.i} className="h-7 w-7 text-maroon" />
                  <span className="mt-1.5 text-[13.5px] font-bold leading-tight text-maroon">{s.t}</span>
                  <span className="mt-0.5 text-[11.5px] leading-snug">{s.d}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* ── Cuisines | Build your menu ───────────────────────── */}
        <div className="grid gap-5 pt-5 lg:grid-cols-[1.05fr_1fr]">
          <Panel title="Explore by Cuisine">
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {CUISINES.map(([t, i]) => (
                <PhotoTile key={t} label={t} image={img(i)} href={`/vendors?cuisine=${encodeURIComponent(t)}`} ratio="2 / 1" small />
              ))}
            </div>
          </Panel>
          <Panel title="Build Your Perfect Menu">
            <div className="grid items-center gap-5 sm:grid-cols-[1fr_1.1fr]">
              <div className="relative aspect-[5/4] w-full overflow-hidden rounded-[14px]">
                <Image src={img("menu_thali")} alt="A full thali of curated dishes" fill sizes="(min-width:1024px) 260px, 90vw" className="object-cover" />
              </div>
              <div>
                <ul className="space-y-2.5 text-[14px]">
                  {["Choose dishes from multiple cuisines", "Add live counters and food stalls", "Select your service style", "Get a customised quote"].map((p) => (
                    <li key={p} className="flex items-center gap-2.5">
                      <Icon name="check" className="h-[18px] w-[18px] shrink-0 text-maroon" />
                      {p}
                    </li>
                  ))}
                </ul>
                <Button href={QUOTE} size="lg" className="mt-5 w-full rounded-full!" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Create My Custom Menu
                </Button>
              </div>
            </div>
          </Panel>
        </div>

        {/* ── Live counters (red band) ─────────────────────────── */}
        <section className="mt-6 overflow-hidden rounded-[18px] bg-maroon shadow-pop">
          <div className="px-5 pb-3 pt-5 text-white sm:px-7">
            <h2 className="font-sans text-[1.35rem] font-bold leading-tight sm:text-[1.75rem]">Popular Live Food Counters</h2>
            <p className="mt-1 text-[13px] sm:text-[14px]">Add a little theatre to your food with live cooking experiences.</p>
          </div>
          <div className="bg-white px-3 py-3 sm:px-4">
            <div className="-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:-mx-4 sm:px-4 lg:mx-0 lg:grid lg:grid-cols-12 lg:overflow-visible lg:px-0">
              {COUNTERS.map(([t, i]) => (
                <div key={t} className="w-[26%] shrink-0 snap-start sm:w-[16%] lg:w-auto">
                  <PhotoTile label={t} image={img(i)} href="/book/stall" ratio="4 / 3" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Packages | Dietary ───────────────────────────────── */}
        <div className="grid gap-5 pt-6 lg:grid-cols-[1.45fr_1fr]">
          <Panel title="Catering Packages for Every Celebration">
            <div className="-mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
              {tiers.map((p) => (
                <div key={p.id} className="flex w-[44%] shrink-0 snap-start flex-col rounded-[14px] border border-cream/70 bg-white p-3 shadow-card sm:w-[30%] lg:w-auto">
                  <p className="text-center text-[15px] font-bold leading-tight text-maroon">{p.name}</p>
                  <p className="mt-0.5 text-center text-[11.5px] leading-tight">{p.tagline}</p>
                  <ul className="mt-3 flex-1 space-y-1.5 text-[11.5px] leading-snug">
                    {(p.differentiator ?? []).slice(0, 3).map((f) => (
                      <li key={f} className="flex gap-1.5">
                        <Icon name="check" className="mt-px h-3.5 w-3.5 shrink-0 text-maroon" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-[11px]">{p.id === "custom" ? "Priced per stall" : "Starting from"}</p>
                  <p className="text-[17px] font-bold leading-tight text-maroon">
                    {p.id === "custom" ? "Stall rate" : <CmsTierPrice id={p.id} fallback={p.price} />}
                    <span className="text-[11.5px] font-semibold"> {p.unit}</span>
                  </p>
                </div>
              ))}
              <div className="flex w-[44%] shrink-0 snap-start flex-col rounded-[14px] border border-cream/70 bg-white p-3 shadow-card sm:w-[30%] lg:w-auto">
                <p className="text-center text-[15px] font-bold leading-tight text-maroon">Custom Package</p>
                <p className="mt-0.5 text-center text-[11.5px] leading-tight">Made to your requirements</p>
                <ul className="mt-3 flex-1 space-y-1.5 text-[11.5px] leading-snug">
                  {["Choose your menu", "Select service style", "Add-on experiences"].map((f) => (
                    <li key={f} className="flex gap-1.5">
                      <Icon name="check" className="mt-px h-3.5 w-3.5 shrink-0 text-maroon" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href={QUOTE} className="focus-ring mt-3 rounded-lg bg-maroon px-2 py-2 text-center text-[12px] font-semibold text-white">
                  Get a Custom Quote
                </Link>
              </div>
            </div>
          </Panel>
          <Panel title="Dietary & Special Requirements">
            <div className="grid grid-cols-4 gap-2.5">
              {DIETS.map((d) => (
                <div key={d.t} className="flex flex-col items-center justify-center gap-1.5 rounded-[14px] border border-cream/70 bg-white px-1 py-3 text-center shadow-card">
                  <Icon name={d.i} className="h-7 w-7 text-maroon" />
                  <span className="text-[11.5px] font-semibold leading-tight">{d.t}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* ── Why | How ────────────────────────────────────────── */}
        <div className="grid gap-5 pt-5 lg:grid-cols-[1.45fr_1fr]">
          <Panel title="Why Choose Bhojpatra?">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {WHY.map((w) => (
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
              {STEPS.map((s, i) => (
                <li key={s} className="flex flex-1 items-start">
                  <span className="flex flex-1 flex-col items-center text-center">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-maroon text-[14px] font-bold text-white">{i + 1}</span>
                    <span className="mt-2 text-[11.5px] leading-snug">{s}</span>
                  </span>
                  {i < STEPS.length - 1 && <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-maroon" />}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        {/* ── Closing banner ───────────────────────────────────── */}
        <section className="mt-6 flex flex-col items-center gap-4 rounded-[18px] bg-maroon px-6 py-6 text-center text-white shadow-pop md:flex-row md:gap-7 md:px-12 md:text-left">
          <Lotus className="h-10 w-16 shrink-0 md:h-12 md:w-20" />
          <div className="md:flex-1">
            <p className="text-[1.3rem] font-bold leading-tight md:text-[1.6rem]">Ready to Plan Your Food Experience?</p>
            <p className="mt-1 text-[13px] md:text-[15px]">Find trusted caterers, compare menus and book with confidence.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href={FIND} className="focus-ring inline-flex items-center gap-2 rounded-full border border-white px-6 py-2.5 text-[15px] font-semibold text-white transition hover:bg-white hover:text-maroon">
              Find Caterers <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href={QUOTE} className="focus-ring inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-[15px] font-semibold text-maroon transition hover:-translate-y-px">
              Get a Quote
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
