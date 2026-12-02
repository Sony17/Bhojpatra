import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import PublicShell from "@/components/app/PublicShell";
import VendorBainaListing from "@/components/vendors/VendorBainaListing";
import { loadStorefront } from "../storefront";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const store = await loadStorefront(id);
  if (store?.kind === "live") {
    return {
      title: `Baina Boxes — ${store.profile.business} | Bhojpatra`,
      description: `Order Baina Boxes from ${store.profile.business}, ${store.profile.city} on Bhojpatra.`,
    };
  }
  return { title: "Baina Boxes — Bhojpatra", description: "Baina Boxes on Bhojpatra." };
}

/** Just a sweet house's Baina Box listing + order panel — what the
 *  /baina-box marketplace links to, instead of the whole vendor profile. */
export default async function VendorBainaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const store = await loadStorefront(id);
  if (!store) notFound();
  // Sample listings sell no boxes — their profile page handles the enquiry.
  if (store.kind !== "live") redirect(`/vendors/${id}`);

  return (
    <PublicShell detail>
      <VendorBainaListing profile={store.profile} />
    </PublicShell>
  );
}
