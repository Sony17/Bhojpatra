import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import AdLanding, { type AdLandingConfig } from "@/components/landing/AdLanding";

export const metadata: Metadata = {
  title: "Find a Venue for Your Celebration — Bhojpatra",
  description:
    "Banquet halls, lawns and resorts for weddings, parties and corporate events. See spaces, prices and open dates, then book on Bhojpatra.",
};

const config: AdLandingConfig = {
  eyebrow: "Venues on Bhojpatra",
  line1: "Find the Right Venue",
  line2: "for Your Celebration",
  sub: "Banquet halls, lawns and resorts for weddings, parties and corporate events — see spaces, prices and open dates before you book.",
  subShort: "Banquet halls, lawns and resorts — see prices and open dates.",
  hero: "/landing/ven_hero.jpg",
  primary: { label: "Browse Venues", href: "/venues" },
  secondary: { label: "Venue Types", href: "/landing/venues" },
  benefitsTitle: "Why book your venue here",
  benefits: [
    { icon: "badge", title: "Approved listings", body: "Every venue is reviewed by our team before it goes live." },
    { icon: "calendar", title: "Open dates shown", body: "See booked dates on the calendar before you enquire." },
    { icon: "rupee", title: "Prices up front", body: "Each space shows its price, so you can compare easily." },
    { icon: "utensils", title: "Add catering too", body: "Book food for the same event on Bhojpatra." },
  ],
  steps: [
    { title: "Browse venues", body: "Filter by type, city and number of guests." },
    { title: "Check dates and spaces", body: "See open dates and the price of each space." },
    { title: "Book or ask for a visit", body: "Book online or ask us to arrange a site visit." },
  ],
  stepsImage: "/landing/ven_ty1.jpg",
  stepsImageAlt: "Banquet hall set up for an event",
  lead: {
    title: "Want help finding a venue?",
    subtitle: "Share your date and guest count and we'll call you with options.",
    subject: "Venue enquiry (ad page)",
    context: "Venue ad page: wants help finding a venue",
    notePlaceholder: "Event date, area, number of guests…",
  },
};

export default function VenueAdPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <AdLanding c={config} />
    </PublicShell>
  );
}
