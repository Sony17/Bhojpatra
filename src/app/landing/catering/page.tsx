import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import ServiceLanding, { type ServiceLandingConfig } from "@/components/landing/ServiceLanding";

export const metadata: Metadata = {
  title: "Catering for Every Celebration — Bhojpatra",
  description:
    "Multi-brand catering, curated menus and live food experiences for weddings, parties and corporate events.",
};

const img = (n: string) => `/landing/${n}.jpg`;

const config: ServiceLandingConfig = {
  crumb: "Catering",
  line1: "Catering for",
  line2: "Every Celebration",
  sub: "Multi-brand catering, curated menus and live food experiences for weddings, parties and corporate events.",
  subShort: "Multi-brand catering, curated menus and live food experiences.",
  primary: { label: "Find Caterers", href: "/vendors" },
  secondary: { label: "Get a Quote", href: "/contact" },
  hero: img("cat_hero"),
  features: [
    { icon: "chef", label: "Multi-Brand", short: "Multi-Brand" },
    { icon: "cloche", label: "Live Stalls", short: "Live Stalls" },
    { icon: "utensils", label: "Custom Menus", short: "Menus" },
    { icon: "calendar", label: "All Events", short: "All Events" },
  ],
  first: {
    title: "Explore by Event",
    cols: 5,
    ratio: "16 / 9",
    tiles: [
      { label: "Wedding", image: img("cat_ev1"), href: "/vendors" },
      { label: "Engagement", image: img("cat_ev2"), href: "/vendors" },
      { label: "Birthday", image: img("cat_ev3"), href: "/vendors" },
      { label: "Corporate", image: img("cat_ev4"), href: "/vendors" },
      { label: "Social", image: img("cat_ev5"), href: "/vendors", arrow: true },
    ],
  },
  second: {
    title: "Explore Cuisines",
    cols: 5,
    ratio: "3 / 2",
    tiles: [
      { label: "North Indian", image: img("cat_cu1"), href: "/vendors" },
      { label: "Awadhi", image: img("cat_cu2"), href: "/vendors" },
      { label: "South Indian", image: img("cat_cu3"), href: "/vendors" },
      { label: "Chaat & Snacks", image: img("cat_cu4"), href: "/vendors" },
      { label: "Sweets & Desserts", image: img("cat_cu5"), href: "/vendors" },
    ],
  },
};

export default function CateringLandingPage() {
  return (
    <PublicShell>
      <ServiceLanding c={config} />
    </PublicShell>
  );
}
