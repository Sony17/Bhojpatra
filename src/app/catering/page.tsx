import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import CateringLanding from "@/components/landing/CateringLanding";

export const metadata: Metadata = {
  title: "Catering for Every Celebration — Bhojpatra",
  description:
    "Trusted caterers, curated menus, live food counters and complete catering services for weddings, parties and corporate events.",
};

export default function CateringLandingPage() {
  return (
    <PublicShell hero>
      <CateringLanding />
    </PublicShell>
  );
}
