import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import AdLanding, { type AdLandingConfig } from "@/components/landing/AdLanding";
import { siteStats } from "@/lib/siteStats";

export const metadata: Metadata = {
  title: "Book Catering for Your Celebration — Bhojpatra",
  description:
    "Trusted caterers, live food counters and complete feast menus for weddings, parties and corporate events. Compare and book on Bhojpatra.",
};

const config: AdLandingConfig = {
  eyebrow: "Catering by Bhojpatra",
  line1: "The Whole Feast,",
  line2: "Booked in One Place",
  sub: "Pick trusted caterers, live counters and famous food stalls for your wedding, party or corporate event — compare menus and book online.",
  subShort: "Trusted caterers, live counters and food stalls — compare and book online.",
  hero: "/landing/cat_hero.jpg",
  primary: { label: "Plan My Feast", href: "/book" },
  secondary: { label: "Explore Catering", href: "/landing/catering" },
  benefitsTitle: "Why book catering with us",
  benefits: [
    { icon: "chef", title: "Verified caterers", body: `${siteStats.caterers.value} caterers and food stalls, checked before they list.` },
    { icon: "rupee", title: "Clear per-plate prices", body: "See the price per plate up front, with no hidden extras." },
    { icon: "stall", title: "Many brands, one booking", body: "Mix famous stalls and caterers in a single order." },
    { icon: "headset", title: "Help at every step", body: "Our team helps you from menu to the event day." },
  ],
  steps: [
    { title: "Tell us your event", body: "Occasion, date, city and number of guests." },
    { title: "Choose your menu", body: "Pick a package or build your own with live counters." },
    { title: "Book and relax", body: "Confirm online and we coordinate with your caterers." },
  ],
  stepsImage: "/gallery/event-5.jpg",
  stepsImageAlt: "Catered buffet counter at a wedding",
  lead: {
    title: "Get a call back about your event",
    subtitle: "Share your number and our catering team will help you plan the menu.",
    subject: "Catering enquiry (ad page)",
    context: "Catering ad page: wants help planning catering",
  },
};

export default function CateringAdPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <AdLanding c={config} />
    </PublicShell>
  );
}
