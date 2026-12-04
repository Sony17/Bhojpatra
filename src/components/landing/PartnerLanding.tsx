import BhojpatraWorld from "@/components/landing/BhojpatraWorld";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui";
import { Icon, type FeatureIcon } from "@/components/landing/LandingParts";
import LandingFinder from "@/components/landing/LandingFinder";
import {
  BandStrip,
  ClosingBanner,
  EnquireSection,
  IconGrid,
  Panel,
  PhotoTile,
  RedBand,
  ServiceCards,
  ServiceHero,
  WhyHow,
} from "@/components/landing/LandingKit";
import { siteStats } from "@/lib/siteStats";

/**
 * /partners — the partner landing page, built to the /catering pattern:
 * hero, "start here" bar (routes each business type to its own sign-up),
 * who can join, the two programmes + what partners get, a red band of the
 * counters vendors list, the sign-up checklist + partner FAQs, why/how,
 * call-back form and closing banner.
 */

const VENDOR = "/signup?type=vendor";
const VENUE = "/signup?type=partner&role=venue";
const PLANNER = "/signup?type=partner&role=planner";
const REFERRER = "/signup?type=partner&role=individual";
const TALK = "#enquire";
const cat = (n: string) => `/landing/catering/${n}.jpg`;

const WHO = [
  { title: "Caterers", text: "Full-service caterers and multi-cuisine kitchens.", image: cat("svc_full"), href: VENDOR },
  { title: "Live Counters", text: "Chaat, dosa, tandoor and other live stations.", image: cat("svc_live"), href: VENDOR },
  { title: "Food Stalls", text: "Famous single stalls and street-food brands.", image: cat("svc_stalls"), href: VENDOR },
  { title: "Sweet Houses", text: "Baina, mithai boxes, dry fruits and hampers.", image: "/landing/baina/mithai_shop.jpg", href: VENDOR },
  { title: "Venue Owners", text: "Banquet halls, lawns, resorts and farmhouses.", image: "/landing/venue/hero.jpg", href: VENUE },
  { title: "Planners & Referrers", text: "Refer clients and earn on every booking.", image: "/landing/venue/lantern.jpg", href: REFERRER },
];

const decorFade: CSSProperties = {
  maskImage: "linear-gradient(to right, transparent 0%, #000 45%), linear-gradient(to top, transparent 0%, #000 45%)",
  WebkitMaskImage: "linear-gradient(to right, transparent 0%, #000 45%), linear-gradient(to top, transparent 0%, #000 45%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
};

const PROGRAMS: { icon: FeatureIcon; tag: string; title: string; text: string; points: string[]; cta: string; href: string; decor: string }[] = [
  {
    icon: "store",
    tag: "For Businesses",
    title: "Vendor Partner",
    text: "List your food, sweets or venue and take bookings online.",
    points: ["Your own business profile", "Menus, packages & photos", "Bookings with an online advance", "Calendar, payouts & reviews"],
    cta: "Register as Vendor",
    href: VENDOR,
    decor: cat("hero"),
  },
  {
    icon: "users",
    tag: "For Individuals & Planners",
    title: "Referral Partner",
    text: "Refer clients to Bhojpatra and earn on every successful booking.",
    points: ["Refer catering, gifts or venues", "Earn on every successful booking", "Track referrals online", "Ideal for planners & networks"],
    cta: "Become a Referrer",
    href: REFERRER,
    decor: "/landing/baina/hero.jpg",
  },
];

const TOOLS: { t: string; d: string; i: FeatureIcon }[] = [
  { t: "Business Profile", d: "Photos, story & reviews", i: "store" },
  { t: "Menu Builder", d: "Dishes, counters & prices", i: "menu" },
  { t: "Calendar", d: "Days off & notice period", i: "calendar" },
  { t: "Online Advance", d: "Paid when customers book", i: "rupee" },
  { t: "Booking Inbox", d: "Accept or decline orders", i: "badge" },
  { t: "Payout Records", d: "Advances & settlements", i: "chart" },
  { t: "Verified Badge", d: "After document checks", i: "shield" },
  { t: "Partner Support", d: "Help to get set up", i: "headset" },
];

const COUNTERS: [string, string][] = [
  ["Chaat", "lc_chaat"], ["Tandoor", "lc_tandoor"], ["Dosa", "lc_dosa"], ["Pasta", "lc_pasta"], ["Chinese", "lc_chinese"], ["Pizza", "lc_pizza"],
  ["BBQ & Grill", "lc_bbq"], ["Jalebi", "lc_jalebi"], ["Kulfi", "lc_kulfi"], ["Waffles", "lc_waffles"], ["Mocktails", "lc_mocktails"], ["Tea & Coffee", "lc_tea"],
];

const CHECKLIST: { t: string; d: string; i: FeatureIcon }[] = [
  { t: "PAN", d: "Business or owner PAN", i: "badge" },
  { t: "Aadhaar", d: "Owner identity", i: "shield" },
  { t: "GST (if any)", d: "Choose your GST rate", i: "rupee" },
  { t: "FSSAI (food)", d: "For food businesses", i: "leaf" },
  { t: "Bank or UPI", d: "Where payouts go", i: "building" },
  { t: "Menu & Prices", d: "What you serve", i: "menu" },
  { t: "Photos", d: "Food, setup or venue", i: "heart" },
  { t: "Service Cities", d: "Where you can serve", i: "pin" },
];

const FAQS = [
  { q: "Does it cost anything to join?", a: `The joining fee is ${siteStats.joiningFee.value.toLowerCase()}. You can list your business and menu for free.` },
  { q: "Who sets my prices?", a: "You do. Set your per-plate rates, packages, counters, days off and the notice you need." },
  { q: "How do I get paid?", a: "Customers pay an advance online when they book. Payouts go to the bank account or UPI you add at sign-up." },
  { q: "Can I list a venue?", a: "Yes. Venue owners sign up as partners, add their spaces and prices, and go live after our team approves the listing." },
];

const WHY: { t: string; d: string; i: FeatureIcon }[] = [
  { t: `${siteStats.joiningFee.value} Joining Fee`, d: "List your business free", i: "rupee" },
  { t: "Event Customers", d: "People planning celebrations", i: "users" },
  { t: "Your Prices", d: "You set rates & packages", i: "menu" },
  { t: "Online Payments", d: "Advance paid on booking", i: "shield" },
  { t: "Partner Support", d: "Help at every step", i: "headset" },
];

const STEPS = ["Sign Up", "Build Your Profile", "Get Verified", "Receive Bookings"];

export default function PartnerLanding() {
  return (
    <div className="bg-white pb-12 text-ink sm:pb-16">
      <ServiceHero
        eyebrow="Partner with Bhojpatra"
        title={
          <>
            Grow Your Business
            <br />
            with Bhojpatra
          </>
        }
        sub="List your catering, food stall, sweet house or venue and take bookings from customers planning weddings, parties and corporate events."
        trust={[["rupee", `${siteStats.joiningFee.value}`, "Joining Fee"], ["calendar", "Events", "Year Round"], ["shield", "Verified", "Badge"]]}
        primary={{ label: "Register as Vendor", href: VENDOR }}
        secondary={{ label: "Talk to Our Team", href: TALK }}
        image="/landing/partners/hero.jpg"
      />

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="-mt-4 md:-mt-12">
          <LandingFinder
            icon="store"
            title={["Start Here,", "Get Listed"]}
            submit="Start Registration"
            action={{
              mode: "route",
              field: "type",
              routes: {
                caterer: VENDOR,
                counter: VENDOR,
                sweets: VENDOR,
                essentials: VENDOR,
                venue: VENUE,
                planner: PLANNER,
                referrer: REFERRER,
              },
              fallback: VENDOR,
            }}
            fields={[
              {
                key: "type",
                label: "I Run a",
                icon: "store",
                kind: "select",
                options: [
                  { label: "Catering business", value: "caterer" },
                  { label: "Live counter / food stall", value: "counter" },
                  { label: "Sweet house / Baina", value: "sweets" },
                  { label: "Event essentials / rentals", value: "essentials" },
                  { label: "Venue", value: "venue" },
                  { label: "Event planning business", value: "planner" },
                  { label: "I want to refer clients", value: "referrer" },
                ],
              },
              { key: "city", label: "City", icon: "pin", kind: "text", placeholder: "Where you serve" },
            ]}
          />
        </div>

        <ServiceCards title="Who Can Join Bhojpatra" sub="Food, sweets, venues and the people who plan events." cards={WHO} />

        <div className="grid gap-5 pt-8 lg:grid-cols-[1.05fr_1fr]">
          <Panel title="Two Ways to Partner">
            <div className="grid gap-3 sm:grid-cols-2">
              {PROGRAMS.map((p) => (
                <div key={p.title} className="relative flex flex-col overflow-hidden rounded-[14px] border border-cream bg-[linear-gradient(160deg,rgba(240,208,158,0.28)_0%,rgba(255,255,255,1)_60%)] p-4 shadow-card">
                  <div className="pointer-events-none absolute right-0 top-0 h-[42%] w-[46%]" style={decorFade}>
                    <Image src={p.decor} alt="" fill sizes="160px" className="object-cover object-right-top" />
                  </div>
                  <div className="relative flex items-center gap-2.5">
                    <Icon name={p.icon} className="h-8 w-8 text-maroon" />
                    <span className="rounded-full bg-cream/60 px-2.5 py-0.5 text-[11px] font-semibold text-maroon">{p.tag}</span>
                  </div>
                  <h3 className="relative mt-3 font-sans text-[1.25rem] font-bold leading-tight text-maroon">{p.title}</h3>
                  <p className="relative mt-1 text-[12.5px] leading-snug">{p.text}</p>
                  <ul className="relative mt-3 flex-1 space-y-1.5 text-[12.5px]">
                    {p.points.map((pt) => (
                      <li key={pt} className="flex items-center gap-2">
                        <Icon name="check" className="h-4 w-4 shrink-0 text-maroon" />
                        {pt}
                      </li>
                    ))}
                  </ul>
                  <Button href={p.href} className="relative mt-4 w-full rounded-full!" rightIcon={<ArrowRight className="h-4 w-4" />}>
                    {p.cta}
                  </Button>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Everything You Need to Sell">
            <IconGrid items={TOOLS} />
          </Panel>
        </div>

        <RedBand title="List What You're Famous For" sub="Customers add live counters and stalls to their events. Put yours in front of them.">
          <BandStrip cols={12}>
            {COUNTERS.map(([t, i]) => (
              <div key={t} className="w-[26%] shrink-0 snap-start sm:w-[16%] lg:w-auto">
                <PhotoTile label={t} image={cat(i)} href={VENDOR} ratio="4 / 3" />
              </div>
            ))}
          </BandStrip>
        </RedBand>

        <div className="grid gap-5 pt-6 lg:grid-cols-[1fr_1fr]">
          <Panel title="Keep These Ready to Sign Up">
            <IconGrid items={CHECKLIST} />
          </Panel>
          <Panel title="Partner Questions, Answered">
            <div className="divide-y divide-cream rounded-[14px] border border-cream">
              {FAQS.map((f) => (
                <details key={f.q} className="group px-3.5 py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-semibold">
                    {f.q}
                    <span aria-hidden className="text-[20px] leading-none text-maroon transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-1.5 text-[13px] leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
            <Link href={TALK} className="focus-ring mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-maroon underline underline-offset-4">
              Another question? Ask our partner team
            </Link>
          </Panel>
        </div>

        <WhyHow why={WHY} steps={STEPS} />

        <BhojpatraWorld current="partners" />

        <EnquireSection
          title="Prefer to Talk First?"
          subtitle="Leave your number and our partner team will call you to help you get listed."
          subject="Partner enquiry (landing page)"
          context="Partners page: wants to list their business"
          notePlaceholder="Business name, city, what you offer…"
        />

        <ClosingBanner
          title="Ready to Grow Your Business?"
          text="Join Bhojpatra, list what you do best and start taking event bookings."
          primary={{ label: "Register as Vendor", href: VENDOR }}
          secondary={{ label: "Talk to Our Team", href: TALK }}
        />
      </div>
    </div>
  );
}
