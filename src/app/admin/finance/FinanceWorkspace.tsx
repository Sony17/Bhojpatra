"use client";

import AdminWorkspace, { type WorkspaceTab } from "@/components/admin/shared/AdminWorkspace";
import PaymentTracking from "@/components/admin/payments/PaymentTracking";
import SettlementTracking from "@/components/admin/settlements/SettlementTracking";
import RefundManagement from "@/components/admin/refunds/RefundManagement";

const TABS: WorkspaceTab[] = [
  { id: "payments", label: "Payments", render: () => <PaymentTracking /> },
  { id: "settlements", label: "Settlements", render: () => <SettlementTracking /> },
  { id: "refunds", label: "Refunds", render: () => <RefundManagement /> },
];

export default function FinanceWorkspace() {
  return (
    <AdminWorkspace
      title="Finance"
      subtitle="Customer payments, vendor payouts and refunds."
      tabs={TABS}
    />
  );
}
