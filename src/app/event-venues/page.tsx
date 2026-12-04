import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import VenueLanding from "@/components/landing/VenueLanding";
import { listPublicVenueRecords } from "@/lib/venuesServer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Find the Perfect Venue — Bhojpatra",
  description:
    "Banquet halls, lawns, resorts and farmhouses for weddings, parties and corporate events. See spaces, prices and open dates before you book.",
};

export default async function EventVenuesPage() {
  const venues = await listPublicVenueRecords();
  return (
    <PublicShell hero>
      <VenueLanding venues={venues} />
    </PublicShell>
  );
}
