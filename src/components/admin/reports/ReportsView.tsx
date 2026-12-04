"use client";

/**
 * Reports — tabular, exportable summaries for finance/ops. Numbers-first (as
 * opposed to the dashboard's charts). Every figure is derived from the real
 * orders in `GET /api/bookings` — the same source the dashboard uses — so no
 * demo numbers are ever shown. Cancelled orders are left out of every total.
 * Where there is no data yet, each table shows an honest empty state.
 */

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/admin/shared/PageHeader";
import StatCard from "@/components/admin/shared/StatCard";
import WidgetCard from "@/components/admin/shared/WidgetCard";
import DataTable, { type Column } from "@/components/admin/shared/DataTable";
import Tabs from "@/components/admin/shared/Tabs";
import EmptyState from "@/components/admin/shared/EmptyState";
import LoadingSkeleton from "@/components/admin/shared/LoadingSkeleton";
import { exportCsv } from "@/components/admin/shared/exportCsv";
import { money } from "@/components/admin/shared/money";
import { BarChart, Wallet, Calendar, Store } from "@/components/admin/shared/icons";
import { Button } from "@/components/ui";
import { MONTHS_SHORT, parseEventDate } from "@/lib/admin/bookingPeriods";

/** The fields of a persisted order this page reads. */
interface OrderRow {
  id: string;
  date: string;
  vendor: string;
  city: string;
  amount: number;
  status: string;
}

interface MonthlyRow {
  ordinal: number;
  month: string;
  revenue: number;
  bookings: number;
}

interface VendorRow {
  vendor: string;
  bookings: number;
  revenue: number;
}

interface CityRow {
  city: string;
  bookings: number;
  revenue: number;
}

function toOrderRow(o: Record<string, unknown>): OrderRow {
  return {
    id: String(o.id),
    date: typeof o.date === "string" ? o.date : "",
    vendor: typeof o.vendor === "string" && o.vendor ? o.vendor : "Bhojpatra",
    city: typeof o.city === "string" && o.city ? o.city : "",
    amount: Number(o.amount) || 0,
    status: typeof o.status === "string" ? o.status : "Confirmed",
  };
}

const TABS = [
  { id: "monthly", label: "Monthly Revenue" },
  { id: "vendors", label: "Vendor Performance" },
  { id: "cities", label: "Top Cities" },
];

export default function ReportsView() {
  const [tab, setTab] = useState("monthly");
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/bookings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { orders?: Record<string, unknown>[] }) => {
        if (!active) return;
        setOrders(
          (Array.isArray(d.orders) ? d.orders : [])
            .map(toOrderRow)
            .filter((o) => o.status !== "Cancelled"),
        );
      })
      .catch(() => {
        if (!active) return;
        setLoadError(true);
        setOrders([]);
      });
    return () => {
      active = false;
    };
  }, []);

  // Month of the event date, oldest → newest. Orders with an unreadable date
  // still count in the headline totals, just not in a month row.
  const monthly = useMemo<MonthlyRow[]>(() => {
    const byOrdinal = new Map<number, MonthlyRow>();
    for (const o of orders ?? []) {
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

  const vendors = useMemo<VendorRow[]>(() => {
    const byVendor = new Map<string, VendorRow>();
    for (const o of orders ?? []) {
      const row = byVendor.get(o.vendor) ?? { vendor: o.vendor, bookings: 0, revenue: 0 };
      row.bookings += 1;
      row.revenue += o.amount;
      byVendor.set(o.vendor, row);
    }
    return [...byVendor.values()].sort((a, b) => b.revenue - a.revenue);
  }, [orders]);

  const cities = useMemo<CityRow[]>(() => {
    const byCity = new Map<string, CityRow>();
    for (const o of orders ?? []) {
      if (!o.city || o.city === "—") continue;
      const row = byCity.get(o.city) ?? { city: o.city, bookings: 0, revenue: 0 };
      row.bookings += 1;
      row.revenue += o.amount;
      byCity.set(o.city, row);
    }
    return [...byCity.values()].sort((a, b) => b.bookings - a.bookings || b.revenue - a.revenue);
  }, [orders]);

  const totals = useMemo(() => {
    const all = orders ?? [];
    return {
      revenue: all.reduce((s, o) => s + o.amount, 0),
      bookings: all.length,
      vendors: vendors.length,
      topCity: cities[0]?.city ?? "—",
    };
  }, [orders, vendors, cities]);

  const exportMonthly = () =>
    exportCsv(
      "bhojpatra-monthly-report.csv",
      monthly.map((m) => ({ Month: m.month, Revenue: m.revenue, Bookings: m.bookings })),
    );

  const exportVendors = () =>
    exportCsv(
      "bhojpatra-vendor-report.csv",
      vendors.map((v) => ({ Vendor: v.vendor, Bookings: v.bookings, Revenue: v.revenue })),
    );

  const exportCities = () =>
    exportCsv(
      "bhojpatra-city-report.csv",
      cities.map((c) => ({ City: c.city, Bookings: c.bookings, Revenue: c.revenue })),
    );

  const revenueCell = (n: number) => (
    <span className="font-display font-semibold text-ink">{money(n)}</span>
  );

  const monthlyCols: Column<MonthlyRow>[] = [
    { key: "month", header: "Month", cell: (m) => <span className="font-medium text-ink">{m.month}</span> },
    { key: "bookings", header: "Bookings", cell: (m) => <span className="text-ink-soft">{m.bookings}</span> },
    {
      key: "revenue",
      header: "Booking value",
      cell: (m) => revenueCell(m.revenue),
      className: "text-right",
      headerClassName: "text-right",
    },
  ];

  const vendorCols: Column<VendorRow>[] = [
    { key: "vendor", header: "Vendor", cell: (v) => <span className="font-medium text-ink">{v.vendor}</span> },
    { key: "bookings", header: "Bookings", cell: (v) => <span className="text-ink-soft">{v.bookings}</span> },
    {
      key: "revenue",
      header: "Booking value",
      cell: (v) => revenueCell(v.revenue),
      className: "text-right",
      headerClassName: "text-right",
    },
  ];

  const cityCols: Column<CityRow>[] = [
    { key: "city", header: "City", cell: (c) => <span className="font-medium text-ink">{c.city}</span> },
    { key: "bookings", header: "Bookings", cell: (c) => <span className="text-ink-soft">{c.bookings}</span> },
    {
      key: "revenue",
      header: "Booking value",
      cell: (c) => revenueCell(c.revenue),
      className: "text-right",
      headerClassName: "text-right",
    },
  ];

  const noData = (
    <EmptyState
      title="No bookings yet"
      message="This report fills in from real orders as customers book."
    />
  );

  const exportButton = (onClick: () => void, rows: number) => (
    <Button type="button" variant="secondary" size="sm" onClick={onClick} disabled={rows === 0}>
      Export CSV
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Panel"
        title="Reports"
        subtitle="Downloadable booking-value, vendor and city summaries from real orders (cancelled orders excluded)."
      />

      {orders === null ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <>
          {loadError && (
            <p role="alert" className="rounded-xl border border-maroon/30 bg-cream-2 px-4 py-3 text-sm text-maroon">
              Couldn&apos;t load bookings. Please refresh the page.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
            <StatCard icon={Wallet} label="Booking Value (all time)" value={money(totals.revenue)} />
            <StatCard icon={Calendar} label="Bookings (all time)" value={String(totals.bookings)} />
            <StatCard icon={Store} label="Vendors with Bookings" value={String(totals.vendors)} />
            <StatCard icon={BarChart} label="Top City" value={totals.topCity} />
          </div>

          <Tabs tabs={TABS} active={tab} onChange={setTab} />

          {tab === "monthly" && (
            <WidgetCard title="Monthly Booking Value" action={exportButton(exportMonthly, monthly.length)}>
              <DataTable
                columns={monthlyCols}
                rows={monthly}
                getRowKey={(m) => String(m.ordinal)}
                bare
                minWidthClass="min-w-[480px]"
                empty={noData}
              />
            </WidgetCard>
          )}

          {tab === "vendors" && (
            <WidgetCard title="Vendor Performance" action={exportButton(exportVendors, vendors.length)}>
              <DataTable
                columns={vendorCols}
                rows={vendors}
                getRowKey={(v) => v.vendor}
                bare
                minWidthClass="min-w-[520px]"
                empty={noData}
              />
            </WidgetCard>
          )}

          {tab === "cities" && (
            <WidgetCard title="Top Cities by Bookings" action={exportButton(exportCities, cities.length)}>
              <DataTable
                columns={cityCols}
                rows={cities}
                getRowKey={(c) => c.city}
                bare
                minWidthClass="min-w-[360px]"
                empty={noData}
              />
            </WidgetCard>
          )}
        </>
      )}
    </div>
  );
}
