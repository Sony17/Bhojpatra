import type { Metadata } from "next";
import { Suspense } from "react";
import ApprovalsWorkspace from "./ApprovalsWorkspace";

export const metadata: Metadata = { title: "Approvals" };

export default function ApprovalsPage() {
  // The workspace reads `?tab=` — a Suspense boundary keeps the page prerenderable.
  return (
    <Suspense fallback={null}>
      <ApprovalsWorkspace />
    </Suspense>
  );
}
