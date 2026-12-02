import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import WishlistView from "@/components/saved/WishlistView";

export const metadata: Metadata = {
  title: "Wishlist — Bhojpatra",
  description: "Caterers and venues you've saved on Bhojpatra.",
  robots: { index: false },
};

export default function WishlistPage() {
  return (
    <PublicShell>
      <WishlistView />
    </PublicShell>
  );
}
