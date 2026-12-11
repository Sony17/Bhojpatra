"use client";

/**
 * Settlement Tracking — vendor payouts, one row per vendor (expand for each
 * period entry). Each entry is a period's worth of a
 * vendor's completed bookings that Bhojpatra owes out: Gross (collected, net
 * of refunds) − Bhojpatra's commission − any advance already released. Distinct from Payments (money coming IN from customers):
 * this is money going OUT to vendors. Admins send the transfer (Razorpay
 * dashboard / UPI / bank) and record it here with its reference. The Vendor
 * Advances tab handles the pre-event part of the payout.
 */

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "@/components/admin/shared/PageHeader";
import StatCard from "@/components/admin/shared/StatCard";
import SearchBar from "@/components/admin/shared/SearchBar";
import SelectFilter from "@/components/admin/shared/SelectFilter";
import DataTable, { type Column } from "@/components/admin/shared/DataTable";
import StatusBadge from "@/components/admin/shared/StatusBadge";
import Pagination from "@/components/admin/shared/Pagination";
import Tabs from "@/components/admin/shared/Tabs";
import EmptyState from "@/components/admin/shared/EmptyState";
import { exportCsv } from "@/components/admin/shared/exportCsv";
import { money } from "@/components/admin/shared/money";
import { Banknote, Wallet, Store, ChevronRight } from "@/components/admin/shared/icons";
import { formatCommissionPercent } from "@/lib/vendorCommission";
import { Button } from "@/components/ui";
import LoadingSkeleton from "@/components/admin/shared/LoadingSkeleton";
import type { VendorSettlement } from "@/lib/admin/types";
import PayoutModal, { type PayoutDetails } from "./PayoutModal";
import VendorAdvances from "./VendorAdvances";

const PAGE_SIZE = 8;

const STATUS_OPTIONS = [
  { label: "All Statuses", value: "All" },
  { label: "Pending", value: "Pending" },
  { label: "Processing", value: "Processing" },
  { label: "Settled", value: "Settled" },
];

const TABS = [
  { id: "periods", label: "Period Payouts" },
  { id: "advances", label: "Vendor Advances" },
];

export default function SettlementTracking() {
  // `?view=advances` (e.g. from a vendor's commission card) opens that tab.
  const view = useSearchParams().get("view");
  const [tab, setTab] = useState(view === "advances" ? "advances" : "periods");
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Panel"
        title="Settlements"
        subtitle="Vendor payouts — advances before the event, balance after it."
      />
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === "periods" ? <PeriodPayouts /> : <VendorAdvances />}
    </div>
  );
}

/** All of one vendor's period entries, rolled up — one row in the list. */
interface VendorGroup {
  vendor: string;
  entries: VendorSettlement[];
  due: number;
  settled: number;
  bookings: number;
  pendingCount: number;
}

function PeriodPayouts() {
  // Real settlement rows only (derived server-side from completed bookings) —
  // no demo seed. Null until the first fetch settles.
  const [rows, setRows] = useState<VendorSettlement[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  /** Vendors whose individual period entries are expanded. */
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [settling, setSettling] = useState<VendorSettlement | null>(null);
  const [payoutsEnabled, setPayoutsEnabled] = useState(false);
  // Bumped to refetch — e.g. after a RazorpayX send failed server-side.
  const [reloadKey, setReloadKey] = useState(0);

  // Pull the real settlement rows (derived server-side from completed bookings).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/settlements", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const { settlements, payoutsEnabled: enabled } = (await res.json()) as {
          settlements?: VendorSettlement[];
          payoutsEnabled?: boolean;
        };
        if (cancelled) return;
        setPayoutsEnabled(Boolean(enabled));
        setLoadError(false);
        setRows(Array.isArray(settlements) ? settlements : []);
      } catch {
        if (cancelled) return;
        setLoadError(true);
        setRows((prev) => prev ?? []);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const onFilter = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setPage(1);
  };

  const stats = useMemo(() => {
    const all = rows ?? [];
    const pending = all.filter((r) => r.status === "Pending");
    const settled = all.filter((r) => r.status === "Settled");
    return {
      due: pending.reduce((s, r) => s + r.amount, 0),
      settled: settled.reduce((s, r) => s + r.amount, 0),
      vendors: new Set(all.map((r) => r.vendor)).size,
      // Bhojpatra's commission across every completed booking shown.
      commission: all.reduce((s, r) => s + (r.commission ?? 0), 0),
      commissionSettled: settled.reduce((s, r) => s + (r.commission ?? 0), 0),
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      const matchesQ =
        !needle ||
        r.id.toLowerCase().includes(needle) ||
        r.vendor.toLowerCase().includes(needle) ||
        r.period.toLowerCase().includes(needle);
      const matchesStatus = status === "All" || r.status === status;
      return matchesQ && matchesStatus;
    });
  }, [rows, q, status]);

  // One group per vendor (entries keep the server's newest-period-first
  // order); vendors with money still due float to the top.
  const groups = useMemo(() => {
    const byVendor = new Map<string, VendorGroup>();
    for (const r of filtered) {
      let g = byVendor.get(r.vendor);
      if (!g) {
        g = { vendor: r.vendor, entries: [], due: 0, settled: 0, bookings: 0, pendingCount: 0 };
        byVendor.set(r.vendor, g);
      }
      g.entries.push(r);
      g.bookings += r.bookings;
      if (r.status === "Settled") g.settled += r.amount;
      else {
        g.due += r.amount;
        if (r.status === "Pending") g.pendingCount += 1;
      }
    }
    return [...byVendor.values()].sort((a, b) => b.due - a.due || a.vendor.localeCompare(b.vendor));
  }, [filtered]);

  const pageGroups = groups.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const toggleVendor = (vendor: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(vendor)) next.delete(vendor);
      else next.add(vendor);
      return next;
    });

  // PATCH the row with how the payout was sent.
  const markSettled = async (
    id: string,
    { method, reference, send, target }: PayoutDetails,
  ): Promise<string | null> => {
    try {
      const res = await fetch(`/api/settlements/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Settled", method, reference, send, target }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        settlement?: VendorSettlement;
        error?: string;
      };
      if (!res.ok) {
        if (send) setReloadKey((k) => k + 1);
        return data.error ?? "Couldn't save the settlement. Please try again.";
      }
      // Adopt the server's canonical row.
      setRows((prev) =>
        (prev ?? []).map((r) => (r.id === id ? (data.settlement ?? { ...r, status: "Settled" }) : r)),
      );
      setSettling(null);
      setToast(send ? "Payout sent via RazorpayX." : "Payout recorded.");
      return null;
    } catch {
      return "Couldn't save the settlement. Please try again.";
    }
  };

  const handleExport = () =>
    exportCsv(
      "bhojpatra-settlements.csv",
      filtered.map((r) => ({
        Settlement: r.id,
        Vendor: r.vendor,
        Period: r.period,
        Bookings: r.bookings,
        Gross: r.gross ?? r.amount,
        "Commission %": r.commissionPercent ?? 0,
        Commission: r.commission ?? 0,
        "Advance Paid": r.advancePaid ?? 0,
        Payout: r.amount,
        Status: r.status,
      })),
    );

  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  const columns: Column<VendorSettlement>[] = [
    {
      key: "id",
      header: "Period",
      cell: (r) => (
        <div className="min-w-0">
          <p className="font-medium text-ink">{r.period}</p>
          <p className="break-all text-xs text-ink-soft">{r.id}</p>
        </div>
      ),
    },
    { key: "bookings", header: "Bookings", cell: (r) => <span className="text-ink-soft">{r.bookings}</span> },
    {
      key: "gross",
      header: "Gross",
      cell: (r) => <span className="text-ink">{money(r.gross ?? r.amount)}</span>,
      className: "text-right",
      headerClassName: "text-right",
    },
    {
      key: "commission",
      header: "Commission",
      cell: (r) => (
        <div>
          <p className="text-ink">− {money(r.commission ?? 0)}</p>
          <p className="text-xs text-ink-soft">{formatCommissionPercent(r.commissionPercent ?? 0)}</p>
        </div>
      ),
      className: "text-right",
      headerClassName: "text-right",
    },
    {
      key: "advance",
      header: "Advance",
      cell: (r) => (
        <span className="text-ink-soft">
          {(r.advancePaid ?? 0) > 0 ? `− ${money(r.advancePaid!)}` : "—"}
        </span>
      ),
      className: "text-right",
      headerClassName: "text-right",
    },
    {
      key: "amount",
      header: "Payout",
      cell: (r) => <p className="font-display font-semibold text-ink">{money(r.amount)}</p>,
      className: "text-right",
      headerClassName: "text-right",
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.status} />
          {r.lastFailure && r.status === "Pending" && (
            <p className="max-w-[14rem] text-xs font-medium text-maroon">Razorpay failed: {r.lastFailure}</p>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      headerClassName: "text-right",
      cell: (r) =>
        r.status === "Pending" ? (
          <Button size="sm" variant="primary" onClick={stop(() => setSettling(r))}>
            {r.lastFailure ? "Retry Payout" : "Pay / Mark Settled"}
          </Button>
        ) : (
          <span className="text-xs text-ink-soft">{r.status === "Processing" ? "Sending…" : "Paid out"}</span>
        ),
    },
  ];

  if (rows === null) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      {loadError && (
        <p role="alert" className="rounded-xl border border-maroon/30 bg-cream-2 px-4 py-3 text-sm text-maroon">
          Couldn&apos;t load settlements. Please refresh the page.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <StatCard icon={Banknote} label="Due to Vendors" value={money(stats.due)} />
        <StatCard icon={Wallet} label="Settled" value={money(stats.settled)} />
        <StatCard
          icon={Banknote}
          label="Platform Commission"
          value={money(stats.commission)}
          sub={`${money(stats.commissionSettled)} on settled payouts`}
        />
        <StatCard icon={Store} label="Vendors" value={String(stats.vendors)} />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBar
          value={q}
          onChange={onFilter(setQ)}
          placeholder="Search by vendor, period or ID…"
          className="lg:max-w-sm lg:flex-1"
        />
        <div className="flex flex-nowrap gap-2.5 overflow-x-auto no-scrollbar [&>*]:shrink-0">
          <SelectFilter label="Status" value={status} options={STATUS_OPTIONS} onChange={onFilter(setStatus)} />
          <Button type="button" variant="secondary" size="sm" onClick={handleExport} disabled={filtered.length === 0}>
            Export CSV
          </Button>
        </div>
      </div>

      {/* One row per vendor; expand to see and settle its individual period
          entries. */}
      {groups.length === 0 ? (
        <EmptyState
          title={rows.length ? "No settlements match" : "No settlements yet"}
          message={
            rows.length
              ? "Try a different search term or filters."
              : "Payouts appear here once a vendor's bookings are marked Completed."
          }
        />
      ) : (
        <ul className="space-y-3">
          {pageGroups.map((g) => {
            const isOpen = expanded.has(g.vendor);
            const bodyId = `stl-${g.entries[0].id}`;
            return (
              <li key={g.vendor} className="rounded-2xl border border-cream-3 bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => toggleVendor(g.vendor)}
                  aria-expanded={isOpen}
                  aria-controls={bodyId}
                  className="focus-ring flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-4 py-3.5 text-left sm:flex-nowrap sm:px-5"
                >
                  <ChevronRight
                    aria-hidden="true"
                    className={"h-5 w-5 shrink-0 text-maroon transition-transform " + (isOpen ? "rotate-90" : "")}
                  />
                  <span className="min-w-0 flex-1 basis-[calc(100%-3rem)] sm:basis-auto">
                    <span className="block font-semibold text-ink">{g.vendor}</span>
                    <span className="block text-xs text-ink-soft">
                      {g.entries.length} period{g.entries.length === 1 ? "" : "s"} · {g.bookings} booking
                      {g.bookings === 1 ? "" : "s"}
                      {g.pendingCount > 0 ? ` · ${g.pendingCount} to pay` : ""}
                    </span>
                  </span>
                  <span className="ml-9 text-left sm:ml-0 sm:text-right">
                    <span className="block font-display font-semibold text-ink">{money(g.due)}</span>
                    <span className="block text-xs text-ink-soft">due</span>
                  </span>
                  <span className="text-left sm:text-right">
                    <span className="block font-display font-semibold text-ink">{money(g.settled)}</span>
                    <span className="block text-xs text-ink-soft">settled</span>
                  </span>
                </button>
                {isOpen && (
                  <div id={bodyId} className="border-t border-cream-3 p-3 sm:p-4">
                    <DataTable
                      columns={columns}
                      rows={g.entries}
                      getRowKey={(r) => r.id}
                      minWidthClass="min-w-[860px]"
                      bare
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Pagination page={page} pageSize={PAGE_SIZE} total={groups.length} onPageChange={setPage} />

      {settling && (
        <PayoutModal
          key={settling.id}
          open
          title="Record vendor payout"
          subtitle={
            `${settling.vendor} · ${settling.period} · ${settling.bookings} booking${settling.bookings === 1 ? "" : "s"}. ` +
            `Gross ${money(settling.gross ?? settling.amount)} − commission ${money(settling.commission ?? 0)} (${formatCommissionPercent(settling.commissionPercent ?? 0)})` +
            ((settling.advancePaid ?? 0) > 0 ? ` − advance ${money(settling.advancePaid!)}` : "") +
            ` = ${money(settling.amount)}. Send the transfer first, then record it here.`
          }
          payee={settling.payee}
          payoutsEnabled={payoutsEnabled}
          lastFailure={settling.lastFailure}
          amount={settling.amount}
          submitLabel="Mark Settled"
          onClose={() => setSettling(null)}
          onSubmit={(d) => markSettled(settling.id, d)}
        />
      )}

      {toast && (
        <p
          role="status"
          className="inline-flex items-center gap-1.5 rounded-full bg-cream-2 px-3.5 py-1.5 text-sm font-medium text-ink"
        >
          <span aria-hidden="true" className="text-maroon">✓</span>
          {toast}
        </p>
      )}
    </div>
  );
}
