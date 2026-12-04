import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import AdLanding, { type AdLandingConfig } from "@/components/ads/AdLanding";

export const metadata: Metadata = {
  title: "Find the Perfect Venue — Free Venue Search | Bhojpatra",
  description:
    "Banquet halls, lawns, resorts and destination venues for weddings, parties and corporate events. Share your event and get venue options.",
  robots: { index: false },
};

const img = (n: string) => `/landing/${n}.jpg`;

const config: AdLandingConfig = {
  source: "ad-venue",
  eyebrow: "Venues for every event",
  line1: "Find the right venue",
  line2: "for your date and guests",
  sub: "Banquet halls, lawns, resorts and destination venues. Tell us your date and guest count, and we'll shortlist venues that are free and fit your budget.",
  ticks: [
    "Verified venues with real photos",
    "See prices and availability for your date",
    "Book a site visit before you decide",
  ],
  hero: img("ven_hero"),
  form: {
    title: "Get venue options",
    sub: "Share your event and our team will call you with a shortlist.",
    cta: "Find my venue",
    fields: [
      { key: "type", label: "Venue type", type: "select", options: ["Banquet hall", "Lawn / Garden", "Resort", "Destination", "Not sure"] },
      { key: "date", label: "Event date", type: "date" },
      { key: "guests", label: "Guests", type: "number", placeholder: "e.g. 300" },
      { key: "city", label: "City", type: "text", placeholder: "e.g. Jaipur" },
    ],
  },
  features: [
    { icon: "pin", title: "Verified venues", text: "Every venue is checked and approved before it is listed." },
    { icon: "calendar", title: "Live availability", text: "See which dates are already booked before you call." },
    { icon: "users", title: "Right size", text: "Spaces that fit your guest count, small or large." },
    { icon: "utensils", title: "Add catering", text: "Book food and service with your venue in one place." },
  ],
  tiles: [
    { title: "Venue types", label: "Banquet halls", image: img("ven_ty1"), href: "/venues?q=Banquet%20Hall" },
    { title: "Venue types", label: "Lawns & gardens", image: img("ven_ty2"), href: "/venues" },
    { title: "Venue types", label: "Resorts", image: img("ven_ty3"), href: "/venues" },
    { title: "Venue types", label: "Destination", image: img("ven_ty4"), href: "/venues" },
  ],
  steps: [
    { title: "Share your event", text: "Date, guest count, city and the kind of venue you want." },
    { title: "Get a shortlist", text: "We send venues that are free on your date, with prices." },
    { title: "Visit and book", text: "See the venue in person, then confirm your booking." },
  ],
  faqs: [
    { q: "Is the venue search free?", a: "Yes. Sharing your event and getting a shortlist costs nothing." },
    { q: "Can I visit the venue before booking?", a: "Yes. Ask for a site visit and we'll set it up with the venue." },
    { q: "Can I book catering with the venue?", a: "Yes. You can add catering, live counters and service staff to the same event." },
    { q: "How do I know a date is free?", a: "Venue pages show booked dates on their calendar, and our team confirms with the venue before you pay." },
  ],
  closing: {
    title: "Looking for a venue?",
    text: "Share your date and guest count and get a venue shortlist from our team.",
    secondary: { label: "Or browse venues yourself", href: "/venues" },
  },
};

export default function VenueAdPage() {
  return (
    <PublicShell>
      <AdLanding c={config} />
    </PublicShell>
  );
}
