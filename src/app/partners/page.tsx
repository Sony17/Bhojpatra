import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import PartnerLanding from "@/components/landing/PartnerLanding";

export const metadata: Metadata = {
  title: "Grow Your Business with Bhojpatra — Partner Programs",
  description:
    "List your catering, food stall, sweet house or venue on Bhojpatra, or become a referrer and earn on every successful booking.",
};

export default function PartnersPage() {
  return (
    <PublicShell hero>
      <PartnerLanding />
    </PublicShell>
  );
}
