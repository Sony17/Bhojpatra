import type { Metadata } from "next";
import { Suspense } from "react";
import FinanceWorkspace from "./FinanceWorkspace";

export const metadata: Metadata = { title: "Finance" };

export default function FinancePage() {
  // The workspace reads `?tab=` — a Suspense boundary keeps the page prerenderable.
  return (
    <Suspense fallback={null}>
      <FinanceWorkspace />
    </Suspense>
  );
}
