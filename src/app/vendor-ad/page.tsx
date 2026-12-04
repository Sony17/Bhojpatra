import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import AdLanding, { type AdLandingConfig } from "@/components/landing/AdLanding";
import { siteStats } from "@/lib/siteStats";

export const metadata: Metadata = {
  title: "List Your Catering Business — Bhojpatra",
  description:
    "Caterers, food stalls, sweet houses and venues: list on Bhojpatra with zero joining fee and get bookings from customers planning celebrations.",
};

const config: AdLandingConfig = {
  eyebrow: "For caterers & vendors",
  line1: "Get More Event Bookings",
  line2: "with Bhojpatra",
  sub: "List your catering, food stall, sweet house or venue for free and receive bookings from customers planning celebrations near you.",
  subShort: "List your food business for free and receive event bookings.",
  hero: "/gallery/event-1.jpg",
  primary: { label: "Register as a Vendor", href: "/vendor/register" },
  secondary: { label: "Partner Programs", href: "/partner" },
  benefitsTitle: "Why vendors join Bhojpatra",
  benefits: [
    { icon: "rupee", title: `${siteStats.joiningFee.value} joining fee`, body: "Listing your menu on the marketplace is free." },
    { icon: "shield", title: "Verified badge", body: "Earn customer trust with a Bhojpatra verification badge." },
    { icon: "users", title: "Matched leads", body: "Enquiries matched to your cuisine, city and capacity." },
    { icon: "chart", title: "Simple dashboard", body: "Manage menus, bookings and payouts in one place." },
  ],
  steps: [
    { title: "Register", body: "Tell us about your business in a few minutes." },
    { title: "Get verified", body: "Upload your documents and our team checks them." },
    { title: "Receive bookings", body: "Go live, set your menu and start taking orders." },
  ],
  stepsImage: "/gallery/event-3.jpg",
  stepsImageAlt: "Food stall counters lit up at an evening event",
  lead: {
    title: "Prefer to talk first?",
    subtitle: "Leave your number and our onboarding team will call you.",
    subject: "Vendor onboarding enquiry (ad page)",
    context: "Vendor ad page: wants to list their business",
    notePlaceholder: "Business name, city, what you serve…",
  },
};

export default function VendorAdPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <AdLanding c={config} />
    </PublicShell>
  );
}
