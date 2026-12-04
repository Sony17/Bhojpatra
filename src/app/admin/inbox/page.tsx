import type { Metadata } from "next";
import { Suspense } from "react";
import InboxWorkspace from "./InboxWorkspace";

export const metadata: Metadata = { title: "Inbox" };

export default function InboxPage() {
  // The workspace reads `?tab=` — a Suspense boundary keeps the page prerenderable.
  return (
    <Suspense fallback={null}>
      <InboxWorkspace />
    </Suspense>
  );
}
