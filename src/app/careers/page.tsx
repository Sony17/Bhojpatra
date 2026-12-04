import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import CareersView from "@/components/about/CareersView";

export const metadata: Metadata = {
  title: "Careers — Bhojpatra",
  description:
    "Join Bhojpatra and help build the future of feast booking in India. See our open roles.",
};

export default function CareersPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <CareersView />
    </PublicShell>
  );
}
