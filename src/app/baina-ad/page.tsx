import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import AdLanding, { type AdLandingConfig } from "@/components/ads/AdLanding";

export const metadata: Metadata = {
  title: "Baina & Gift Boxes for Every Occasion — Bulk Enquiry | Bhojpatra",
  description:
    "Traditional Baina, sweets, dry fruits and gift hampers for weddings, festivals and corporate gifting. Share your order and get a callback.",
  robots: { index: false },
};

const img = (n: string) => `/landing/${n}.jpg`;

const config: AdLandingConfig = {
  source: "ad-baina",
  eyebrow: "Baina & gifting",
  line1: "Baina and gift boxes",
  line2: "your guests will remember",
  sub: "Traditional Baina, sweets, dry fruits and hampers from trusted sweet houses, packed for weddings, festivals and corporate gifting.",
  ticks: [
    "Boxes from many sweet houses in one place",
    "Custom packaging with your names or logo",
    "Bulk orders for weddings, festivals and offices",
  ],
  hero: img("gif_hero"),
  form: {
    title: "Get a gifting quote",
    sub: "Tell us what you need and our team will call you back.",
    cta: "Get my quote",
    fields: [
      { key: "occasion", label: "Occasion", type: "select", options: ["Wedding", "Engagement", "Diwali / Festival", "Corporate", "Other"] },
      { key: "boxes", label: "Boxes needed", type: "number", placeholder: "e.g. 150" },
      { key: "date", label: "Needed by", type: "date" },
      { key: "city", label: "Delivery city", type: "text", placeholder: "e.g. Delhi" },
    ],
  },
  features: [
    { icon: "gift", title: "Many brands", text: "Compare boxes from trusted sweet houses side by side." },
    { icon: "box", title: "Custom packaging", text: "Names, monograms or your company logo on every box." },
    { icon: "truck", title: "Delivered for you", text: "Boxes reach your venue or office on the date you need." },
    { icon: "building", title: "Corporate orders", text: "Large orders for staff, clients and festive gifting." },
  ],
  tiles: [
    { title: "Popular boxes", label: "Baina", image: img("gif_ca1"), href: "/baina-box" },
    { title: "Popular boxes", label: "Dry fruits", image: img("gif_ca2"), href: "/baina-box" },
    { title: "Popular boxes", label: "Sweets", image: img("gif_ca3"), href: "/baina-box" },
    { title: "Popular boxes", label: "Gift hampers", image: img("gif_ca4"), href: "/baina-box" },
  ],
  steps: [
    { title: "Tell us the occasion", text: "How many boxes, your budget per box and when you need them." },
    { title: "Pick your boxes", text: "We share box options and packaging ideas from our sweet houses." },
    { title: "We deliver", text: "Confirm the order and we deliver to your venue or office." },
  ],
  faqs: [
    { q: "What is the minimum order?", a: "It depends on the sweet house and the box. Tell us how many you need and we'll show the options that fit." },
    { q: "Can you add our names or logo?", a: "Yes. Custom sleeves, tags and printed packaging can be added to most boxes." },
    { q: "How early should I order?", a: "For bulk wedding and festive orders, order a few weeks ahead so packaging can be made in time." },
    { q: "Can I order just a few boxes?", a: "Yes. You can also browse and order Baina boxes directly on Bhojpatra." },
  ],
  closing: {
    title: "Gifting for a big day?",
    text: "Share your order details and get box options and prices from our team.",
    secondary: { label: "Or browse Baina boxes", href: "/baina-box" },
  },
};

export default function BainaAdPage() {
  return (
    <PublicShell>
      <AdLanding c={config} />
    </PublicShell>
  );
}
