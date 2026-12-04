import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import VenueExplorer from "@/components/venues/VenueExplorer";
import { listPublicVenueRecords } from "@/lib/venuesServer";

export const metadata: Metadata = {
  title: "Venues — Bhojpatra",
  description:
    "Discover banquet halls, lawns, resorts and convention centers near you. Filter venues by city and locality across India.",
};

export default async function VenuesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { q, type, guests, budget, catering } = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 40) : undefined);
  // The live catalogue, read here so the first frame already lists every venue
  // (no seed-count → live-count swap).
  const initialVenues = await listPublicVenueRecords();
  return (
    // `hero`: the explorer's hero owns the top pad, so its wash runs up under
    // the floating header instead of leaving a blank band above it.
    <PublicShell hero>
      <VenueExplorer
        initialVenues={initialVenues}
        initialQuery={typeof q === "string" ? q.slice(0, 80) : ""}
        initialFilters={{ type: str(type), guests: str(guests), budget: str(budget), catering: str(catering) }}
      />
    </PublicShell>
  );
}
