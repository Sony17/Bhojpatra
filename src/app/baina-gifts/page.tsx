import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import BainaLanding from "@/components/landing/BainaLanding";
import { listingCateringCategories } from "@/lib/data";
import { loadCatalogSnapshot } from "@/lib/catalogSnapshot";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Baina & Gift Boxes for Every Occasion — Bhojpatra",
  description:
    "Traditional Baina, mithai boxes, dry fruits and gift hampers from trusted sweet houses for weddings, festivals and corporate gifting.",
};

export default async function BainaGiftsPage() {
  // The live sweet houses (same snapshot /baina-box paints from).
  const catalog = await loadCatalogSnapshot();
  const sweetHouses = (catalog?.vendors.vendors ?? []).filter((v) => listingCateringCategories(v).includes("baina-box"));
  return (
    <PublicShell hero>
      <BainaLanding sweetHouses={sweetHouses} />
    </PublicShell>
  );
}
