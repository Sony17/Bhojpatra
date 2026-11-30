import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import ServicesExplorer from "@/components/collections/ServicesExplorer";

export const metadata: Metadata = {
  title: "Services — Bhojpatra",
  description:
    "Every Bhojpatra service in one place: catering, event venues, Baina & gift boxes and event essentials for weddings, festivals and parties.",
};

export default function ServicesPage() {
  return (
    <PublicShell>
      <ServicesExplorer />
    </PublicShell>
  );
}
