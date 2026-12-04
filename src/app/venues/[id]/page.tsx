import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import VenueDetail from "@/components/venues/VenueDetail";
import { publicSampleVenues } from "@/lib/venues";

/**
 * Venues render per request: the sample catalogue is hidden for launch
 * (SHOW_SAMPLE_VENUES), and an empty `generateStaticParams` would force every
 * venue path to render statically, which 500s on request-time data.
 */
/** Venue detail + booking route. `params` is async in this Next version. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const seed = publicSampleVenues.find((v) => v.id === id);
  return {
    title: seed ? `${seed.name} — Bhojpatra` : "Venue — Bhojpatra",
    description: seed
      ? `Book ${seed.name} in ${seed.location} — capacity ${seed.capacity}, from ${seed.priceFrom}.`
      : "Select, book and pay for your venue on Bhojpatra.",
  };
}

export default async function VenueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <PublicShell detail>
      <VenueDetail id={id} />
    </PublicShell>
  );
}
