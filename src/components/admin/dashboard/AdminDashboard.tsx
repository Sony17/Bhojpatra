"use client";

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/admin/shared/PageHeader";
import StatCard from "@/components/admin/shared/StatCard";
import PeriodPicker from "@/components/admin/shared/PeriodPicker";
import { Calendar, ShieldCheck, TrendingUp, Wallet } from "@/components/admin/shared/icons";
import { money } from "@/components/admin/shared/money";
import {
  computeTrend,
  defaultPeriod,
  inPeriod,
  parseEventDate,
  periodLabel,
  previousPeriod,
  trendCaption,
  type Period,
} from "@/lib/admin/bookingPeriods";
import RecentBookingsTable from "./RecentBookingsTable";
import PendingApprovalsPanel from "./PendingApprovalsPanel";
import AnalyticsPanels from "./AnalyticsPanels";
import ReportsPanel from "./ReportsPanel";
import LoadErrorNotice from "@/components/admin/shared/LoadErrorNotice";
import type {
  AdminBookingRow,
  BookingStatus,
  PendingVendorApproval,
  VendorApplication,
} from "@/lib/admin/types";

/** Map a persisted order (from `GET /api/bookings`) to the dashboard row shape. */
function toBookingRow(o: Record<string, unknown>): AdminBookingRow {
  return {
    id: String(o.id),
    customer: typeof o.customer === "string" ? o.customer : "Online Booking",
    ...(typeof o.phone === "string" && o.phone ? { phone: o.phone } : {}),
    ...(typeof o.email === "string" && o.email ? { email: o.email } : {}),
    occasion: typeof o.occasion === "string" ? o.occasion : "Feast",
    date: typeof o.date === "string" ? o.date : "",
    vendor: typeof o.vendor === "string" ? o.vendor : "Bhojpatra",
    city: typeof o.city === "string" ? o.city : "—",
    amount: Number(o.amount) || 0,
    status: (o.status as BookingStatus) ?? "Confirmed",
    ...(typeof o.createdAt === "string" && o.createdAt ? { createdAt: o.createdAt } : {}),
  };
}

/** When a booking was made — its placed time, else (legacy rows without one)
 *  its event date. "Recent" means recently booked, not a far-off event. */
function bookedOn(r: AdminBookingRow): Date | null {
  if (r.createdAt) {
    const d = new Date(r.createdAt);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return parseEventDate(r.date);
}

/**
 * Admin dashboard (landing). Reads only real, persisted data: recent bookings
 * from `/api/bookings`, pending vendor applications from
 * `/api/vendors/applications`, and collected advances from `/api/payments`.
 * Every figure — including the analytics trend charts at the bottom — is
 * derived from this live data; nothing is fabricated, and the panels link
 * through to the full consoles.
 */
export default function AdminDashboard() {
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [pending, setPending] = useState<PendingVendorApproval[]>([]);
  const [collected, setCollected] = useState(0);
  const [loading, setLoading] = useState(true);
  // Names of the sources that failed to load ("bookings", "payments"…), so a
  // 0 or ₹0 is never shown as if it were real.
  const [failed, setFailed] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  // Stable "now" for the period presets/default (avoids re-computing per render).
  const [today] = useState(() => new Date());
  // Selected reporting window. Null until bookings load, then defaulted to a
  // month that actually has data so the dashboard opens populated.
  const [period, setPeriod] = useState<Period | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const get = (url: string) =>
        fetch(url, { cache: "no-store" }).catch(() => null);
      const nextFailed: string[] = [];
      try {
        const [bRes, aRes, pRes] = await Promise.all([
          get("/api/bookings"),
          get("/api/vendors/applications"),
          get("/api/payments"),
        ]);
        if (!bRes?.ok) nextFailed.push("bookings");
        if (!aRes?.ok) nextFailed.push("vendor approvals");
        if (!pRes?.ok) nextFailed.push("payments");
        if (bRes?.ok) {
          const { orders } = (await bRes.json()) as {
            orders?: Record<string, unknown>[];
          };
          if (active && Array.isArray(orders)) {
            const rows = orders.map(toBookingRow);
            setBookings(rows);
            const dates = rows
              .map(bookedOn)
              .filter((d): d is Date => d !== null);
            setPeriod((prev) => prev ?? defaultPeriod(dates, today));
          }
        }
        if (aRes?.ok) {
          const { applications } = (await aRes.json()) as {
            applications?: VendorApplication[];
          };
          if (active && Array.isArray(applications))
            setPending(applications.filter((a) => a.status === "Pending"));
        }
        if (pRes?.ok) {
          const { payments } = (await pRes.json()) as {
            payments?: { amount?: number; status?: string }[];
          };
          // Failed gateway attempts moved no money — never count them.
          if (active && Array.isArray(payments))
            setCollected(
              payments
                .filter((p) => p.status !== "Failed")
                .reduce((s, p) => s + (Number(p.amount) || 0), 0),
            );
        }
      } catch {
        // A response that wasn't valid JSON — treat everything as unloaded.
        nextFailed.splice(0, nextFailed.length, "dashboard data");
      }
      if (active) {
        setFailed(nextFailed);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [today, reloadKey]);

  // A figure is "…" while loading and "—" if its source failed, never a fake 0.
  const figure = (source: string, value: string) =>
    loading ? "…" : failed.includes(source) || failed.includes("dashboard data") ? "—" : value;

  const retryLoad = () => {
    setFailed([]);
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  // Each booking paired with when it was booked (null when unreadable). The
  // period filter, "Recent Bookings" and the trends all read this — a booking
  // made today for a February event counts today.
  const dated = useMemo(
    () => bookings.map((b) => ({ row: b, date: bookedOn(b) })),
    [bookings],
  );

  const effectivePeriod: Period = useMemo(
    () => period ?? { kind: "all" },
    [period],
  );

  // Bookings inside the selected window. "All time" keeps everything (including
  // rows whose event date couldn't be parsed); dated windows require a real date.
  const periodBookings = useMemo(() => {
    const rows =
      effectivePeriod.kind === "all"
        ? dated
        : dated.filter((x) => x.date && inPeriod(x.date, effectivePeriod));
    // Newest booked first (rows with no readable time keep the API order last).
    return rows
      .slice()
      .sort((a, b) => (b.date?.getTime() ?? -Infinity) - (a.date?.getTime() ?? -Infinity))
      .map((x) => x.row);
  }, [dated, effectivePeriod]);

  // Month-over-month (or period-over-period) delta for the Total Bookings card.
  const bookingsTrend = useMemo(() => {
    if (effectivePeriod.kind === "all") return undefined;
    const prev = previousPeriod(effectivePeriod);
    if (!prev) return undefined;
    const prevCount = dated.filter(
      (x) => x.date && inPeriod(x.date, prev),
    ).length;
    return (
      computeTrend(
        periodBookings.length,
        prevCount,
        trendCaption(effectivePeriod),
      ) ?? undefined
    );
  }, [dated, effectivePeriod, periodBookings.length]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Admin Panel"
        title="Dashboard"
        subtitle="Your marketplace at a glance."
      />

      {failed.length > 0 && (
        <LoadErrorNotice what={failed.join(", ")} onRetry={retryLoad} />
      )}

      {/* Reporting window — filters Total Bookings + Recent Bookings below. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          Booked:{" "}
          <span className="font-semibold text-ink">
            {periodLabel(effectivePeriod)}
          </span>
        </p>
        <PeriodPicker value={effectivePeriod} onChange={setPeriod} today={today} />
      </div>

      {/* Live headline figures — 2×2 on phones, one row of four on desktop. */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <StatCard
          icon={Calendar}
          label="Total Bookings"
          href="/admin/bookings"
          value={figure("bookings", String(periodBookings.length))}
          trend={bookingsTrend}
          sub={
            effectivePeriod.kind === "all"
              ? "All time"
              : periodLabel(effectivePeriod)
          }
        />
        <StatCard
          icon={ShieldCheck}
          label="Pending Vendor Approvals"
          href="/admin/approvals"
          value={figure("vendor approvals", String(pending.length))}
        />
        <StatCard
          icon={Wallet}
          label="Advance Collected"
          href="/admin/finance"
          value={figure("payments", money(collected))}
        />
        <StatCard
          icon={TrendingUp}
          label="Booking Value"
          href="/admin/bookings"
          value={figure(
            "bookings",
            money(periodBookings.reduce((s, b) => s + (b.amount || 0), 0)),
          )}
          sub={
            effectivePeriod.kind === "all"
              ? "All time"
              : periodLabel(effectivePeriod)
          }
        />
      </div>

      <RecentBookingsTable
        rows={periodBookings.slice(0, 6)}
        seeAllHref="/admin/bookings"
      />

      <PendingApprovalsPanel
        approvals={pending.slice(0, 5)}
        seeAllHref="/admin/approvals"
        reviewHref={(v) => {
          const app = v as VendorApplication;
          // Fast-track sign-ups without an account are reviewed in their own tab.
          return app.source === "fast-track" && !app.hasAccount
            ? "/admin/approvals?tab=fasttrack"
            : `/admin/approvals?app=${encodeURIComponent(v.id)}`;
        }}
      />

      {/* Trend charts over the full booking history — the period filter above
          doesn't apply here (a one-month window can't show a trend). */}
      <AnalyticsPanels bookings={dated} />

      {/* Former Reports page: month / vendor / city tables with CSV export. */}
      <ReportsPanel bookings={bookings} loading={loading} />
    </div>
  );
}
