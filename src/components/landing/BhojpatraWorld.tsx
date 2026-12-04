import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { Icon, type FeatureIcon } from "@/components/landing/LandingParts";
import { SpecialButton } from "@/components/landing/CateringWays";

/**
 * The whole Bhojpatra concept in one block, closing every landing page
 * (/catering, /baina-gifts, /event-venues, /partners). A visitor from a Meta
 * ad lands on ONE service; this tells them everything else Bhojpatra does —
 * the services (same list as the home page's ServiceCards), the three ways to
 * book catering (home CateringOptions) and the trust promises — and links
 * each to its own landing page.
 *
 * Phones: service cards swipe in one row; tablets/desktop: a grid.
 */
export type WorldPage = "catering" | "venues" | "baina" | "essentials" | "partners";

const SERVICES: { id: WorldPage; title: string; text: string; img: string; href: string; cta: string }[] = [
  { id: "catering", title: "Catering", text: "Single brand stalls, multi-brand feasts, live counters & Bhojpatra Specials", img: "/landing/catering/hero_hd.jpg", href: "/catering", cta: "Explore Catering" },
  { id: "venues", title: "Venues", text: "Banquets, lawns, resorts & event spaces with real photos and prices", img: "/landing/venue/hero.jpg", href: "/event-venues", cta: "Find Venues" },
  { id: "baina", title: "Baina & Gifts", text: "Traditional Baina boxes, sweets, dry fruits & gift hampers", img: "/landing/baina/hero.jpg", href: "/baina-gifts", cta: "Shop Gifts" },
  { id: "essentials", title: "Event Essentials", text: "Décor, entertainment & allied services for the big day", img: "/gallery/event-3.jpg", href: "/event-essentials", cta: "Explore Services" },
];

const WAYS = [
  { t: "Single Brand Food Stall", s: "One verified brand, per-plate", href: "/book/stall", i: "stall" as FeatureIcon },
  { t: "Multi-Brand Feast", s: "Many cuisines, one order", href: "/book", i: "cloche" as FeatureIcon },
];

const PROMISES: { t: string; i: FeatureIcon }[] = [
  { t: "Verified vendors", i: "shield" },
  { t: "Quality assured", i: "badge" },
  { t: "Transparent pricing", i: "rupee" },
  { t: "One order, one payment", i: "menu" },
  { t: "Dedicated support", i: "headset" },
];

export default function BhojpatraWorld({ current }: { current: WorldPage }) {
  const services = SERVICES.filter((s) => s.id !== current);
  const forPartners = current === "partners";

  return (
    <section className="mt-8 sm:mt-10">
      <p className="flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.12em] text-maroon sm:text-[11.5px] sm:tracking-[0.24em]">
        <span aria-hidden className="h-px w-6 bg-maroon" />
        Har celebration, ek Bhojpatra experience
      </p>
      <h2 className="mt-1.5 font-sans text-[1.2rem] font-bold leading-tight tracking-tight sm:text-[1.6rem]">
        {forPartners ? "What customers book on Bhojpatra" : "Everything for your celebration, in one place"}
      </h2>
      <p className="mt-1 max-w-[46em] text-[12.5px] leading-snug sm:text-[14.5px]">
        Caterers, venues, Baina boxes &amp; décor — booked in one place, verified &amp; transparent.
      </p>

      {/* Services: swipe row on phones, grid from tablets */}
      <div
        className={`-mx-4 mt-3.5 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 pt-0.5 [scrollbar-width:none] sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:gap-4 [&::-webkit-scrollbar]:hidden ${
          services.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"
        }`}
      >
        {services.map((s) => (
          <Link
            key={s.id}
            href={s.href}
            className="focus-ring group flex w-[62%] max-w-[260px] shrink-0 snap-start flex-col overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-cream transition hover:-translate-y-0.5 hover:shadow-pop sm:w-auto sm:max-w-none"
          >
            <span className="relative block aspect-[16/9] w-full overflow-hidden">
              <Image src={s.img} alt="" fill quality={90} sizes="(min-width:1024px) 380px, (min-width:640px) 45vw, 72vw" className="object-cover transition duration-300 group-hover:scale-[1.05]" />
            </span>
            <span className="flex flex-1 flex-col p-3 sm:p-4">
              <span className="text-[15px] font-bold leading-tight text-maroon sm:text-[17px]">{s.title}</span>
              <span className="mt-1 flex-1 text-[12px] leading-snug sm:text-[13.5px]">{s.text}</span>
              <span className="mt-2.5 inline-flex items-center gap-1 text-[13px] font-semibold text-maroon">
                {s.cta} <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </span>
            </span>
          </Link>
        ))}
      </div>

      {/* Three ways to book catering (not repeated on /catering itself) */}
      {current !== "catering" && (
        <div className="mt-4 rounded-[16px] bg-cream/30 p-3 sm:p-4">
          <p className="text-[13px] font-bold sm:text-[15px]">Three ways to book catering</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3 sm:gap-3">
            {WAYS.map((w) => (
              <Link
                key={w.t}
                href={w.href}
                className="focus-ring flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 ring-1 ring-cream transition hover:ring-maroon"
              >
                <Icon name={w.i} className="h-5 w-5 shrink-0 text-maroon" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold leading-tight">{w.t}</span>
                  <span className="block text-[11.5px] leading-snug">{w.s}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-maroon" />
              </Link>
            ))}
            <SpecialButton className="focus-ring flex items-center gap-2.5 rounded-xl bg-maroon px-3 py-2.5 text-left text-white transition hover:-translate-y-px">
              <Icon name="badge" className="h-5 w-5 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold leading-tight">Bhojpatra Special</span>
                <span className="block text-[11.5px] leading-snug">Curated, planned with an expert</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </SpecialButton>
          </div>
        </div>
      )}

      {/* Promises */}
      <ul className="-mx-4 mt-4 flex gap-4 overflow-x-auto px-4 text-[12px] font-semibold [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:gap-x-8 sm:gap-y-2 sm:px-0 sm:text-[13.5px] [&::-webkit-scrollbar]:hidden">
        {PROMISES.map((p) => (
          <li key={p.t} className="flex shrink-0 items-center gap-1.5">
            <Icon name={p.i} className="h-4 w-4 shrink-0 text-maroon" />
            {p.t}
          </li>
        ))}
      </ul>
    </section>
  );
}
