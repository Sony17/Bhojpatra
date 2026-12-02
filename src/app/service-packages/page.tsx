import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import ServicePackagesShowcase from "@/components/sections/ServicePackagesShowcase";

export const metadata: Metadata = {
  title: "Service Packages — Bhojpatra",
  description:
    "Choose your feast service package — from a single stall to a white-glove VIP experience.",
};

export default function ServicePackagesPage() {
  return (
    // The floating desktop header already sits above <main>; the default
    // 6.5rem page pad left a big gap, so the packages start right under it.
    <PublicShell mainClassName="lg:pt-8!">
      <ServicePackagesShowcase />
    </PublicShell>
  );
}
