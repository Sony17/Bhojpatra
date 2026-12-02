import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import BookingWizard from "@/components/booking/BookingWizard";

export const metadata: Metadata = {
  title: "Book a Feast — Bhojpatra",
  description:
    "Plan your celebration in a few guided steps — choose the occasion, build your menu, compare verified caterers, add live counters and confirm your booking.",
};

export default function Page() {
  return (
    // The floating desktop header already sits above <main>; the default
    // 6.5rem pad left an empty band, so the step bar starts right under it.
    <PublicShell mainClassName="lg:pt-6!">
      <BookingWizard />
    </PublicShell>
  );
}
