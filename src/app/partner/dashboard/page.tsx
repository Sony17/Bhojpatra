import type { Metadata } from "next";
import RequireSession from "@/components/auth/RequireSession";
import PartnerDashboard from "@/components/partner/PartnerDashboard";

export const metadata: Metadata = {
  title: "Partner Dashboard — Bhojpatra",
  description:
    "Track the feasts you've referred to Bhojpatra — share your referral link, watch confirmed bookings roll in and settle your earnings with our team.",
};

// The Partner Portal owns the full viewport (own sidebar / topbar / bottom
// nav), like the Vendor Portal, so it renders outside PublicShell.
export default function PartnerDashboardPage() {
  return (
    <RequireSession role="partner">
      <PartnerDashboard />
    </RequireSession>
  );
}
