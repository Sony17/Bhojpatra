"use client";

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/admin/shared/PageHeader";
import StatCard from "@/components/admin/shared/StatCard";
import SearchBar from "@/components/admin/shared/SearchBar";
import SelectFilter from "@/components/admin/shared/SelectFilter";
import DataTable, { type Column } from "@/components/admin/shared/DataTable";
import StatusBadge from "@/components/admin/shared/StatusBadge";
import Pagination from "@/components/admin/shared/Pagination";
import EmptyState from "@/components/admin/shared/EmptyState";
import LoadErrorNotice from "@/components/admin/shared/LoadErrorNotice";
import LoadingSkeleton from "@/components/admin/shared/LoadingSkeleton";
import { exportCsv } from "@/components/admin/shared/exportCsv";
import { Button } from "@/components/ui";
import { OFFLINE_SAVE_MESSAGE } from "@/lib/saveErrors";
import Modal from "@/components/admin/shared/Modal";
import ConfirmDialog from "@/components/admin/shared/ConfirmDialog";
import { Field } from "@/components/admin/shared/FormControls";
import { money } from "@/components/admin/shared/money";
import { Calendar, ShieldCheck, Wallet } from "@/components/admin/shared/icons";
import { queryBookings } from "@/lib/admin/mockData";
import { servingTimeLabel } from "@/lib/data";
import type { AdminBooking, BookingStatus } from "@/lib/admin/types";
import {
  bookingKpis,
  paymentStateOf,
  vendorResponseOf,
  PAYMENT_STATE_LABEL,
  VENDOR_RESPONSE_LABEL,
  type VendorResponse,
} from "@/lib/admin/bookingStatusDisplay";

const PAGE_SIZE = 8;

const STATUS_OPTIONS = [
  { label: "All Statuses", value: "All" },
  { label: "Confirmed", value: "Confirmed" },
  { label: "Pending", value: "Pending" },
  { label: "Completed", value: "Completed" },
  { label: "Cancelled", value: "Cancelled" },
  { label: "Declined by vendor", value: "Declined" },
];

const STATUS_SET: BookingStatus[] = ["Pending", "Confirmed", "Completed", "Cancelled"];

/** Map a persisted order (from `GET /api/bookings`) to the admin row shape. */
function toAdminBooking(o: Record<string, unknown>): AdminBooking {
  return {
    id: String(o.id),
    customer: typeof o.customer === "string" ? o.customer : "Online Booking",
    ...(typeof o.phone === "string" && o.phone ? { phone: o.phone } : {}),
    ...(typeof o.email === "string" && o.email ? { email: o.email } : {}),
    occasion: typeof o.occasion === "string" ? o.occasion : "Feast",
    date: typeof o.date === "string" ? o.date : "",
    ...(typeof o.mealTime === "string" && o.mealTime ? { mealTime: o.mealTime } : {}),
    ...(typeof o.eventTime === "string" && o.eventTime ? { eventTime: o.eventTime } : {}),
    ...(typeof o.foodPreference === "string" && o.foodPreference
      ? { foodPreference: o.foodPreference }
      : {}),
    guests: Number(o.guests) || 0,
    ...(Number.isFinite(Number(o.vegGuests)) &&
    Number.isFinite(Number(o.nonVegGuests))
      ? {
          vegGuests: Number(o.vegGuests),
          nonVegGuests: Number(o.nonVegGuests),
        }
      : {}),
    vendor: typeof o.vendor === "string" ? o.vendor : "Bhojpatra",
    city: typeof o.city === "string" ? o.city : "—",
    ...(typeof o.venue === "string" && o.venue ? { venue: o.venue } : {}),
    amount: Number(o.amount) || 0,
    paid: Number(o.paid) || 0,
    status: (o.status as AdminBooking["status"]) ?? "Confirmed",
    ...(typeof o.paymentRef === "string" ? { paymentRef: o.paymentRef } : {}),
    ...(typeof o.referralCode === "string" ? { referralCode: o.referralCode } : {}),
    ...(typeof o.referrerName === "string" ? { referrerName: o.referrerName } : {}),
    ...(typeof o.referrerType === "string" ? { referrerType: o.referrerType } : {}),
    ...(o.vendorDeclined === true
      ? {
          vendorDeclined: true,
          ...(typeof o.vendorNotes === "string" && o.vendorNotes
            ? { declineReason: o.vendorNotes }
            : {}),
        }
      : {}),
    ...(o.vendorAcknowledged === true ? { vendorAcknowledged: true } : {}),
    ...(o.awaitingPayment === true ? { awaitingPayment: true } : {}),
  };
}

/** The vendor's answer to a booking (accept is flag-only, so `status` alone
 *  never shows it): solid = accepted, outline = declined, muted = waiting. */
function VendorResponseChip({ response }: { response: VendorResponse }) {
  const tone =
    response === "accepted"
      ? "bg-ink text-cream"
      : response === "declined"
        ? "border border-maroon text-maroon"
        : "bg-cream-2 text-ink";
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone}`}>
      {VENDOR_RESPONSE_LABEL[response]}
    </span>
  );
}

/** Booking status + where the money is + the vendor's answer, side by side. */
function StatusCell({ b }: { b: AdminBooking }) {
  const response = vendorResponseOf(b);
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge status={b.status} />
      <span className="whitespace-nowrap text-[11px] text-ink-soft">
        {PAYMENT_STATE_LABEL[paymentStateOf(b)]}
      </span>
      {response && <VendorResponseChip response={response} />}
    </div>
  );
}

/** The booked vendor's portal response, in words. */
function vendorResponse(b: AdminBooking): string {
  if (b.vendorDeclined) return "Declined";
  if (b.vendorAcknowledged) return "Accepted";
  return "Awaiting response";
}

/** Small brand-toned flag next to a booking (declined / checkout open). */
function Flag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-maroon px-2 py-0.5 text-[10px] font-semibold text-maroon">
      {children}
    </span>
  );
}

export default function BookingManagement({
  embedded = false,
}: {
  /** Inside the Bookings & Customers workspace, which owns the page title. */
  embedded?: boolean;
} = {}) {
  const [rows, setRows] = useState<AdminBooking[]>([]);
  // `loading` until the first fetch settles; `loadError` if it failed, so an
  // empty table is never mistaken for "no bookings".
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All");
  const [city, setCity] = useState("All");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState("");

  // Pull the real, persisted bookings from the API and surface them ahead of the
  // demo rows so genuine customer bookings show up in the console. Local status
  // edits stay intact because we only prepend orders the list doesn't already have.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/bookings", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const { orders } = (await res.json()) as { orders?: Record<string, unknown>[] };
        if (cancelled) return;
        if (Array.isArray(orders) && orders.length > 0) {
          const live = orders.map(toAdminBooking);
          setRows((prev) => {
            const liveIds = new Set(live.map((b) => b.id));
            return [...live, ...prev.filter((b) => !liveIds.has(b.id))];
          });
          // `?booking=<id>` (the dashboard's Recent Bookings rows) opens it.
          const wanted = new URLSearchParams(window.location.search).get("booking");
          if (wanted && live.some((b) => b.id === wanted)) setSelectedId(wanted);
        }
      } catch {
        // Network/server failure — keep any rows already shown, and say so.
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const retryLoad = () => {
    setLoadError(false);
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const onFilter = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setPage(1);
  };

  // Every row lands in exactly one bucket, so the tiles add up to the total.
  const stats = useMemo(() => bookingKpis(rows), [rows]);

  // Reuse the shared selector against live rows so locally-updated statuses are
  // respected (no duplicated filter logic).
  // "Declined by vendor" is a lens over the vendor's response, not a status.
  const result = useMemo(() => {
    if (status !== "Declined") {
      return queryBookings({ q, status: status as never, city: city as never, page, pageSize: PAGE_SIZE }, rows);
    }
    const declined = rows.filter((b) => b.vendorDeclined && b.status !== "Cancelled");
    return queryBookings({ q, status: "All", city: city as never, page, pageSize: PAGE_SIZE }, declined);
  }, [q, status, city, page, rows]);

  // Every booking matching the current search + filters (all pages), for CSV.
  const exportFiltered = () => {
    const source =
      status === "Declined"
        ? rows.filter((b) => b.vendorDeclined && b.status !== "Cancelled")
        : rows;
    const all = queryBookings(
      {
        q,
        status: (status === "Declined" ? "All" : status) as never,
        city: city as never,
        page: 1,
        pageSize: Math.max(1, source.length),
      },
      source,
    ).data;
    exportCsv(
      "bhojpatra-bookings.csv",
      all.map((b) => ({
        Booking: b.id,
        Customer: b.customer,
        Phone: b.phone ?? "",
        Email: b.email ?? "",
        Occasion: b.occasion,
        Date: b.date,
        Vendor: b.vendor,
        City: b.city,
        Venue: b.venue ?? "",
        Guests: b.guests,
        Amount: b.amount,
        Paid: b.paid,
        Status: b.status,
        Payment: PAYMENT_STATE_LABEL[paymentStateOf(b)],
        "Vendor response": (() => {
          const r = vendorResponseOf(b);
          return r ? VENDOR_RESPONSE_LABEL[r] : "";
        })(),
        Referral: b.referralCode ?? "",
        "Payment ref": b.paymentRef ?? "",
      })),
    );
  };

  const selected = selectedId ? rows.find((b) => b.id === selectedId) ?? null : null;
  // Confirming an order with nothing paid skips the advance that normally
  // confirms it — ask the admin to say so explicitly first.
  const [unpaidConfirm, setUnpaidConfirm] = useState<string | null>(null);
  const requestStatus = (b: AdminBooking, next: BookingStatus) => {
    if (next === "Confirmed" && b.status !== "Confirmed" && b.paid <= 0) {
      setUnpaidConfirm(b.id);
      return;
    }
    void setBookingStatus(b.id, next);
  };

  // Persisted through the admin PATCH (validated transitions). Demo rows that
  // aren't in the database only change locally.
  const setBookingStatus = async (id: string, next: BookingStatus) => {
    setStatusError("");
    const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    }).catch(() => null);
    // No answer at all: nothing changed on the server, so don't show it changed.
    if (!res) {
      setStatusError(OFFLINE_SAVE_MESSAGE);
      return;
    }
    if (!res.ok && res.status !== 404) {
      const d = (await res.json().catch(() => null)) as { error?: string } | null;
      setStatusError(d?.error ?? "Couldn't update the booking.");
      return;
    }
    setRows((prev) => prev.map((b) => (b.id === id ? { ...b, status: next } : b)));
  };

  const cityOptions = useMemo(
    () => [
      { label: "All Cities", value: "All" },
      ...Array.from(new Set(rows.map((b) => b.city).filter((c) => c && c !== "—")))
        .sort()
        .map((c) => ({ label: c, value: c })),
    ],
    [rows],
  );

  const columns: Column<AdminBooking>[] = [
    {
      key: "id",
      header: "Booking",
      cell: (b) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-ink">{b.customer}</p>
            {b.awaitingPayment && <Flag>Checkout open</Flag>}
            {b.referralCode && (
              <span className="inline-flex items-center gap-1 rounded-full bg-maroon px-2 py-0.5 text-[10px] font-semibold text-cream">
                <span aria-hidden="true">★</span>
                {b.referrerName ? `Ref: ${b.referrerName}` : "Referral"}
              </span>
            )}
          </div>
          <p className="text-xs text-ink-soft">{b.occasion} · {b.id}</p>
          {(b.phone || b.email) && (
            <p className="mt-0.5 truncate text-xs text-ink-soft">
              {[b.phone, b.email].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      ),
    },
    { key: "vendor", header: "Vendor", cell: (b) => <span className="text-ink-soft">{b.vendor}</span> },
    { key: "date", header: "Date", cell: (b) => <span className="text-ink-soft">{b.date}</span> },
    { key: "guests", header: "Guests", cell: (b) => <span className="text-ink-soft">{b.guests}</span> },
    {
      key: "amount",
      header: "Amount",
      cell: (b) => <span className="font-display font-semibold text-ink">{money(b.amount)}</span>,
      className: "text-right",
      headerClassName: "text-right",
    },
    { key: "status", header: "Status · Payment · Vendor", cell: (b) => <StatusCell b={b} /> },
  ];

  return (
    <div className="space-y-6">
      {!embedded && (
        <PageHeader
          eyebrow="Admin Panel"
          title="Bookings"
          subtitle="Every booking from real customer orders."
        />
      )}

      {loadError && <LoadErrorNotice what="bookings" onRetry={retryLoad} />}

      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <StatCard icon={Calendar} label="Total Bookings" value={String(stats.total)} sub="Pending + Confirmed + Completed + Cancelled + Checkout open" />
        <StatCard icon={Wallet} label="Gross Value" value={money(stats.grossValue)} />
        <StatCard
          icon={Calendar}
          label="Pending"
          value={String(stats.pending)}
          sub={
            stats.pendingVendorAccepted
              ? `Advance due · ${stats.pendingVendorAccepted} vendor-accepted`
              : "Advance due"
          }
        />
        <StatCard icon={ShieldCheck} label="Confirmed" value={String(stats.confirmed)} sub="Advance received" />
      </div>
      <div className="grid grid-cols-3 gap-3 sm:gap-5">
        <StatCard icon={ShieldCheck} label="Completed" value={String(stats.completed)} />
        <StatCard icon={Calendar} label="Cancelled" value={String(stats.cancelled)} />
        <StatCard icon={Wallet} label="Checkout open" value={String(stats.checkoutOpen)} sub="Started, nothing paid" />
      </div>
      {stats.vendorDeclined > 0 && (
        <p role="status" className="text-sm font-semibold text-maroon">
          {stats.vendorDeclined} open booking{stats.vendorDeclined === 1 ? "" : "s"} declined by the vendor — reassign or cancel.
        </p>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBar value={q} onChange={onFilter(setQ)} placeholder="Search by customer, vendor or ID…" className="lg:max-w-sm lg:flex-1" />
        <div className="flex flex-nowrap gap-2.5 overflow-x-auto no-scrollbar [&>*]:shrink-0">
          <SelectFilter label="Status" value={status} options={STATUS_OPTIONS} onChange={onFilter(setStatus)} />
          <SelectFilter label="City" value={city} options={cityOptions} onChange={onFilter(setCity)} />
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={exportFiltered}
          disabled={result.total === 0}
          className="lg:ml-auto"
        >
          Export CSV
        </Button>
      </div>

      {loading && rows.length === 0 ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <DataTable
          columns={columns}
          rows={result.data}
          getRowKey={(b) => b.id}
          onRowClick={(b) => setSelectedId(b.id)}
          empty={
            rows.length === 0 && !loadError ? (
              <EmptyState title="No bookings yet" message="Bookings appear here as customers book." />
            ) : (
              <EmptyState title="No bookings found" message="Try a different search term or filters." />
            )
          }
        />
      )}

      <Pagination page={page} pageSize={PAGE_SIZE} total={result.total} onPageChange={setPage} />

      <Modal
        open={!!selected}
        onClose={() => setSelectedId(null)}
        title={selected ? `Booking ${selected.id}` : "Booking"}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-nowrap items-center gap-2.5 overflow-x-auto no-scrollbar [&>*]:shrink-0 [&>*]:whitespace-nowrap">
              <StatusBadge status={selected.status} />
              <Flag>{PAYMENT_STATE_LABEL[paymentStateOf(selected)]}</Flag>
              {vendorResponseOf(selected) && <VendorResponseChip response={vendorResponseOf(selected)!} />}
              <span className="text-xs text-ink-soft">{selected.id}</span>
            </div>

            {selected.vendorDeclined && selected.status !== "Cancelled" && (
              <div className="rounded-card border border-maroon bg-cream-2 p-4 text-sm text-ink">
                <p className="font-semibold text-maroon">The vendor declined this booking.</p>
                {selected.declineReason && <p className="mt-1">Reason: {selected.declineReason}</p>}
                <p className="mt-1 text-ink-soft">
                  Reassign the order, or set its status to Cancelled below and refund anything paid from{" "}
                  <a href="/admin/finance?tab=refunds" className="font-semibold text-maroon underline underline-offset-2">Refunds</a>.
                </p>
              </div>
            )}

            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <Field label="Customer"><p className="text-sm text-ink">{selected.customer}</p></Field>
              {selected.phone && (
                <Field label="Phone"><p className="text-sm text-ink">{selected.phone}</p></Field>
              )}
              {selected.email && (
                <Field label="Email"><p className="text-sm break-all text-ink">{selected.email}</p></Field>
              )}
              <Field label="Vendor"><p className="text-sm text-ink">{selected.vendor}</p></Field>
              <Field label="Vendor response">
                <p className={"text-sm font-semibold " + (selected.vendorDeclined ? "text-maroon" : "text-ink")}>
                  {vendorResponse(selected)}
                </p>
              </Field>
              <Field label="Occasion"><p className="text-sm text-ink">{selected.occasion}</p></Field>
              <Field label="Date"><p className="text-sm text-ink">{selected.date}</p></Field>
              {servingTimeLabel(selected.mealTime, selected.eventTime) && (
                <Field label="Serving"><p className="text-sm text-ink">{servingTimeLabel(selected.mealTime, selected.eventTime)}</p></Field>
              )}
              {selected.foodPreference && (
                <Field label="Food"><p className="text-sm text-ink">{selected.foodPreference}</p></Field>
              )}
              <Field label="Guests">
                <p className="text-sm text-ink">
                  {selected.guests}
                  {selected.vegGuests !== undefined &&
                    selected.nonVegGuests !== undefined &&
                    ` (${selected.vegGuests} Veg · ${selected.nonVegGuests} Non-veg)`}
                </p>
              </Field>
              <Field label="City"><p className="text-sm text-ink">{selected.city}</p></Field>
              {selected.venue && (
                <Field label="Venue"><p className="text-sm text-ink">{selected.venue}</p></Field>
              )}
              <Field label="Amount"><p className="font-display text-sm font-semibold text-ink">{money(selected.amount)}</p></Field>
              <Field label="Balance Due"><p className="font-display text-sm font-semibold text-maroon">{money(selected.amount - selected.paid)}</p></Field>
              {selected.paymentRef && (
                <Field label="Transaction Ref">
                  <p className="text-sm tracking-wide text-ink">{selected.paymentRef}</p>
                </Field>
              )}
              {selected.referralCode && (
                <Field label="Referred By">
                  <p className="text-sm text-ink">
                    {selected.referrerName || "—"}{" "}
                    <span className="text-ink-soft">({selected.referralCode})</span>
                  </p>
                </Field>
              )}
            </dl>

            <div className="rounded-card bg-cream-2 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-soft">Paid</span>
                <span className="font-medium text-ink">{money(selected.paid)} / {money(selected.amount)}</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-cream-3">
                <div className="h-full rounded-full bg-maroon" style={{ width: `${Math.round((selected.paid / selected.amount) * 100)}%` }} />
              </div>
            </div>

            <div className="max-w-xs">
              <Field label="Update Status">
                <SelectFilter
                  label="Update Status"
                  value={selected.status}
                  options={STATUS_SET.map((s) => ({ label: s, value: s }))}
                  onChange={(v) => requestStatus(selected, v as BookingStatus)}
                />
              </Field>
              {statusError && <p className="mt-2 text-xs font-medium text-maroon">{statusError}</p>}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={unpaidConfirm !== null}
        title="Confirm with nothing paid?"
        message="No advance has been received for this booking (₹0 paid). Confirming locks the date for the customer without payment. Only do this if the team has agreed to it."
        confirmLabel="Confirm anyway"
        tone="danger"
        onConfirm={() => {
          const id = unpaidConfirm;
          setUnpaidConfirm(null);
          if (id) void setBookingStatus(id, "Confirmed");
        }}
        onCancel={() => setUnpaidConfirm(null)}
      />
    </div>
  );
}
