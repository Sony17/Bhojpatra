"use client";

import AdminWorkspace, { type WorkspaceTab } from "@/components/admin/shared/AdminWorkspace";
import { markSeen, refreshWaitingCounts, useWaitingCounts } from "@/lib/admin/waitingCounts";
import LeadGeneration from "@/components/admin/leads/LeadGeneration";
import Enquiries from "@/components/admin/enquiries/Enquiries";
import SupportTickets from "@/components/admin/support/SupportTickets";
import FeedbackList from "@/components/admin/feedback/FeedbackList";

export default function InboxWorkspace() {
  const waiting = useWaitingCounts();
  // Opening Leads / Enquiries marks them seen; any tab refreshes the counts.
  const onActiveTab = (id: string) => {
    if (id === "leads" || id === "enquiries") markSeen(id);
    void refreshWaitingCounts();
  };
  const tabs: WorkspaceTab[] = [
    { id: "leads", label: "Leads", count: waiting?.tabs.leads, render: () => <LeadGeneration /> },
    { id: "enquiries", label: "Enquiries", count: waiting?.tabs.enquiries, render: () => <Enquiries /> },
    { id: "support", label: "Support Tickets", count: waiting?.tabs.support, render: () => <SupportTickets /> },
    { id: "feedback", label: "Feedback", render: () => <FeedbackList /> },
  ];
  return (
    <AdminWorkspace
      title="Inbox"
      subtitle="Leads, enquiries, support requests and feedback in one place. Each list exports as CSV."
      tabs={tabs}
      onActiveTab={onActiveTab}
    />
  );
}
