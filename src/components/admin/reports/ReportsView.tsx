"use client";

/**
 * Reports — tabular, exportable summaries for finance/ops. Numbers-first (as
 * opposed to Analytics, which is the visual/chart view of the same data). Every
 * table can be pulled to CSV.
 */

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/admin/shared/PageHeader";
import StatCard from "@/components/admin/shared/StatCard";
import WidgetCard from "@/components/admin/shared/WidgetCard";
import DataTable, { type Column } from "@/components/admin/shared/DataTable";
import Tabs from "@/components/admin/shared/Tabs";
import { exportCsv } from "@/components/admin/shared/exportCsv";
import { money } from "@/components/admin/shared/money";
import { BarChart, Wallet, Calendar, Store } from "@/components/admin/shared/icons";
import { Button } from "@/components/ui";

interface MonthlyRow {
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
  label: string;
  value: number;
}

/** The fields of a live booking the reports aggregate. */
interface LiveOrder {
  amount: number;
  createdAt: string;
  vendor: string;
  city: string;
  status: string;
}

function toLiveOrder(o: Record<string, unknown>): LiveOrder {
  return {
    amount: Number(o.amount) || 0,
    createdAt: typeof o.createdAt === "string" ? o.createdAt : "",
    vendor: typeof o.vendor === "string" && o.vendor ? o.vendor : "Bhojpatra",
    city: typeof o.city === "string" && o.city ? o.city : "—",
    status: typeof o.status === "string" ? o.status : "",
  };
}

const MONTH_FMT = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" });

export default function ReportsView() {
  const [tab, setTab] = useState("monthly");
  const [orders, setOrders] = useState<LiveOrder[]>([]);

  // Every figure below comes from real bookings; cancelled ones are left out.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/bookings", { cache: "no-store" });
        if (!res.ok) return;
        const { orders: raw } = (await res.json()) as { orders?: Record<string, unknown>[] };
        if (cancelled || !Array.isArray(raw)) return;
        setOrders(raw.map(toLiveOrder).filter((o) => o.status !== "Cancelled"));
      } catch {
        // Network/parse failure — reports stay empty.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const monthly: MonthlyRow[] = useMemo(() => {
    const byMonth = new Map<string, MonthlyRow & { sort: number }>();
    for (const o of orders) {
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const row = byMonth.get(key) ?? {
        month: MONTH_FMT.format(d),
        revenue: 0,
        bookings: 0,
        sort: d.getFullYear() * 12 + d.getMonth(),
      };
      row.revenue += o.amount;
      row.bookings += 1;
      byMonth.set(key, row);
    }
    return [...byMonth.values()]
      .sort((a, b) => b.sort - a.sort)
      .map(({ month, revenue, bookings }) => ({ month, revenue, bookings }));
  }, [orders]);

  const vendorPerformance: VendorRow[] = useMemo(() => {
    const byVendor = new Map<string, VendorRow>();
    for (const o of orders) {
      const row = byVendor.get(o.vendor) ?? { vendor: o.vendor, bookings: 0, revenue: 0 };
      row.bookings += 1;
      row.revenue += o.amount;
      byVendor.set(o.vendor, row);
    }
    return [...byVendor.values()].sort((a, b) => b.revenue - a.revenue);
  }, [orders]);

  const topCities: CityRow[] = useMemo(() => {
    const byCity = new Map<string, number>();
    for (const o of orders) byCity.set(o.city, (byCity.get(o.city) ?? 0) + 1);
    return [...byCity.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  }, [orders]);

  const totals = useMemo(() => {
    const year = new Date().getFullYear();
    const ytd = orders.filter((o) => new Date(o.createdAt).getFullYear() === year);
    return {
      revenue: ytd.reduce((s, o) => s + o.amount, 0),
      bookings: ytd.length,
      vendors: vendorPerformance.length,
      topCity: topCities[0]?.label ?? "—",
    };
  }, [orders, vendorPerformance, topCities]);

  const exportMonthly = () =>
    exportCsv(
      "bhojpatra-monthly-report.csv",
      monthly.map((m) => ({ Month: m.month, Revenue: m.revenue, Bookings: m.bookings })),
    );

  const exportVendors = () =>
    exportCsv(
      "bhojpatra-vendor-report.csv",
      vendorPerformance.map((v) => ({
        Vendor: v.vendor,
        Bookings: v.bookings,
        Revenue: v.revenue,
      })),
    );

  const exportCities = () =>
    exportCsv(
      "bhojpatra-city-report.csv",
      topCities.map((c) => ({ City: c.label, Bookings: c.value })),
    );

  const monthlyCols: Column<MonthlyRow>[] = [
    { key: "month", header: "Month", cell: (m) => <span className="font-medium text-ink">{m.month}</span> },
    { key: "bookings", header: "Bookings", cell: (m) => <span className="text-ink-soft">{m.bookings}</span> },
    {
      key: "revenue",
      header: "Revenue",
      cell: (m) => <span className="font-display font-semibold text-ink">{money(m.revenue)}</span>,
      className: "text-right",
      headerClassName: "text-right",
    },
  ];

  const vendorCols: Column<VendorRow>[] = [
    { key: "vendor", header: "Vendor", cell: (v) => <span className="font-medium text-ink">{v.vendor}</span> },
    { key: "bookings", header: "Bookings", cell: (v) => <span className="text-ink-soft">{v.bookings}</span> },
    {
      key: "revenue",
      header: "Revenue",
      cell: (v) => <span className="font-display font-semibold text-ink">{money(v.revenue)}</span>,
      className: "text-right",
      headerClassName: "text-right",
    },
  ];

  const cityCols: Column<CityRow>[] = [
    { key: "label", header: "City", cell: (c) => <span className="font-medium text-ink">{c.label}</span> },
    {
      key: "value",
      header: "Bookings",
      cell: (c) => <span className="font-display font-semibold text-ink">{c.value}</span>,
      className: "text-right",
      headerClassName: "text-right",
    },
  ];

  const TABS = [
    { id: "monthly", label: "Monthly Revenue" },
    { id: "vendors", label: "Vendor Performance" },
    { id: "cities", label: "Top Cities" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Panel"
        title="Reports"
        subtitle="Downloadable revenue, vendor and city summaries."
      />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Revenue (YTD)" value={money(totals.revenue)} />
        <StatCard icon={Calendar} label="Bookings (YTD)" value={String(totals.bookings)} />
        <StatCard icon={Store} label="Vendors Tracked" value={String(totals.vendors)} />
        <StatCard icon={BarChart} label="Top City" value={totals.topCity} />
      </div>

      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === "monthly" && (
        <WidgetCard
          title="Monthly Revenue & Bookings"
          action={
            <Button type="button" variant="secondary" size="sm" onClick={exportMonthly}>
              Export CSV
            </Button>
          }
        >
          <DataTable columns={monthlyCols} rows={monthly} getRowKey={(m) => m.month} bare minWidthClass="min-w-[480px]" />
        </WidgetCard>
      )}

      {tab === "vendors" && (
        <WidgetCard
          title="Vendor Performance"
          action={
            <Button type="button" variant="secondary" size="sm" onClick={exportVendors}>
              Export CSV
            </Button>
          }
        >
          <DataTable columns={vendorCols} rows={vendorPerformance} getRowKey={(v) => v.vendor} bare minWidthClass="min-w-[520px]" />
        </WidgetCard>
      )}

      {tab === "cities" && (
        <WidgetCard
          title="Top Cities by Bookings"
          action={
            <Button type="button" variant="secondary" size="sm" onClick={exportCities}>
              Export CSV
            </Button>
          }
        >
          <DataTable columns={cityCols} rows={topCities} getRowKey={(c) => c.label} bare minWidthClass="min-w-[360px]" />
        </WidgetCard>
      )}
    </div>
  );
}
