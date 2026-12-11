import type { Metadata } from "next";
import { Suspense } from "react";
import SettingsView from "@/components/admin/settings/SettingsView";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  // SettingsView reads `?tab=` — a Suspense boundary keeps the page prerenderable.
  return (
    <Suspense fallback={null}>
      <SettingsView />
    </Suspense>
  );
}
