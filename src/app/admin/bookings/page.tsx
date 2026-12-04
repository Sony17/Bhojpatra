import type { Metadata } from "next";
import { Suspense } from "react";
import BookingsWorkspace from "@/components/admin/bookings/BookingsWorkspace";

export const metadata: Metadata = { title: "Bookings & Customers" };

export default function BookingsPage() {
  // The workspace reads `?tab=` — a Suspense boundary keeps the page prerenderable.
  return (
    <Suspense fallback={null}>
      <BookingsWorkspace />
    </Suspense>
  );
}
