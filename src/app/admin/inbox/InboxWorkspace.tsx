"use client";

import AdminWorkspace, { type WorkspaceTab } from "@/components/admin/shared/AdminWorkspace";
import LeadGeneration from "@/components/admin/leads/LeadGeneration";
import Enquiries from "@/components/admin/enquiries/Enquiries";
import SupportTickets from "@/components/admin/support/SupportTickets";

const TABS: WorkspaceTab[] = [
  { id: "leads", label: "Leads", render: () => <LeadGeneration /> },
  { id: "enquiries", label: "Enquiries", render: () => <Enquiries /> },
  { id: "support", label: "Support Tickets", render: () => <SupportTickets /> },
];

export default function InboxWorkspace() {
  return (
    <AdminWorkspace
      title="Inbox"
      subtitle="Leads, enquiries and support requests in one place. Each list exports as CSV."
      tabs={TABS}
    />
  );
}
