import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PublicShell from "@/components/app/PublicShell";
import VendorFullMenu from "@/components/vendors/VendorFullMenu";
import VendorStorefront from "@/components/vendors/VendorStorefront";
import { loadStorefront } from "../storefront";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const store = await loadStorefront(id);
  if (store) {
    const name =
      store.kind === "live" ? store.profile.business : store.listing.name;
    const city = store.kind === "live" ? store.profile.city : store.listing.city;
    return {
      title: `Full Menu — ${name} | Bhojpatra`,
      description: `Browse the menu of ${name} in ${city} on Bhojpatra.`,
    };
  }
  return {
    title: "Caterer Full Menu — Bhojpatra",
    description: "Browse caterer menus on Bhojpatra.",
  };
}

export default async function VendorFullMenuPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const store = await loadStorefront(id);
  if (!store) notFound();

  // A live caterer's menu is the Menu tab of their storefront (same page,
  // opened on that tab). Curated samples keep the standalone menu view.
  if (store.kind === "live") {
    return (
      <PublicShell detail footer={false}>
        <VendorStorefront profile={store.profile} stall={store.stall} initialTab="menu" />
      </PublicShell>
    );
  }

  return (
    <PublicShell detail footer={false}>
      <VendorFullMenu
        vendorId={id}
        profile={null}
        listing={store.listing}
        stall={store.stall}
      />
    </PublicShell>
  );
}
