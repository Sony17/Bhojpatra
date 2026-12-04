"use client";

import AdminWorkspace, { type WorkspaceTab } from "@/components/admin/shared/AdminWorkspace";
import ApprovalsConsole from "@/components/admin/approvals/ApprovalsConsole";
import VenueApprovalsConsole from "@/components/admin/venues/VenueApprovalsConsole";
import MenuModerationConsole from "@/components/admin/menus/MenuModerationConsole";

const TABS: WorkspaceTab[] = [
  { id: "vendors", label: "Vendors & KYC", render: () => <ApprovalsConsole /> },
  { id: "venues", label: "Venues", render: () => <VenueApprovalsConsole /> },
  { id: "menus", label: "Menus", render: () => <MenuModerationConsole /> },
];

export default function ApprovalsWorkspace() {
  return (
    <AdminWorkspace
      title="Approvals"
      subtitle="Review new vendors and KYC, publish venues, and moderate vendor menus."
      tabs={TABS}
    />
  );
}
