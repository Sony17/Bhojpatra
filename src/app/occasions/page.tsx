import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import OccasionsExplorer from "@/components/collections/OccasionsExplorer";

export const metadata: Metadata = {
  title: "Occasions — Bhojpatra",
  description:
    "Every celebration, one Bhojpatra experience. Browse weddings, tilak, haldi, birthdays, corporate events and more — handpicked menus, trusted caterers and easy booking.",
};

export default function OccasionsPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <OccasionsExplorer />
    </PublicShell>
  );
}
