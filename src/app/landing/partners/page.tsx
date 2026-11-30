import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import PartnerProgramLanding from "@/components/landing/PartnerProgramLanding";

export const metadata: Metadata = {
  title: "Grow Your Business with Bhojpatra — Partner Programs",
  description:
    "List your catering, gift or venue business on Bhojpatra, or become a referrer and earn on every successful booking.",
};

export default function PartnersLandingPage() {
  return (
    <PublicShell>
      <PartnerProgramLanding />
    </PublicShell>
  );
}
