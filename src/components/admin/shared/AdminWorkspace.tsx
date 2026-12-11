"use client";

import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "./PageHeader";
import Tabs from "./Tabs";
import { EmbeddedInWorkspace } from "./workspaceContext";

export interface WorkspaceTab {
  id: string;
  label: string;
  /** Items waiting on this tab; shown as "Label (n)" when above zero. */
  count?: number;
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
  onActiveTab,
}: {
  title: string;
  subtitle: string;
  tabs: WorkspaceTab[];
  /** Called whenever a tab becomes the visible one (e.g. to mark it seen). */
  onActiveTab?: (id: string) => void;
}) {
  const searchParams = useSearchParams();
  const requested = searchParams.get("tab");
  const active = tabs.find((t) => t.id === requested) ?? tabs[0];
  useEffect(() => {
    onActiveTab?.(active.id);
    // Only when the visible tab changes, not on every parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active.id]);

  // Switching tabs drops the previous tab's deep-link params (e.g. ?vendor=).
  const selectTab = (id: string) => {
    const url = new URL(window.location.href);
    url.search = id === tabs[0].id ? "" : `?tab=${encodeURIComponent(id)}`;
    // `null` state, not window.history.state: Next 16 only syncs
    // useSearchParams when the state isn't one of its own entries.
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin Panel" title={title} subtitle={subtitle} />
      <Tabs
        tabs={tabs.map(({ id, label, count }) => ({
          id,
          label: count && count > 0 ? `${label} (${count > 99 ? "99+" : count})` : label,
        }))}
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
