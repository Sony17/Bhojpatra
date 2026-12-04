"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "@/components/admin/shared/PageHeader";
import Tabs, { type TabItem } from "@/components/admin/shared/Tabs";
import BookingManagement from "@/components/admin/bookings/BookingManagement";
import CustomerManagement from "@/components/admin/customers/CustomerManagement";

const TABS: TabItem[] = [
  { id: "bookings", label: "Bookings" },
  { id: "customers", label: "Customers" },
];

/**
 * One home for bookings and the customers who made them (formerly two sidebar
 * items: Bookings, and Customers with its own Bookings tab). Bookings open by
 * default; `?tab=customers` deep-links to the customer directory, which is
 * where the old /admin/customers URL now redirects.
 */
export default function BookingsWorkspace() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(
    searchParams.get("tab") === "customers" ? "customers" : "bookings",
  );

  // Keep the URL in step so a refresh or a shared link reopens the same tab.
  const selectTab = (next: string) => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "bookings") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Panel"
        title="Bookings & Customers"
        subtitle="Every booking, and every customer with their lifetime value and booking history. Export either list as CSV."
      />
      <Tabs tabs={TABS} active={tab} onChange={selectTab} />
      {tab === "bookings" && <BookingManagement embedded />}
      {tab === "customers" && <CustomerManagement />}
    </div>
  );
}
