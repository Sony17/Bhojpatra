import type { Metadata } from "next";
import ReferralManagement from "@/components/admin/referrals/ReferralManagement";

export const metadata: Metadata = { title: "Partners" };

export default function ReferralsPage() {
  return <ReferralManagement />;
}
