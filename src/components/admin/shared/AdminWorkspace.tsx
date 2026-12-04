"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "./PageHeader";
import Tabs from "./Tabs";
import { EmbeddedInWorkspace } from "./workspaceContext";

export interface WorkspaceTab {
  id: string;
  label: string;
  render: () => ReactNode;
}

/**
 * One sidebar item that hosts several consoles as tabs (Inbox, Approvals,
 * Finance). The active tab lives in the URL (`?tab=`), so the old per-console
 * URLs can redirect straight to their tab, deep links like `?vendor=<id>` keep
 * working, and in-app links that only change `?tab=` switch tabs correctly.
 */
export default function AdminWorkspace({
  title,
  subtitle,
  tabs,
}: {
  title: string;
  subtitle: string;
  tabs: WorkspaceTab[];
}) {
  const searchParams = useSearchParams();
  const requested = searchParams.get("tab");
  const active = tabs.find((t) => t.id === requested) ?? tabs[0];

  // Switching tabs drops the previous tab's deep-link params (e.g. ?vendor=).
  const selectTab = (id: string) => {
    const url = new URL(window.location.href);
    url.search = id === tabs[0].id ? "" : `?tab=${encodeURIComponent(id)}`;
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin Panel" title={title} subtitle={subtitle} />
      <Tabs
        tabs={tabs.map(({ id, label }) => ({ id, label }))}
        active={active.id}
        onChange={selectTab}
      />
      {/* Keyed so each tab mounts fresh and reads its own deep-link params. */}
      <EmbeddedInWorkspace.Provider value={true}>
        <div key={active.id}>{active.render()}</div>
      </EmbeddedInWorkspace.Provider>
    </div>
  );
}
