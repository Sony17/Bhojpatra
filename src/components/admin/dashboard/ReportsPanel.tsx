"use client";

/**
 * Reports & exports — the former /admin/reports page, now a dashboard panel.
 * Tabular booking-value summaries (by month, vendor and city) with CSV export,
 * derived from the same live bookings the dashboard already loaded. Cancelled
 * orders are left out of every figure, exactly as the old page did.
 */

import { useMemo, useState } from "react";
import WidgetCard from "@/components/admin/shared/WidgetCard";
import DataTable, { type Column } from "@/components/admin/shared/DataTable";
import Tabs from "@/components/admin/shared/Tabs";
import EmptyState from "@/components/admin/shared/EmptyState";
import { exportCsv } from "@/components/admin/shared/exportCsv";
import { money } from "@/components/admin/shared/money";
import { Button } from "@/components/ui";
import { MONTHS_SHORT, parseEventDate } from "@/lib/admin/bookingPeriods";
import type { AdminBookingRow } from "@/lib/admin/types";

interface MonthlyRow {
  ordinal: number;
  month: string;
  revenue: number;
  bookings: number;
}

interface GroupRow {
  name: string;
  bookings: number;
  revenue: number;
}

const TABS = [
  { id: "monthly", label: "By month" },
  { id: "vendors", label: "By vendor" },
  { id: "cities", label: "By city" },
];

export default function ReportsPanel({
  bookings,
  loading,
}: {
  bookings: AdminBookingRow[];
  /** True until the dashboard's bookings request settles. */
  loading: boolean;
}) {
  const [tab, setTab] = useState("monthly");

  const orders = useMemo(
    () => bookings.filter((b) => b.status !== "Cancelled"),
    [bookings],
  );

  // Month of the event date, oldest → newest. Orders with an unreadable date
  // still count in the totals, just not in a month row.
  const monthly = useMemo<MonthlyRow[]>(() => {
    const byOrdinal = new Map<number, MonthlyRow>();
    for (const o of orders) {
      const d = parseEventDate(o.date);
      if (!d) continue;
      const ordinal = d.getFullYear() * 12 + d.getMonth();
      const row = byOrdinal.get(ordinal) ?? {
        ordinal,
        month: `${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`,
        revenue: 0,
        bookings: 0,
      };
      row.revenue += o.amount;
      row.bookings += 1;
      byOrdinal.set(ordinal, row);
    }
    return [...byOrdinal.values()].sort((a, b) => a.ordinal - b.ordinal);
  }, [orders]);

  const vendors = useMemo<GroupRow[]>(() => {
    const by = new Map<string, GroupRow>();
    for (const o of orders) {
      const name = o.vendor || "Bhojpatra";
      const row = by.get(name) ?? { name, bookings: 0, revenue: 0 };
      row.bookings += 1;
      row.revenue += o.amount;
      by.set(name, row);
    }
    return [...by.values()].sort((a, b) => b.revenue - a.revenue);
  }, [orders]);

  const cities = useMemo<GroupRow[]>(() => {
    const by = new Map<string, GroupRow>();
    for (const o of orders) {
      if (!o.city || o.city === "—") continue;
      const row = by.get(o.city) ?? { name: o.city, bookings: 0, revenue: 0 };
      row.bookings += 1;
      row.revenue += o.amount;
      by.set(o.city, row);
    }
    return [...by.values()].sort(
      (a, b) => b.bookings - a.bookings || b.revenue - a.revenue,
    );
  }, [orders]);

  const totalValue = useMemo(
    () => orders.reduce((s, o) => s + o.amount, 0),
    [orders],
  );

  const exportCurrent = () => {
    if (tab === "monthly") {
      exportCsv(
        "bhojpatra-monthly-report.csv",
        monthly.map((m) => ({ Month: m.month, Bookings: m.bookings, "Booking value": m.revenue })),
      );
    } else if (tab === "vendors") {
      exportCsv(
        "bhojpatra-vendor-report.csv",
        vendors.map((v) => ({ Vendor: v.name, Bookings: v.bookings, "Booking value": v.revenue })),
      );
    } else {
      exportCsv(
        "bhojpatra-city-report.csv",
        cities.map((c) => ({ City: c.name, Bookings: c.bookings, "Booking value": c.revenue })),
      );
    }
  };

  const currentRows =
    tab === "monthly" ? monthly.length : tab === "vendors" ? vendors.length : cities.length;

  const valueCell = (n: number) => (
    <span className="font-display font-semibold text-ink">{money(n)}</span>
  );
  const groupCols = (label: string): Column<GroupRow>[] => [
    { key: "name", header: label, cell: (r) => <span className="font-medium text-ink">{r.name}</span> },
    { key: "bookings", header: "Bookings", cell: (r) => <span className="text-ink-soft">{r.bookings}</span> },
    {
      key: "revenue",
      header: "Booking value",
      cell: (r) => valueCell(r.revenue),
      className: "text-right",
      headerClassName: "text-right",
    },
  ];
  const monthlyCols: Column<MonthlyRow>[] = [
    { key: "month", header: "Month", cell: (m) => <span className="font-medium text-ink">{m.month}</span> },
    { key: "bookings", header: "Bookings", cell: (m) => <span className="text-ink-soft">{m.bookings}</span> },
    {
      key: "revenue",
      header: "Booking value",
      cell: (m) => valueCell(m.revenue),
      className: "text-right",
      headerClassName: "text-right",
    },
  ];

  const empty = (
    <EmptyState
      title={loading ? "Loading bookings…" : "No bookings yet"}
      message={loading ? undefined : "This report fills in from real orders as customers book."}
    />
  );

  return (
    <WidgetCard
      title="Reports & exports"
      action={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={exportCurrent}
          disabled={currentRows === 0}
        >
          Export CSV
        </Button>
      }
    >
      <div className="space-y-4" id="reports">
        <p className="text-sm text-ink-soft">
          All-time booking value{" "}
          <span className="font-semibold text-ink">{money(totalValue)}</span> across{" "}
          <span className="font-semibold text-ink">{orders.length}</span> bookings, from{" "}
          {vendors.length} vendor{vendors.length === 1 ? "" : "s"}. Cancelled
          orders are excluded.
        </p>
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
        {tab === "monthly" && (
          <DataTable
            columns={monthlyCols}
            rows={monthly}
            getRowKey={(m) => String(m.ordinal)}
            bare
            minWidthClass="min-w-[480px]"
            empty={empty}
          />
        )}
        {tab === "vendors" && (
          <DataTable
            columns={groupCols("Vendor")}
            rows={vendors}
            getRowKey={(v) => v.name}
            bare
            minWidthClass="min-w-[520px]"
            empty={empty}
          />
        )}
        {tab === "cities" && (
          <DataTable
            columns={groupCols("City")}
            rows={cities}
            getRowKey={(c) => c.name}
            bare
            minWidthClass="min-w-[360px]"
            empty={empty}
          />
        )}
      </div>
    </WidgetCard>
  );
}
