import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import CartView from "@/components/saved/CartView";

export const metadata: Metadata = {
  title: "Cart — Bhojpatra",
  description: "Bookings you've started on Bhojpatra and can finish any time.",
  robots: { index: false },
};

export default function CartPage() {
  return (
    <PublicShell>
      <CartView />
    </PublicShell>
  );
}
