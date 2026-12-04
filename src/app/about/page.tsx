import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import AboutStory from "@/components/about/AboutStory";
import AboutHighlights from "@/components/about/AboutHighlights";

export const metadata: Metadata = {
  title: "About Us — Bhojpatra",
  description:
    "Learn about Bhojpatra — India's Feast Booking Platform bringing trusted caterers to your celebration.",
};

export default function AboutPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <AboutStory />
      <AboutHighlights />
    </PublicShell>
  );
}
