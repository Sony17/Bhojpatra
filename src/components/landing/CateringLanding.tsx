import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui";
import CateringFinder from "@/components/landing/CateringFinder";
import CircleRail from "@/components/landing/CircleRail";
import { Icon, type FeatureIcon } from "@/components/landing/LandingParts";
import { packages } from "@/lib/data";
import CmsTierPrice from "@/components/landing/CmsTierPrice";
import BhojpatraWorld from "@/components/landing/BhojpatraWorld";
import CateringWays, { SpecialButton } from "@/components/landing/CateringWays";

/**
 * /catering — compact, food-app style catering landing (the fine-tuned
 * original; /landing/catering forwards here).
 *
 * Built like a food-delivery app (Swiggy / Zomato): on phones a clear photo
 * sits on top with the copy under it, then one search pill, filter pills, and
 * left-aligned rails ("title · See all"). EVERY section is a single sideways
 * row — swipe on phones, arrow buttons on desktop — so the page stays short
 * (≈2 phone screens of scroll, not 5). Service styles + diets became the
 * filter-pill row; how-it-works folded into the trust line.
 *
 * Photos are the HD (_hd) crops in /public/landing/catering; the hero is a
 * full-resolution crop of /hero-slides/catering-copper.jpg. Package
 * cards read the real tiers from lib/data, priced through CmsTierPrice (the same
 * admin override /book applies, so the two never disagree), and lead
 * with the per-plate rate. Brand colours only.
 */

const img = (n: string) => `/landing/catering/${n}.jpg`;
const FIND = "/vendors";
const QUOTE = "/contact";

const SERVICES = [
  { t: "Full Catering", i: "svc_full_hd", href: "/vendors?category=full-catering" },
  { t: "Buffet Packages", i: "svc_buffet_hd", href: "/service-packages" },
  { t: "Live Counters", i: "svc_live_hd", href: "/book/stall" },
  { t: "Food Stalls", i: "svc_stalls_hd", href: "/vendors?category=single-stall" },
  { t: "Desserts & Mithai", i: "svc_desserts_hd", href: "/vendors?q=sweet" },
  { t: "Beverages", i: "svc_bev_hd", href: "/vendors?q=beverage" },
];

/** Who cooks — the home page's "Food Brands" group, each with its own listing. */
const u = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=600&h=750&q=80`;
const BRANDS = [
  { t: "Multi-Brand Caterers", s: "Trusted brands, one feast", i: u("1555244162-803834f70033"), href: "/vendors?category=full-catering&q=Multi" },
  { t: "Speciality Caterers", s: "Masters of one cuisine", i: u("1633945274405-b6c8069047b0"), href: "/vendors?category=full-catering&q=Speciality" },
  { t: "Restaurant Partners", s: "Your favourite restaurants", i: u("1414235077428-338989a2e8c0"), href: "/vendors?category=full-catering&q=Restaurant" },
  { t: "Catering Brands", s: "Menus, setup & service", i: u("1600891964599-f61ba0e24092"), href: "/vendors?category=full-catering" },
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

/** Filter pills under the search — diets link to the caterer list's diet filter. */
const PILLS: { t: string; i: FeatureIcon; href: string }[] = [
  { t: "Pure Veg", i: "leaf", href: "/vendors?diet=Veg" },
  { t: "Non-Veg", i: "drumstick", href: "/vendors?diet=Non-Veg" },
  { t: "Jain", i: "hand", href: "/vendors?diet=Veg" },
  { t: "Live Stations", i: "flame", href: "/book/stall" },
  { t: "Food Stalls", i: "stall", href: "/vendors?category=single-stall" },
  { t: "Buffet", i: "cloche", href: "/service-packages" },
  { t: "Full Catering", i: "badge", href: "/vendors?category=full-catering" },
];

/** Left-aligned section header with an optional "See all" link — food-app style. */
function Rail({ title, sub, href, children }: { title: string; sub?: string; href?: string; children: ReactNode }) {
  return (
    <section className="pt-5 sm:pt-8">
      <div className="mb-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-sans text-[1.05rem] font-bold leading-tight tracking-tight text-ink sm:text-[1.35rem]">{title}</h2>
          {sub && <p className="mt-0.5 text-[12px] leading-snug sm:text-[13.5px]">{sub}</p>}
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

/** Circle photo + label (services, cuisines): ~4½ per phone screen, 7 on desktop. */
function Circle({ label, image, href }: { label: string; image: string; href: string }) {
  return (
    <Link
      href={href}
      className="focus-ring group flex w-[76px] shrink-0 snap-start flex-col items-center gap-1.5 rounded-2xl text-center sm:w-[110px] lg:w-[calc((100%-6*1.75rem)/7)] lg:gap-2.5"
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-full shadow-card ring-2 ring-cream">
        <Image src={image} alt="" fill quality={90} sizes="(min-width:1024px) 160px, (min-width:640px) 110px, 76px" className="object-cover transition duration-300 group-hover:scale-[1.06]" />
      </span>
      <span className="text-[12px] font-semibold leading-tight sm:text-[13.5px] lg:text-[15px]">{label}</span>
    </Link>
  );
}

/** Photo card with the label on a short black fade (occasions, live counters). */
function Tile({ label, image, href, size }: { label: string; image: string; href: string; size: string }) {
  return (
    <Link href={href} className={`focus-ring group relative block shrink-0 snap-start overflow-hidden rounded-[14px] shadow-card ${size}`}>
      <Image src={image} alt="" fill quality={90} sizes="(min-width:1024px) 200px, 140px" className="object-cover transition duration-300 group-hover:scale-[1.06]" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(to_top,rgba(0,0,0,0.78),rgba(0,0,0,0))]" />
      <span className="absolute inset-x-2 bottom-1.5 text-[12px] font-bold leading-tight text-white sm:bottom-2 sm:text-[14px]">{label}</span>
    </Link>
  );
}

export default function CateringLanding() {
  const tiers = packages.filter((p) => ["silver", "gold", "platinum", "custom"].includes(p.id));

  return (
    <div className="bg-white pb-8 text-ink sm:pb-12">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="pt-[calc(76px+var(--safe-top))] md:bg-[linear-gradient(100deg,rgba(240,208,158,0.25)_0%,rgba(255,255,255,0)_60%)] md:pt-[calc(88px+var(--safe-top))]">
        <div className="mx-auto grid max-w-[1200px] items-center gap-3 px-4 sm:px-6 md:grid-cols-[1fr_1.05fr] md:gap-10 md:pb-14">
          {/* Photo first on phones (clear, no overlay), right column on desktop */}
          <div className="relative aspect-[16/9] overflow-hidden rounded-[18px] shadow-card md:order-2 md:aspect-[14/9] md:rounded-[24px]">
            <Image src={img("hero_hd")} alt="Copper chafing dishes on a wedding buffet" fill priority quality={90} sizes="(min-width:768px) 600px, 100vw" className="object-cover object-[60%_center]" />
          </div>
          <div className="md:order-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-maroon md:mb-2 md:text-[12.5px] md:tracking-[0.22em]">Catering Services</p>
            <h1 className="mt-0.5 text-balance font-sans text-[1.45rem] font-bold leading-[1.12] tracking-tight text-ink md:mb-3 md:text-[clamp(2.2rem,3.6vw,3rem)] md:leading-[1.08] md:text-maroon">
              Catering for Every Celebration
            </h1>
            <p className="mt-1 text-[13px] leading-snug md:mb-5 md:max-w-[30em] md:text-[15.5px] md:leading-relaxed">
              Single brand stalls, multi-brand feasts &amp; Bhojpatra Specials<span className="hidden md:inline"> — verified food brands, one order, one payment</span>.
            </p>
            <div className="hidden flex-wrap gap-3 md:flex">
              <Button href="/book" size="lg" className="rounded-full!" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Plan Your Feast
              </Button>
              <SpecialButton className="focus-ring inline-flex items-center gap-2 rounded-full border border-maroon bg-white px-6 text-[15px] font-semibold text-maroon transition hover:bg-maroon hover:text-white">
                Bhojpatra Special
              </SpecialButton>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        {/* ── Search + filter pills ────────────────────────────── */}
        <div className="mt-3 md:-mt-7">
          <CateringFinder />
        </div>
        <div className="-mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:justify-center lg:px-0 [&::-webkit-scrollbar]:hidden">
          {PILLS.map((p) => (
            <Link
              key={p.t}
              href={p.href}
              className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full border border-cream bg-white px-3 py-1.5 text-[12.5px] font-semibold leading-tight shadow-card transition hover:border-maroon hover:text-maroon"
            >
              <Icon name={p.i} className="h-4 w-4 shrink-0 text-maroon" />
              {p.t}
            </Link>
          ))}
        </div>

        {/* ── The three ways to book (home page concept) ────────── */}
        <Rail title="Choose how you feast" sub="Three ways to book food with Bhojpatra">
          <CateringWays />
        </Rail>

        {/* ── What are you looking for? ────────────────────────── */}
        <Rail title="What are you looking for?" href={FIND}>
          <CircleRail gap="gap-3.5 sm:gap-5 lg:gap-7">
            {SERVICES.map((s) => (
              <Circle key={s.t} label={s.t} image={img(s.i)} href={s.href} />
            ))}
          </CircleRail>
        </Rail>

        {/* ── Food brands ──────────────────────────────────────── */}
        <Rail title="Food brands on Bhojpatra" sub="Verified caterers, speciality cooks & restaurants" href="/vendors?category=full-catering">
          <CircleRail gap="gap-2.5 sm:gap-3 lg:gap-4">
            {BRANDS.map((b) => (
              <Link
                key={b.t}
                href={b.href}
                className="focus-ring group relative block aspect-[4/5] w-[140px] shrink-0 snap-start overflow-hidden rounded-[14px] shadow-card sm:w-[170px] lg:w-[calc((100%-3*1rem)/4)] lg:aspect-[16/10]"
              >
                <Image src={b.i} alt="" fill sizes="(min-width:1024px) 300px, 170px" className="object-cover transition duration-300 group-hover:scale-[1.06]" />
                <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-[linear-gradient(to_top,rgba(0,0,0,0.85),rgba(0,0,0,0))]" />
                <span className="absolute inset-x-2.5 bottom-2.5 text-white">
                  <span className="block text-[13px] font-bold leading-tight sm:text-[15px]">{b.t}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-cream sm:text-[12.5px]">{b.s}</span>
                </span>
              </Link>
            ))}
          </CircleRail>
        </Rail>

        {/* ── Occasions ────────────────────────────────────────── */}
        <Rail title="Catering by occasion" href={FIND}>
          <CircleRail gap="gap-2.5 sm:gap-3 lg:gap-4">
            {OCCASIONS.map(([t, i]) => (
              <Tile key={t} label={t} image={img(i)} href={FIND} size="aspect-[4/5] w-[112px] sm:w-[140px] lg:w-[calc((100%-6*1rem)/7)]" />
            ))}
          </CircleRail>
        </Rail>

        {/* ── Packages ─────────────────────────────────────────── */}
        <Rail title="Multi-Brand Feast packages" sub="Start from a package, then build your menu" href="/service-packages">
          <CircleRail gap="gap-2.5 sm:gap-3">
            {tiers.map((p) => (
              <Link
                key={p.id}
                href={p.id === "custom" ? "/book/stall" : "/service-packages"}
                className="focus-ring group flex w-[168px] shrink-0 snap-start flex-col rounded-[14px] border border-cream bg-white p-3 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop sm:w-[200px] lg:w-[calc((100%-4*0.75rem)/5)]"
              >
                <p className="text-[15px] font-bold leading-tight text-maroon">{p.name}</p>
                <p className="mt-0.5 line-clamp-1 text-[11.5px] leading-snug">{p.tagline}</p>
                <ul className="mt-2 flex-1 space-y-1 text-[11.5px] leading-snug">
                  {(p.differentiator ?? []).slice(0, 2).map((f) => (
                    <li key={f} className="flex gap-1">
                      <Icon name="check" className="mt-px h-3.5 w-3.5 shrink-0 text-maroon" />
                      <span className="line-clamp-2 min-w-0">{f}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 border-t border-dashed border-cream pt-2 text-[17px] font-bold leading-tight">
                  {p.id === "custom" ? "Per stall" : <CmsTierPrice id={p.id} fallback={p.price} />}
                  {p.id !== "custom" && <span className="text-[11.5px] font-semibold"> {p.unit}</span>}
                </p>
              </Link>
            ))}
            <Link
              href={QUOTE}
              className="focus-ring flex w-[168px] shrink-0 snap-start flex-col justify-between rounded-[14px] bg-maroon p-3 text-white shadow-card transition hover:-translate-y-0.5 hover:shadow-pop sm:w-[200px] lg:w-[calc((100%-4*0.75rem)/5)]"
            >
              <span>
                <span className="block text-[15px] font-bold leading-tight">Custom Menu</span>
                <span className="mt-1 block text-[11.5px] leading-snug">Your dishes, service style &amp; add-ons — quoted for you.</span>
              </span>
              <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold">
                Get a quote <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </CircleRail>
        </Rail>

        {/* ── Cuisines ─────────────────────────────────────────── */}
        <Rail title="Explore by cuisine" href={FIND}>
          <CircleRail gap="gap-3.5 sm:gap-5 lg:gap-7">
            {CUISINES.map(([t, i]) => (
              <Circle key={t} label={t} image={img(i)} href={`/vendors?cuisine=${encodeURIComponent(t)}`} />
            ))}
          </CircleRail>
        </Rail>

        {/* ── Live counters ────────────────────────────────────── */}
        <Rail title="Popular live counters" sub="Add a little theatre to your food" href="/book/stall">
          <CircleRail gap="gap-2.5 sm:gap-3 lg:gap-4">
            {COUNTERS.map(([t, i]) => (
              <Tile key={t} label={t} image={img(i)} href="/book/stall" size="aspect-square w-[100px] sm:w-[124px] lg:w-[calc((100%-7*1rem)/8)]" />
            ))}
          </CircleRail>
        </Rail>

        {/* ── Rest of Bhojpatra: other services + promises ──── */}
        <BhojpatraWorld current="catering" />

        {/* ── Closing banner (premium) ─────────────────────────── */}
        <section className="relative mt-5 overflow-hidden rounded-[22px] bg-cream text-black shadow-pop ring-1 ring-maroon/25 sm:mt-7">
          {/* Photo: top band on phones, right half on desktop — fades into black */}
          <div className="relative h-[150px] sm:absolute sm:inset-y-0 sm:right-0 sm:h-auto sm:w-[62%]">
            <Image src={img("banner_hd")} alt="A server setting a wedding table" fill quality={90} sizes="(min-width:640px) 680px, 100vw" className="object-cover object-[60%_30%]" />
            <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,#F0D09E_0%,rgba(240,208,158,0.5)_35%,rgba(240,208,158,0)_70%)] sm:bg-[linear-gradient(to_right,#F0D09E_0%,rgba(240,208,158,0.85)_14%,rgba(240,208,158,0.4)_34%,rgba(240,208,158,0)_60%)]" />
          </div>

          <div className="relative -mt-8 px-5 pb-5 sm:mt-0 sm:max-w-[54%] sm:px-9 sm:py-9 lg:px-12 lg:py-11">
            <p className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.28em] text-maroon sm:text-[11.5px]">
              <span aria-hidden className="h-px w-6 bg-maroon" />
              Bhojpatra Special
            </p>
            <h2 className="mt-2 text-balance font-display text-[1.9rem] leading-[1.05] text-black sm:text-[2.6rem] lg:text-[3rem]">
              your menu, <span className="text-maroon">crafted</span> for you
            </h2>
            <p className="mt-2 max-w-[28em] text-[12.5px] leading-relaxed text-black sm:text-[14.5px]">
              Curated catering for weddings and large celebrations — tell us your event and a Bhojpatra expert plans the menu, service and quote with you.
            </p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11.5px] font-semibold sm:mt-4 sm:text-[13px]">
              {["Curated wedding menus", "Planned with an expert", "Fits your guests & budget"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Icon name="check" className="h-3.5 w-3.5 shrink-0 text-maroon" />
                  {t}
                </li>
              ))}
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:flex sm:gap-3">
              <SpecialButton
                className="focus-ring inline-flex items-center justify-center gap-1.5 rounded-full bg-maroon px-4 py-2.5 text-[13.5px] font-bold text-white shadow-card transition hover:-translate-y-px sm:px-6 sm:text-[14.5px]"
              >
                <span className="sm:hidden">Custom Plan</span>
                <span className="hidden sm:inline">Get a Custom Plan</span> <ArrowRight className="h-4 w-4" />
              </SpecialButton>
              <Link
                href={FIND}
                className="focus-ring inline-flex items-center justify-center rounded-full border border-maroon bg-white px-4 py-2.5 text-[13.5px] font-semibold text-maroon transition hover:bg-maroon hover:text-white sm:px-6 sm:text-[14.5px]"
              >
                Find Caterers
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
