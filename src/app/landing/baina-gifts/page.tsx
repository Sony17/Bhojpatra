import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import ServiceLanding, { type ServiceLandingConfig } from "@/components/landing/ServiceLanding";
import { BainaPicks } from "@/components/landing/LandingPicks";

export const metadata: Metadata = {
  title: "Baina & Gift Boxes for Every Occasion — Bhojpatra",
  description:
    "Traditional Baina, premium gift hampers and customized boxes for weddings, festivals, corporate and family events.",
};

const img = (n: string) => `/landing/${n}.jpg`;

const config: ServiceLandingConfig = {
  crumb: "Baina & Gift Boxes",
  line1: "Baina & Gift Boxes",
  line2: "for Every Occasion",
  sub: "Traditional Baina, premium gift hampers and customized boxes for weddings, festivals, corporate and family events.",
  subShort: "Traditional Baina, premium gift hampers and customized boxes.",
  primary: { label: "Explore Gifts", href: "/baina-box" },
  secondary: { label: "Bulk Enquiry", href: "/contact" },
  hero: img("gif_hero"),
  features: [
    { icon: "gift", label: "Multi-Brand", short: "Multi-Brand" },
    { icon: "box", label: "Custom Packaging", short: "Custom" },
    { icon: "truck", label: "Pan India Delivery", short: "Delivery" },
    { icon: "building", label: "Corporate Gifting", short: "Corporate" },
  ],
  first: {
    title: "Explore by Occasion",
    cols: 4,
    ratio: "15 / 8",
    tiles: [
      { label: "Wedding", image: img("gif_oc1"), href: "/baina-box" },
      { label: "Engagement", image: img("gif_oc2"), href: "/baina-box" },
      { label: "Festive", image: img("gif_oc3"), href: "/baina-box" },
      { label: "Corporate", image: img("gif_oc4"), href: "/baina-box", arrow: true },
    ],
  },
  second: {
    title: "Popular Categories",
    cols: 4,
    ratio: "15 / 8",
    tiles: [
      { label: "Baina", image: img("gif_ca1"), href: "/baina-box" },
      { label: "Dry Fruits", image: img("gif_ca2"), href: "/baina-box" },
      { label: "Sweets", image: img("gif_ca3"), href: "/baina-box" },
      { label: "Gift Hampers", image: img("gif_ca4"), href: "/baina-box" },
    ],
  },
  steps: [
    { title: "Pick your boxes", body: "Browse Baina, sweet boxes and hampers from listed sweet houses." },
    { title: "Set the quantity", body: "Order a few boxes or a bulk quantity for your guests." },
    { title: "Pay and track", body: "Pay online and we keep you updated until delivery." },
  ],
  lead: {
    title: "Planning a bulk or custom order?",
    subtitle: "Tell us the occasion and how many boxes you need — our team will call you back.",
    subject: "Baina / gift box enquiry (landing page)",
    context: "Baina & Gifts landing page: wants help with a gift order",
    notePlaceholder: "Occasion, number of boxes, delivery date…",
  },
};

export default function BainaGiftsLandingPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <ServiceLanding c={config} picks={<BainaPicks />} />
    </PublicShell>
  );
}
