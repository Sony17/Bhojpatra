import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui";
import {
  FeatureStrip,
  Icon,
  LandingHero,
  Lotus,
  SectionTitle,
  cardBase,
  type FeatureIcon,
} from "@/components/landing/LandingParts";

/**
 * Partner landing (/landing/partners): the fourth page in the landing family.
 * Same hero + feature strip as the service pages, then the two partner
 * programmes (Vendor / Referrer), who can join, and a red closing banner.
 * Phone: programmes collapse to compact link rows and "Who can join" drops,
 * matching the mobile reference.
 */

const VENDOR_HREF = "/signup?type=vendor";
const REFERRER_HREF = "/signup?type=partner";

const decorFade: CSSProperties = {
  maskImage:
    "linear-gradient(to right, transparent 0%, #000 45%), linear-gradient(to top, transparent 0%, #000 45%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0%, #000 45%), linear-gradient(to top, transparent 0%, #000 45%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
};

type Program = {
  icon: FeatureIcon;
  tag: string;
  title: string;
  text: string;
  short: string;
  points: string[];
  cta: string;
  href: string;
  decor: string;
};

const PROGRAMS: Program[] = [
  {
    icon: "store",
    tag: "For Businesses",
    title: "Register as Vendor",
    text: "List your services, showcase menus or venues, get enquiries, and grow bookings.",
    short: "List your services, get enquiries and grow bookings.",
    points: [
      "Create your business profile",
      "Showcase menus, packages & photos",
      "Receive verified leads & enquiries",
      "Manage bookings & customer communication",
    ],
    cta: "Register as Vendor",
    href: VENDOR_HREF,
    decor: "/landing/cat_hero.jpg",
  },
  {
    icon: "users",
    tag: "For Individuals & Partners",
    title: "Become a Referrer",
    text: "Refer clients, and earn rewards on every successful booking.",
    short: "Refer clients and earn rewards on every successful booking.",
    points: [
      "Refer clients for catering, gifts or venues",
      "Earn attractive referral commissions",
      "Track referrals and earnings online",
      "Ideal for planners, freelancers & networks",
    ],
    cta: "Register as Referrer",
    href: REFERRER_HREF,
    decor: "/landing/gif_hero.jpg",
  },
];

const WHO: { icon: FeatureIcon; title: string; sub: string }[] = [
  { icon: "utensils", title: "Caterers & Food Brands", sub: "(Multi-brand, live stalls, single stalls)" },
  { icon: "gift", title: "Baina & Gift Vendors", sub: "(Gift boxes, dry fruits, sweets, hampers)" },
  { icon: "building", title: "Venue Owners", sub: "(Banquets, lawns, resorts, destinations)" },
];

function ProgramCard({ p }: { p: Program }) {
  return (
    <div className="relative flex flex-col overflow-hidden rounded-[18px] border border-cream bg-[linear-gradient(160deg,rgba(240,208,158,0.28)_0%,rgba(255,255,255,1)_60%)] p-8 shadow-card">
      <div className="pointer-events-none absolute right-0 top-0 h-[46%] w-[48%]" style={decorFade}>
        <Image src={p.decor} alt="" fill sizes="280px" className="object-cover object-right-top" />
      </div>
      <div className="relative flex items-center gap-4">
        <Icon name={p.icon} className="h-10 w-10 text-maroon" />
        <span className="rounded-full bg-cream/60 px-3 py-1 text-[12.5px] font-semibold text-maroon">{p.tag}</span>
      </div>
      <h3 className="relative mt-5 font-sans text-[1.9rem] font-bold leading-tight tracking-tight text-maroon">{p.title}</h3>
      <p className="relative mt-2 max-w-[24em] text-[15.5px] leading-relaxed">{p.text}</p>
      <ul className="relative mt-6 space-y-2.5 text-[15px]">
        {p.points.map((pt) => (
          <li key={pt} className="flex items-center gap-3">
            <Icon name="check" className="h-[18px] w-[18px] shrink-0 text-maroon" />
            {pt}
          </li>
        ))}
      </ul>
      <Button
        href={p.href}
        size="lg"
        className="relative mt-8 w-full rounded-full!"
        rightIcon={<ArrowRight className="h-4 w-4" />}
      >
        {p.cta}
      </Button>
    </div>
  );
}

function ProgramRow({ p }: { p: Program }) {
  return (
    <Link href={p.href} className={`focus-ring flex items-center gap-4 px-4 py-4 ${cardBase}`}>
      <Icon name={p.icon} className="h-9 w-9 shrink-0 text-maroon" />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold text-maroon">{p.title}</span>
        <span className="mt-0.5 block text-[12.5px] leading-snug">{p.short}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-maroon" />
    </Link>
  );
}

export default function PartnerProgramLanding() {
  return (
    <div className="bg-white pb-12 text-ink sm:pb-16">
      <LandingHero
        eyebrow="Join Bhojpatra"
        line1="Grow Your Business"
        line2={
          <>
            <span className="text-ink">with</span> Bhojpatra
          </>
        }
        sub="List your catering, gift, or venue business and get access to a larger audience across India."
        subShort="List your catering, gift, or venue business and get access to a larger audience."
        primary={{ label: "Register as Vendor", href: VENDOR_HREF }}
        secondary={{ label: "Become a Referrer", href: REFERRER_HREF, arrow: true }}
        hero="/bhoj_Hero_1.png"
        stackCtasOnPhone
      />
      <FeatureStrip
        row
        features={[
          { icon: "users", label: "Pan India Customers", short: "Pan India Customers" },
          { icon: "calendar", label: "Weddings & Events Year Round", short: "Weddings & Events" },
          { icon: "chart", label: "Higher Bookings & Visibility", short: "Higher Bookings" },
          { icon: "shield", label: "Trusted & Verified Platform", short: "Verified Platform" },
        ]}
      />

      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <section className="pt-8 sm:pt-12">
          <SectionTitle lines>Choose Your Partner Program</SectionTitle>
          <div className="hidden gap-6 md:grid md:grid-cols-2">
            {PROGRAMS.map((p) => (
              <ProgramCard key={p.title} p={p} />
            ))}
          </div>
          <div className="flex flex-col gap-3 md:hidden">
            {PROGRAMS.map((p) => (
              <ProgramRow key={p.title} p={p} />
            ))}
          </div>
        </section>

        <section className="hidden pt-12 md:block">
          <SectionTitle lines>Who Can Join?</SectionTitle>
          <div className="grid grid-cols-3 gap-5">
            {WHO.map((w) => (
              <div key={w.title} className="flex items-center gap-4 rounded-[14px] border border-cream/70 bg-white px-5 py-5 shadow-card">
                <Icon name={w.icon} className="h-9 w-9 shrink-0 text-maroon" />
                <span>
                  <span className="block text-[15.5px] font-bold text-maroon">{w.title}</span>
                  <span className="mt-0.5 block text-[12.5px]">{w.sub}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-8 md:pt-12">
          <div className="flex flex-col items-center gap-4 rounded-[18px] bg-maroon px-6 py-7 text-center text-white shadow-pop md:flex-row md:gap-8 md:px-14 md:py-8 md:text-left">
            <Lotus className="h-10 w-16 shrink-0 text-white md:h-14 md:w-20" />
            <span aria-hidden className="hidden h-16 w-px bg-white/50 md:block" />
            <div className="md:flex-1">
              <p className="text-[1.3rem] font-bold leading-tight md:text-[1.9rem]">Partner with Bhojpatra</p>
              <p className="mt-1 text-[13px] md:text-[16px]">
                <span className="md:hidden">Be part of India&apos;s celebration ecosystem.</span>
                <span className="hidden md:inline">and be part of India&apos;s celebration ecosystem.</span>
              </p>
            </div>
            <Link
              href={VENDOR_HREF}
              className="focus-ring inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 text-[15px] font-semibold text-maroon shadow-card transition hover:-translate-y-px md:text-[17px]"
            >
              Register Today
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
