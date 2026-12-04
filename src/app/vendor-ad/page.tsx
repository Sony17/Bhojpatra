import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import AdLanding, { type AdLandingConfig } from "@/components/ads/AdLanding";

export const metadata: Metadata = {
  title: "Grow Your Catering Business — Partner with Bhojpatra",
  description:
    "Caterers, sweet houses, venues and event services: list your business on Bhojpatra and get event bookings. Share your details and get a callback.",
  robots: { index: false },
};

const img = (n: string) => `/landing/${n}.jpg`;

const config: AdLandingConfig = {
  source: "ad-vendor",
  eyebrow: "For caterers, sweet houses & venues",
  line1: "Get more event bookings",
  line2: "with Bhojpatra",
  sub: "List your catering, Baina, venue or event service on Bhojpatra. Customers find you, book online and pay an advance, and you manage it all from one dashboard.",
  ticks: [
    "Your menus, packages and photos in one profile",
    "Bookings with an advance paid online",
    "Set your own prices, days off and notice period",
  ],
  hero: img("cat_hero"),
  form: {
    title: "Join as a partner",
    sub: "Share your business details and our partner team will call you.",
    cta: "Call me back",
    fields: [
      { key: "business", label: "Business name", type: "text", placeholder: "e.g. Sharma Caterers" },
      { key: "type", label: "Business type", type: "select", options: ["Caterer", "Live counter / Stall", "Baina / Sweet house", "Venue", "Decor / Event service"] },
      { key: "city", label: "City", type: "text", placeholder: "e.g. Lucknow" },
      { key: "events", label: "Events a month", type: "select", options: ["Up to 5", "6 – 20", "More than 20"] },
    ],
  },
  features: [
    { icon: "store", title: "Your own profile", text: "Show your menus, packages, photos and reviews." },
    { icon: "calendar", title: "Your calendar", text: "Mark days off and set how much notice you need." },
    { icon: "rupee", title: "Advance payments", text: "Customers pay an advance online when they book." },
    { icon: "headset", title: "Partner support", text: "A Bhojpatra team member helps you get set up." },
  ],
  tiles: [
    { title: "Who can join", label: "Caterers", image: img("cat_ev1"), href: "/vendor/register" },
    { title: "Who can join", label: "Live counters", image: "/landing/catering/svc_live.jpg", href: "/vendor/register" },
    { title: "Who can join", label: "Sweet houses", image: img("gif_ca3"), href: "/vendor/register" },
    { title: "Who can join", label: "Venues", image: img("ven_ty1"), href: "/vendor/register" },
  ],
  steps: [
    { title: "Sign up", text: "Create your account and tell us what you offer." },
    { title: "Build your profile", text: "Add menus, prices, photos and your bank details. Our team reviews it." },
    { title: "Get bookings", text: "Customers book you online and you accept from your dashboard." },
  ],
  faqs: [
    { q: "Who can list on Bhojpatra?", a: "Caterers, live counters and stalls, sweet houses and Baina makers, venues and event service providers." },
    { q: "How do I get paid?", a: "Customers pay an advance online when they book. Payouts go to the bank account or UPI you add when you sign up." },
    { q: "Can I set my own prices?", a: "Yes. You set your per-plate rates, packages, days off and the notice you need." },
    { q: "How long does approval take?", a: "Once your profile is complete, our team reviews it and gets in touch if anything is missing." },
  ],
  closing: {
    title: "Ready to grow your business?",
    text: "Share your details and our partner team will help you get listed.",
    secondary: { label: "Or start your sign-up now", href: "/vendor/register" },
  },
};

export default function VendorAdPage() {
  return (
    <PublicShell>
      <AdLanding c={config} />
    </PublicShell>
  );
}
