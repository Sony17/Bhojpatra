"use client";

import AdminWorkspace, { type WorkspaceTab } from "@/components/admin/shared/AdminWorkspace";
import { refreshWaitingCounts, useWaitingCounts } from "@/lib/admin/waitingCounts";
import ApprovalsConsole from "@/components/admin/approvals/ApprovalsConsole";
import VenueApprovalsConsole from "@/components/admin/venues/VenueApprovalsConsole";
import MenuModerationConsole from "@/components/admin/menus/MenuModerationConsole";

export default function ApprovalsWorkspace() {
  const waiting = useWaitingCounts();
  // Switching tabs refreshes the counts (an approval elsewhere may have changed them).
  const onActiveTab = () => {
    void refreshWaitingCounts();
  };
  const tabs: WorkspaceTab[] = [
    { id: "vendors", label: "Vendors & KYC", count: waiting?.tabs.vendors, render: () => <ApprovalsConsole /> },
    { id: "venues", label: "Venues", count: waiting?.tabs.venues, render: () => <VenueApprovalsConsole /> },
    { id: "menus", label: "Menus", count: waiting?.tabs.menus, render: () => <MenuModerationConsole /> },
  ];
  return (
    <AdminWorkspace
      title="Approvals"
      subtitle="Review new vendors and KYC, publish venues, and moderate vendor menus."
      tabs={tabs}
      onActiveTab={onActiveTab}
    />
  );
}
