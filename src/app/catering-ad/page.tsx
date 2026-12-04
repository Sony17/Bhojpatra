import type { Metadata } from "next";
import Link from "next/link";
import PublicShell from "@/components/app/PublicShell";
import AdLanding, { type AdLandingConfig } from "@/components/ads/AdLanding";
import { SectionTitle } from "@/components/landing/LandingParts";
import TierPrice from "@/components/packages/TierPrice";
import { packages } from "@/lib/data";

export const metadata: Metadata = {
  title: "Wedding & Party Catering — Get a Free Quote | Bhojpatra",
  description:
    "Verified caterers, per-plate packages and live counters for weddings, parties and corporate events. Share your event and get a callback.",
  robots: { index: false },
};

const img = (n: string) => `/landing/catering/${n}.jpg`;

/** Per-plate tiers, priced through TierPrice so they match /book exactly. */
function Packages() {
  const tiers = packages.filter((p) => ["silver", "gold", "platinum"].includes(p.id));
  return (
    <section className="mx-auto w-full max-w-[1200px] px-4 pt-10 sm:px-6 md:pt-14">
      <SectionTitle lines>Per-plate packages</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {tiers.map((p) => (
          <Link
            key={p.id}
            href={`/book?package=${p.id}`}
            className="focus-ring flex flex-col rounded-[14px] border border-cream bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop md:p-5"
          >
            <p className="text-[17px] font-bold text-maroon">{p.name}</p>
            <p className="mt-0.5 text-[13px] leading-snug">{p.tagline}</p>
            <p className="mt-3 text-[22px] font-bold leading-none">
              <TierPrice id={p.id} fallback={p.price} />
              <span className="text-[13px] font-semibold"> {p.unit}</span>
            </p>
          </Link>
        ))}
      </div>
      <p className="mt-3 text-center text-[12.5px]">
        Every package can be changed to fit your menu and guest count.
      </p>
    </section>
  );
}

const config: AdLandingConfig = {
  source: "ad-catering",
  eyebrow: "Catering for every celebration",
  line1: "Great food for your event,",
  line2: "sorted in one call",
  sub: "Tell us about your wedding, party or office event. We'll match you with verified caterers, menus and live counters that fit your guests and budget.",
  ticks: [
    "Verified caterers, clear per-plate prices",
    "Menus, live counters and service staff in one booking",
    "A Bhojpatra planner helps you from menu to event day",
  ],
  hero: img("hero"),
  form: {
    title: "Get a free catering quote",
    sub: "Share a few details and our team will call you back.",
    cta: "Get my quote",
    fields: [
      { key: "occasion", label: "Occasion", type: "select", options: ["Wedding", "Engagement", "Birthday", "Corporate", "Puja / Religious", "Other"] },
      { key: "date", label: "Event date", type: "date" },
      { key: "guests", label: "Guests", type: "number", placeholder: "e.g. 200" },
      { key: "city", label: "City", type: "text", placeholder: "e.g. Lucknow" },
    ],
  },
  features: [
    { icon: "shield", title: "Verified caterers", text: "Every caterer is checked before they can take bookings." },
    { icon: "rupee", title: "Per-plate pricing", text: "See the plate rate up front, with no hidden extras." },
    { icon: "stall", title: "Live counters", text: "Chaat, tandoor, dosa, desserts and more at your event." },
    { icon: "headset", title: "Planner support", text: "One person to call from first quote to the last plate." },
  ],
  tiles: [
    { title: "Catering for", label: "Weddings", image: img("occ_wedding"), href: "/catering" },
    { title: "Catering for", label: "Birthdays", image: img("occ_birthday"), href: "/catering" },
    { title: "Catering for", label: "Corporate", image: img("occ_corporate"), href: "/catering" },
    { title: "Catering for", label: "Live counters", image: img("svc_live"), href: "/book/stall" },
  ],
  extra: <Packages />,
  steps: [
    { title: "Share your event", text: "Date, guest count, city and the kind of food you love." },
    { title: "Get menus and quotes", text: "We send caterer options and per-plate prices that fit your budget." },
    { title: "Book and relax", text: "Confirm online with a small advance. We look after the rest." },
  ],
  faqs: [
    { q: "How much does catering cost per plate?", a: "It depends on the package and menu. The per-plate prices above are where packages start, and your planner gives you an exact quote for your guest count." },
    { q: "Can I change the menu in a package?", a: "Yes. Every package can be changed to your menu, diet (veg or non-veg) and guest count." },
    { q: "How early should I book?", a: "Bigger packages need more notice, so book as early as you can, especially for wedding season. Tell us your date and we'll tell you what's available." },
    { q: "Do you provide service staff and setup?", a: "Yes. Service crew, buffet setup and live counters can be added to your booking." },
  ],
  closing: {
    title: "Planning an event soon?",
    text: "Share your details and get caterer options and prices from our team.",
    secondary: { label: "Or browse caterers yourself", href: "/vendors" },
  },
};

export default function CateringAdPage() {
  return (
    <PublicShell>
      <AdLanding c={config} />
    </PublicShell>
  );
}
