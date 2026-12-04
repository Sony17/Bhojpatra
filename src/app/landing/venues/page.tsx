import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import ServiceLanding, { type ServiceLandingConfig } from "@/components/landing/ServiceLanding";
import { VenuePicks } from "@/components/landing/LandingPicks";

export const metadata: Metadata = {
  title: "Find the Perfect Venue — Bhojpatra",
  description:
    "Banquet halls, lawns, resorts and destination venues across India for weddings, social and corporate events.",
};

const img = (n: string) => `/landing/${n}.jpg`;

const config: ServiceLandingConfig = {
  crumb: "Venues",
  line1: "Find the Perfect",
  line2: "Venue for Your Celebration",
  sub: "Banquet halls, lawns, resorts and destination venues across India for weddings, social and corporate events.",
  subShort: "Banquet halls, lawns, resorts and destination venues across India.",
  primary: { label: "Find Venues", href: "/venues" },
  secondary: { label: "Get a Quote", href: "/contact" },
  hero: img("ven_hero"),
  features: [
    { icon: "pin", label: "Verified Venues", short: "Verified" },
    { icon: "usersRound", label: "Multiple Venue Types", short: "Types" },
    { icon: "users", label: "Guest Capacity", short: "Capacity" },
    { icon: "badge", label: "Best Price Guaranteed", short: "Best Price" },
  ],
  first: {
    title: "Explore by Event",
    cols: 4,
    ratio: "2 / 1",
    tiles: [
      { label: "Wedding", image: img("ven_ev1"), href: "/venues", arrow: true },
      { label: "Reception", image: img("ven_ev2"), href: "/venues", arrow: true },
      { label: "Corporate", image: img("ven_ev3"), href: "/venues", arrow: true },
      { label: "Social", image: img("ven_ev4"), href: "/venues", arrow: true },
    ],
  },
  second: {
    title: "Venue Types",
    cols: 4,
    ratio: "2 / 1",
    tiles: [
      { label: "Banquet Halls", image: img("ven_ty1"), href: "/venues" },
      { label: "Lawns & Gardens", image: img("ven_ty2"), href: "/venues" },
      { label: "Resorts", image: img("ven_ty3"), href: "/venues" },
      { label: "Destination", image: img("ven_ty4"), href: "/venues" },
    ],
  },
  steps: [
    { title: "Browse venues", body: "Filter by venue type, city and number of guests." },
    { title: "Check dates & spaces", body: "See booked dates and the price of each space." },
    { title: "Book or visit", body: "Book online, or ask us to arrange a site visit first." },
  ],
  lead: {
    title: "Want help finding a venue?",
    subtitle: "Share your date and guest count and we'll call you with options.",
    subject: "Venue enquiry (landing page)",
    context: "Venues landing page: wants help finding a venue",
    notePlaceholder: "Event date, area, number of guests…",
  },
};

export default function VenuesLandingPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <ServiceLanding c={config} picks={<VenuePicks />} />
    </PublicShell>
  );
}
