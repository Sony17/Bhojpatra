import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import AdLanding, { type AdLandingConfig } from "@/components/landing/AdLanding";

export const metadata: Metadata = {
  title: "Baina & Gift Boxes — Bhojpatra",
  description:
    "Traditional Baina, sweet boxes and gift hampers for weddings, festivals and corporate gifting. Order from trusted sweet houses on Bhojpatra.",
};

const config: AdLandingConfig = {
  eyebrow: "Baina & Gift Boxes",
  line1: "Sweet Boxes & Baina",
  line2: "for Every Occasion",
  sub: "Traditional Baina, sweet boxes and gift hampers from trusted sweet houses — for weddings, festivals and corporate gifting.",
  subShort: "Baina, sweet boxes and hampers from trusted sweet houses.",
  hero: "/landing/gif_hero.jpg",
  primary: { label: "Shop Baina Boxes", href: "/baina-box" },
  secondary: { label: "See Gift Ideas", href: "/landing/baina-gifts" },
  benefitsTitle: "Why order with Bhojpatra",
  benefits: [
    { icon: "gift", title: "Many sweet houses", body: "Choose boxes from several trusted brands in one place." },
    { icon: "box", title: "Made for the occasion", body: "Boxes for weddings, festivals and family functions." },
    { icon: "building", title: "Bulk & corporate", body: "Large orders for guests, teams and clients." },
    { icon: "headset", title: "Help with your order", body: "Our team helps you pick, pack and plan delivery." },
  ],
  steps: [
    { title: "Pick a box", body: "Browse Baina and sweet boxes from listed sweet houses." },
    { title: "Choose how many", body: "Order a few boxes or a bulk quantity for guests." },
    { title: "Pay and relax", body: "Pay online and we keep you updated until delivery." },
  ],
  stepsImage: "/baina/bulk-gifting.jpg",
  stepsImageAlt: "Red and gold gift boxes",
  lead: {
    title: "Need a bulk or custom order?",
    subtitle: "Tell us how many boxes you need and we'll call you back.",
    subject: "Baina / gift box enquiry (ad page)",
    context: "Baina ad page: wants help with a Baina / gift box order",
    notePlaceholder: "Occasion, number of boxes, delivery date…",
  },
};

export default function BainaAdPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <AdLanding c={config} />
    </PublicShell>
  );
}
