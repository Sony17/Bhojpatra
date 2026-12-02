import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import EventEssentialsExplorer from "@/components/collections/EventEssentialsExplorer";

export const metadata: Metadata = {
  title: "Event Essentials — Bhojpatra",
  description:
    "Decoration, service staff, premium tableware and live counters for your event — priced upfront and booked with your stall.",
};

export default function EventEssentialsPage() {
  return (
    <PublicShell>
      <EventEssentialsExplorer />
    </PublicShell>
  );
}
