"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, Field, Input, Textarea } from "@/components/ui";
import PageHeader from "@/components/admin/shared/PageHeader";
import StatCard from "@/components/admin/shared/StatCard";
import SearchBar from "@/components/admin/shared/SearchBar";
import SelectFilter from "@/components/admin/shared/SelectFilter";
import DataTable, { type Column } from "@/components/admin/shared/DataTable";
import StatusBadge from "@/components/admin/shared/StatusBadge";
import TierBadges from "@/components/admin/shared/TierBadges";
import Pagination from "@/components/admin/shared/Pagination";
import EmptyState from "@/components/admin/shared/EmptyState";
import Modal from "@/components/admin/shared/Modal";
import { Calendar, ShieldCheck, Close } from "@/components/admin/shared/icons";
import { queryApprovals } from "@/lib/admin/mockData";
import { refreshAdminSession } from "@/lib/adminAuth";
import { TIER_ORDER, sortTiers } from "@/lib/admin/types";
import { offersFeast } from "@/lib/tiers";
import type {
  VendorApplication,
  VendorTier,
  VerificationStatus,
} from "@/lib/admin/types";
import { needsReReview, RE_REVIEW } from "@/lib/admin/types";
import { applicationDisplayId, vendorDisplayId } from "@/lib/vendorDisplayId";
import {
  MAX_COMMISSION_PERCENT,
  commissionPercentError,
  formatCommissionPercent,
  parseCommissionPercent,
} from "@/lib/vendorCommission";

const PAGE_SIZE = 6;

const STATUS_OPTIONS = [
  { label: "All Statuses", value: "All" },
  { label: "Pending", value: "Pending" },
  { label: "Re-review (live vendor changed KYC)", value: RE_REVIEW },
  { label: "Verified", value: "Verified" },
  { label: "Rejected", value: "Rejected" },
];

/** The tiers currently in force for an application: the admin's explicit
 *  decision if made, otherwise the price-derived baseline shown as the default.
 *  None for a vendor who didn't choose Feast (Full Catering). */
function effectiveTiers(a: VendorApplication): VendorTier[] {
  if (!offersFeast(a.cateringCategories)) return [];
  return sortTiers(a.assignedTiers ?? a.requestedTiers);
}

/**
 * Vendor Approvals / KYC console. Holds the application list in local state for
 * mock approve/reject + per-document review, reusing the shared table/dialog kit
 * and the `queryApprovals` selector (passed the local list so filtering logic
 * isn't duplicated). API-swappable: replace the selector body + local mutations
 * with calls.
 */
export default function ApprovalsConsole() {
  const [apps, setApps] = useState<VendorApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /** Note to the vendor, required to reject / request changes. */
  const [reason, setReason] = useState("");
  /** "Approve Vendor" is two clicks: the first arms this, the second (on a
   *  separate "Yes, approve" button) approves — one mis-click can't publish. */
  const [confirmApprove, setConfirmApprove] = useState(false);
  /** Platform-default commission %, pre-filled into the review's Commission %
   *  field. Null until loaded (or if the load failed — then the admin types it). */
  const [defaultCommission, setDefaultCommission] = useState<number | null>(null);
  /** The admin's edit of the Commission % field; null = untouched (shows the
   *  vendor's saved % or the platform default). */
  const [commissionDraft, setCommissionDraft] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/vendor-commission-settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { defaultPercent?: number } | null) => {
        const pct = parseCommissionPercent(data?.defaultPercent);
        if (active && pct != null) setDefaultCommission(pct);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load submitted applications from the file-backed store on mount.
  useEffect(() => {
    let active = true;
    fetch("/api/vendors/applications", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { applications?: VendorApplication[] }) => {
        // Fast-track sign-ups without an account live in their own tab.
        if (!active) return;
        const list = (data.applications ?? []).filter((a) => !(a.source === "fast-track" && !a.hasAccount));
        setApps(list);
        // `?app=<id>` (e.g. the dashboard's Review link) opens that application.
        const wanted = new URLSearchParams(window.location.search).get("app");
        if (wanted && list.some((a) => a.id === wanted)) setSelectedId(wanted);
      })
      .catch(() => {
        if (active) setToast("Couldn't load applications. Please refresh.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const onFilter = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setPage(1);
  };

  const counts = useMemo(
    () => ({
      pending: apps.filter((a) => a.status === "Pending").length,
      reReview: apps.filter(needsReReview).length,
      // Re-review apps are also status "Verified" — count each application in
      // exactly one bucket so the four tiles add up to the total.
      verified: apps.filter((a) => a.status === "Verified" && !needsReReview(a)).length,
      rejected: apps.filter((a) => a.status === "Rejected").length,
    }),
    [apps],
  );

  const result = useMemo(
    () => queryApprovals({ q, status: status as never, page, pageSize: PAGE_SIZE }, apps),
    [q, status, page, apps],
  );

  const selected = selectedId
    ? apps.find((a) => a.id === selectedId) ?? null
    : null;

  // The Commission % field: the admin's edit, else the vendor's saved rate,
  // else the platform default.
  const commissionValue =
    commissionDraft ??
    (selected?.commissionPercent != null
      ? String(selected.commissionPercent)
      : defaultCommission != null
        ? String(defaultCommission)
        : "");
  const commissionError = commissionPercentError(commissionValue);
  const commissionDirty =
    !!selected &&
    !commissionError &&
    parseCommissionPercent(commissionValue) !== (selected.commissionPercent ?? null);

  // Persist a review decision, applying it optimistically and rolling back if
  // the request fails so the UI never drifts from the store.
  const persist = async (
    id: string,
    body: object,
    snapshot: VendorApplication[],
    /** Shown only once the store has accepted the change. */
    successMessage?: string,
  ) => {
    try {
      const res = await fetch(`/api/vendors/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        // Adopt the stored record (history, reviewer, doc states) — keeping
        // the offer summary, which only the list endpoint computes.
        const data = (await res.json().catch(() => null)) as
          | { application?: VendorApplication }
          | null;
        const saved = data?.application;
        if (saved) {
          setApps((prev) =>
            prev.map((a) =>
              a.id === id ? { ...saved, offerSummary: a.offerSummary, kycMissing: a.kycMissing } : a,
            ),
          );
        }
        if (successMessage) setToast(successMessage);
        return;
      }
      // The store rejected the change — undo the optimistic update.
      setApps(snapshot);
      // A 401/403 means the admin session isn't valid for the API even though
      // the shell is still showing (it only re-checks the session on a full
      // reload). Re-validate so the shell bounces to the login screen, and say
      // so plainly instead of the misleading "try again".
      if (res.status === 401 || res.status === 403) {
        setToast("Your admin session has expired — please sign in again.");
        void refreshAdminSession();
        return;
      }
      const message = await res
        .json()
        .then((d: { error?: string }) => d?.error)
        .catch(() => null);
      setToast(message || "Couldn't save. Please try again.");
    } catch {
      setApps(snapshot);
      setToast("Couldn't save. Please check your connection and try again.");
    }
  };

  const setAppStatus = (
    id: string,
    next: VerificationStatus,
    opts: { changesRequested?: boolean } = {},
  ) => {
    const snapshot = apps;
    const current = apps.find((a) => a.id === id);
    const note = reason.trim();
    if (next === "Rejected" && note.length < 3) {
      setToast("Add a short note for the vendor first.");
      return;
    }
    if (next === "Verified" && current?.documents.some((d) => d.status === "Rejected")) {
      setToast("A document is marked Rejected — verify it or request changes before approving.");
      return;
    }
    // Lock in the tier selection at the moment of approval so the vendor's
    // catalog badges match what the admin sees here (even if untouched → the
    // price-derived default).
    const locked = next === "Verified" && current ? effectiveTiers(current) : [];
    const tiers = locked.length ? locked : undefined;
    // Approval always records the commission % the admin confirmed.
    const commissionPercent =
      next === "Verified" ? parseCommissionPercent(commissionValue) : null;
    if (next === "Verified" && commissionPercent == null) {
      setToast(commissionError ?? "Enter the commission % before approving.");
      return;
    }
    setApps((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: next,
              changesRequested: next === "Rejected" ? opts.changesRequested : undefined,
              reviewReason: next === "Rejected" ? note : a.reviewReason,
              assignedTiers: tiers ?? a.assignedTiers,
              commissionPercent: commissionPercent ?? a.commissionPercent,
              documents:
                next === "Verified"
                  ? a.documents.map((d) =>
                      d.status === "Pending" ? { ...d, status: "Verified" as const } : d,
                    )
                  : a.documents,
            }
          : a,
      ),
    );
    // Confirm the decision only after the server has saved it — an approval
    // that is still in flight must not read as done.
    const decided =
      next === "Verified"
        ? "Application approved"
        : opts.changesRequested
          ? "Changes requested from vendor"
          : "Application rejected";
    setToast("Saving…");
    setReason("");
    setCommissionDraft(null);
    void persist(
      id,
      {
        status: next,
        ...(tiers ? { tiers } : {}),
        ...(commissionPercent != null ? { commissionPercent } : {}),
        ...(next === "Rejected"
          ? { reason: note, changesRequested: Boolean(opts.changesRequested) }
          : {}),
      },
      snapshot,
      decided,
    );
  };

  // Set the vendor's assigned tiers (multi-select). A vendor must sit in at
  // least one tier, so an empty selection is ignored. Persists immediately,
  // mirroring the per-document review pattern.
  const setTiers = (id: string, next: VendorTier[]) => {
    const tiers = sortTiers(next);
    if (tiers.length === 0) return;
    const snapshot = apps;
    setApps((prev) =>
      prev.map((a) => (a.id === id ? { ...a, assignedTiers: tiers } : a)),
    );
    setToast("Tiers updated");
    void persist(id, { tiers }, snapshot);
  };

  // Change an already-reviewed vendor's commission % without re-approving.
  const saveCommission = (id: string) => {
    const pct = parseCommissionPercent(commissionValue);
    if (pct == null) {
      setToast(commissionError ?? "Enter a valid commission %.");
      return;
    }
    const snapshot = apps;
    setApps((prev) => prev.map((a) => (a.id === id ? { ...a, commissionPercent: pct } : a)));
    setCommissionDraft(null);
    setToast(`Commission set to ${formatCommissionPercent(pct)}`);
    void persist(id, { commissionPercent: pct }, snapshot);
  };

  const toggleTier = (id: string, t: VendorTier) => {
    const app = apps.find((a) => a.id === id);
    if (!app || !offersFeast(app.cateringCategories)) return;
    const current = effectiveTiers(app);
    setTiers(
      id,
      current.includes(t)
        ? current.filter((x) => x !== t)
        : [...current, t],
    );
  };

  const setDocStatus = (
    id: string,
    kind: string,
    next: VerificationStatus,
  ) => {
    const snapshot = apps;
    setApps((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              documents: a.documents.map((d) =>
                d.kind === kind ? { ...d, status: next } : d,
              ),
            }
          : a,
      ),
    );
    return persist(id, { document: { kind, status: next } }, snapshot);
  };

  const columns: Column<VendorApplication>[] = [
    {
      key: "applicant",
      header: "Applicant",
      cell: (a) => (
        <div className="min-w-0">
          <p className="font-medium text-ink">{a.business}</p>
          <p className="text-xs text-ink-soft">
            {a.owner} · {a.speciality}
          </p>
        </div>
      ),
    },
    { key: "city", header: "City", cell: (a) => <span className="text-ink-soft">{a.city}</span> },
    {
      key: "tier",
      header: "Feast tiers requested",
      cell: (a) =>
        offersFeast(a.cateringCategories) ? (
          <TierBadges tiers={a.requestedTiers} />
        ) : (
          <span
            className="text-xs text-ink-soft"
            title="This vendor didn't choose Feast (Full Catering), so Feast tiers don't apply."
          >
            Feast not offered
          </span>
        ),
    },
    { key: "submitted", header: "Submitted", cell: (a) => <span className="text-ink-soft">{a.submitted}</span> },
    {
      key: "status",
      header: "Status",
      cell: (a) => (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <AppStatus app={a} />
          <KycPendingChip app={a} />
        </span>
      ),
    },
    {
      key: "action",
      header: "",
      cell: () => <span className="text-sm font-semibold text-maroon">Review</span>,
      className: "text-right",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Panel"
        title="Vendor Approvals & KYC"
        subtitle="Review applications, verify documents and approve new vendors."
      />

      {/* Summary */}
      {!loading && (
        <p className="text-sm text-ink-soft">
          <span className="font-semibold text-ink">{apps.length}</span>{" "}
          application{apps.length === 1 ? "" : "s"} in total — each counted once below.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <StatCard icon={Calendar} label="Pending Review" value={String(counts.pending)} />
        <StatCard icon={ShieldCheck} label="Re-review (KYC changed)" value={String(counts.reReview)} sub="Live, documents to re-check" />
        <StatCard icon={ShieldCheck} label="Verified" value={String(counts.verified)} sub="Live, all documents checked" />
        <StatCard icon={Close} label="Rejected" value={String(counts.rejected)} />
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBar
          value={q}
          onChange={onFilter(setQ)}
          placeholder="Search by business, owner or city…"
          className="lg:max-w-sm lg:flex-1"
        />
        <SelectFilter label="Status" value={status} options={STATUS_OPTIONS} onChange={onFilter(setStatus)} />
      </div>

      <DataTable
        columns={columns}
        rows={result.data}
        getRowKey={(a) => a.id}
        onRowClick={(a) => {
          setSelectedId(a.id);
          setConfirmApprove(false);
          setCommissionDraft(null);
        }}
        minWidthClass="min-w-[680px]"
        empty={
          loading ? (
            <EmptyState
              title="Loading applications…"
              message="Fetching the latest vendor submissions."
            />
          ) : (
            <EmptyState
              title="No applications found"
              message="New vendor registrations will appear here for review."
            />
          )
        }
      />

      <Pagination
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        onPageChange={setPage}
      />

      {toast && (
        <p
          role="status"
          className="inline-flex items-center gap-1.5 rounded-full bg-cream-2 px-3.5 py-1.5 text-sm font-medium text-ink"
        >
          <span aria-hidden="true" className="text-maroon">✓</span>
          {toast}
        </p>
      )}

      {/* KYC review modal */}
      <Modal
        open={!!selected}
        onClose={() => {
          setSelectedId(null);
          // Drop a `?app=` deep link so a refresh doesn't reopen the review.
          const url = new URL(window.location.href);
          if (url.searchParams.has("app")) {
            url.searchParams.delete("app");
            window.history.replaceState(null, "", url);
          }
          setReason("");
          setConfirmApprove(false);
          setCommissionDraft(null);
        }}
        title={selected ? selected.business : "Review application"}
        size="lg"
        footer={
          selected && (
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setAppStatus(selected.id, "Rejected")}
                disabled={selected.status === "Rejected" && !selected.changesRequested}
              >
                Reject
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setAppStatus(selected.id, "Rejected", { changesRequested: true })}
                disabled={selected.status === "Rejected" && selected.changesRequested}
              >
                Request Changes
              </Button>
              {needsReReview(selected) ? (
                /* A live vendor's changed documents: verify just those — the
                   vendor is already approved, and re-approving the whole
                   application would also publish any menu edit still waiting
                   in Menu Moderation. */
                <Button
                  type="button"
                  variant="primary"
                  onClick={async () => {
                    // One at a time: each PATCH rewrites the application, so
                    // parallel ones could overwrite each other's document.
                    for (const d of selected.documents) {
                      if (d.status === "Pending") await setDocStatus(selected.id, d.kind, "Verified");
                    }
                  }}
                >
                  Verify Changed Documents
                </Button>
              ) : confirmApprove ? (
                <span key="approve-confirm" className="inline-flex flex-wrap items-center gap-2">
                  <span role="alert" className="text-sm font-semibold text-ink">
                    Approve {selected.business} at{" "}
                    {formatCommissionPercent(parseCommissionPercent(commissionValue) ?? 0)} commission?
                    Their listing goes live.
                  </span>
                  <Button
                    key="approve-cancel"
                    type="button"
                    variant="secondary"
                    onClick={() => setConfirmApprove(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    key="approve-yes"
                    type="button"
                    variant="primary"
                    onClick={() => {
                      setConfirmApprove(false);
                      setAppStatus(selected.id, "Verified");
                    }}
                  >
                    Yes, approve
                  </Button>
                </span>
              ) : (
                <Button
                  key="approve-arm"
                  type="button"
                  variant="primary"
                  onClick={() => {
                    if (commissionError) {
                      setToast(`Commission %: ${commissionError}`);
                      return;
                    }
                    setConfirmApprove(true);
                  }}
                  disabled={selected.status === "Verified" || Boolean(selected.kycMissing?.length)}
                  title={
                    selected.kycMissing?.length
                      ? `Waiting for the vendor's KYC: ${selected.kycMissing.join(", ")}`
                      : undefined
                  }
                >
                  Approve Vendor
                </Button>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-nowrap items-center gap-2.5 overflow-x-auto no-scrollbar [&>*]:shrink-0 [&>*]:whitespace-nowrap">
              <TierBadges tiers={effectiveTiers(selected)} />
              <AppStatus app={selected} />
              <KycPendingChip app={selected} />
              {selected.offerSummary?.vendorId && (
                <span className="text-xs text-ink-soft">
                  Vendor ID{" "}
                  <span className="font-semibold text-ink">
                    {vendorDisplayId(selected.offerSummary.vendorId)}
                  </span>
                </span>
              )}
              <span className="text-xs text-ink-soft">
                Application ID {applicationDisplayId(selected.id)}
              </span>
            </div>

            {needsReReview(selected) && (
              <p role="note" className="rounded-control border border-maroon/30 bg-maroon/5 px-3 py-2 text-sm text-ink">
                <span className="font-semibold text-maroon">Re-review needed.</span> This vendor is
                live and changed{" "}
                <span className="font-semibold">
                  {selected.documents.filter((d) => d.status === "Pending").map((d) => d.kind).join(", ")}
                </span>
                . Until you verify, the changed numbers are hidden from customers
                {selected.documents.some((d) => d.kind === "GST" && d.status === "Pending")
                  ? " and their food is billed with No GST"
                  : ""}
                . Their listing stays live.
              </p>
            )}

            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <Detail label="Owner" value={selected.owner} />
              <Detail label="Speciality" value={selected.speciality} />
              <Detail label="Email" value={selected.email} />
              <Detail label="Phone" value={selected.phone} />
              <Detail label="City" value={selected.city} />
              <Detail label="Submitted" value={selected.submitted} />
            </dl>

            {/* Tier assignment — multi-select; defaults to the price-derived
                tiers the vendor requested until the admin decides otherwise. */}
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Assigned Tiers
              </p>
              {offersFeast(selected.cateringCategories) ? (
                <p className="mb-3 text-sm text-ink-soft">
                  Choose every marketplace tier this vendor serves — a caterer can
                  sit in more than one band. Requested: {selected.requestedTiers.join(", ")}.
                </p>
              ) : (
                <p className="mb-3 text-sm text-ink-soft">
                  This vendor didn&apos;t choose Feast (Full Catering), so Feast
                  tiers don&apos;t apply. Only the vendor can turn Feast on.
                </p>
              )}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {TIER_ORDER.map((t) => {
                  const feast = offersFeast(selected.cateringCategories);
                  const active = effectiveTiers(selected).includes(t);
                  const last = active && effectiveTiers(selected).length === 1;
                  return (
                    <label
                      key={t}
                      className={
                        "flex items-center gap-2.5 rounded-control border border-cream-3 px-3 py-2 text-sm font-medium text-ink transition-colors " +
                        (feast ? "cursor-pointer hover:bg-cream-2" : "cursor-not-allowed opacity-50")
                      }
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-maroon"
                        checked={active}
                        disabled={last || !feast}
                        onChange={() => toggleTier(selected.id, t)}
                      />
                      {t}
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Bhojpatra commission — required to approve; pre-filled with the
                vendor's saved % or the platform default. Admin-only. */}
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Bhojpatra Commission
              </p>
              <p className="mb-3 text-sm text-ink-soft">
                Kept from every booking this vendor gets (all services) before their payout.{" "}
                {selected.commissionPercent != null
                  ? `Saved: ${formatCommissionPercent(selected.commissionPercent)}.`
                  : defaultCommission != null
                    ? `Platform default: ${formatCommissionPercent(defaultCommission)}.`
                    : "Couldn't load the platform default — enter the % yourself."}
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-40">
                  <Field
                    label="Commission %"
                    htmlFor="review-commission"
                    required
                    error={commissionDraft !== null && commissionError ? commissionError : undefined}
                  >
                    <Input
                      id="review-commission"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={MAX_COMMISSION_PERCENT}
                      step={0.01}
                      required
                      value={commissionValue}
                      error={commissionDraft !== null && !!commissionError}
                      placeholder="e.g. 5"
                      onChange={(e) => {
                        setCommissionDraft(e.target.value);
                        setConfirmApprove(false);
                      }}
                    />
                  </Field>
                </div>
                {selected.status !== "Pending" && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!commissionDirty}
                    onClick={() => saveCommission(selected.id)}
                  >
                    Save commission
                  </Button>
                )}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                KYC Documents
              </p>
              <ul className="space-y-3">
                {selected.documents.map((d) => (
                  <li
                    key={d.kind}
                    className="flex flex-col gap-3 rounded-card border border-cream-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar [&>*]:shrink-0 [&>*]:whitespace-nowrap">
                        <p className="font-medium text-ink">{d.kind}</p>
                        <StatusBadge status={d.status} />
                      </div>
                      <p className="mt-0.5 text-sm tabular-nums tracking-wide text-ink-soft">{d.number}</p>
                      {d.kind === "Bank Account" && selected.payoutAccount && (
                        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
                          <dt className="text-ink-soft">Holder</dt>
                          <dd className="text-ink">{selected.payoutAccount.holderName || "—"}</dd>
                          <dt className="text-ink-soft">Type</dt>
                          <dd className="text-ink">{selected.payoutAccount.accountType || "—"}</dd>
                          {selected.payoutAccount.bankName && (
                            <>
                              <dt className="text-ink-soft">Bank</dt>
                              <dd className="text-ink">
                                {selected.payoutAccount.bankName}
                                {selected.payoutAccount.branch ? ` · ${selected.payoutAccount.branch}` : ""}
                              </dd>
                            </>
                          )}
                        </dl>
                      )}
                      {d.fileUrl ? (
                        <a
                          href={d.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-block text-sm font-semibold text-maroon hover:underline"
                        >
                          View uploaded file ↗
                        </a>
                      ) : (
                        <p className="mt-1 text-xs text-ink-soft">No file uploaded</p>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-2.5">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => setDocStatus(selected.id, d.kind, "Verified")}
                        disabled={d.status === "Verified"}
                      >
                        Verify
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setDocStatus(selected.id, d.kind, "Rejected")}
                        disabled={d.status === "Rejected"}
                      >
                        Reject
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <OfferSummary app={selected} />

            {/* Decision note — required to reject or request changes; shown
                to the vendor on their dashboard and in the decision email. */}
            <div>
              <label
                htmlFor="review-reason"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-soft"
              >
                Note to vendor
              </label>
              {selected.reviewReason && (
                <p className="mb-2 text-sm text-ink-soft">
                  Last note: <span className="text-ink">{selected.reviewReason}</span>
                </p>
              )}
              <Textarea
                id="review-reason"
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. FSSAI licence number doesn't match the uploaded certificate."
              />
            </div>

            {selected.history && selected.history.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  History
                </p>
                <ol className="space-y-1.5 text-sm text-ink">
                  {[...selected.history].reverse().map((h, i) => (
                    <li key={`${h.at}-${i}`} className="flex flex-wrap gap-x-2">
                      <span className="tabular-nums text-ink-soft">{h.at.slice(0, 16).replace("T", " ")}</span>
                      <span className="font-medium">{HISTORY_LABEL[h.action] ?? h.action}</span>
                      <span className="text-ink-soft">by {h.by}</span>
                      {h.note && <span className="w-full text-ink-soft">“{h.note}”</span>}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm text-ink">{value}</dd>
    </div>
  );
}

const HISTORY_LABEL: Record<string, string> = {
  submitted: "Submitted",
  resubmitted: "Resubmitted",
  verified: "Approved",
  rejected: "Rejected",
  "changes-requested": "Changes requested",
  reopened: "Reopened",
  document: "Document reviewed",
  "gst-rate": "GST rate changed",
  commission: "Commission changed",
};

const rateName = (r: number) => (r === 0 ? "No GST" : `${r}%`);

/** "5%" — or "Picked 5% · billing No GST until the GSTIN is verified". */
function gstSummary(picked: number | undefined, billed: number): string {
  const chosen = picked ?? 18;
  if (chosen === billed) return `${rateName(billed)}${picked === undefined ? " (not picked yet — platform default)" : ""}`;
  return `Picked ${rateName(chosen)} · billing ${rateName(billed)} until the GSTIN is verified`;
}

/** Sign-up no longer asks for KYC: this flags an application whose vendor
 *  still has to add it ("Finish setup") — approval waits for it. */
function KycPendingChip({ app }: { app: VendorApplication }) {
  if (!app.kycMissing?.length || app.status === "Verified") return null;
  return (
    <span
      className="rounded-full border border-maroon px-2.5 py-0.5 text-xs font-semibold text-maroon"
      title={`Missing: ${app.kycMissing.join(", ")}`}
    >
      KYC pending: {app.kycMissing.join(", ")}
    </span>
  );
}

/** Status pill that tells a changes request apart from a final rejection. */
function AppStatus({ app }: { app: VendorApplication }) {
  return (
    <StatusBadge
      status={
        app.status === "Rejected" && app.changesRequested
          ? "Changes requested"
          : needsReReview(app)
            ? RE_REVIEW
            : app.status
      }
    />
  );
}

/** What the vendor is offering, from their saved listing, plus a link to the
 *  full menu in the moderation console. */
function OfferSummary({ app }: { app: VendorApplication }) {
  const s = app.offerSummary;
  if (!s) {
    return (
      <p className="text-sm text-ink-soft">
        This vendor hasn&apos;t saved a listing yet — there is no menu to review.
      </p>
    );
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Offerings</p>
        <a
          href={`/admin/approvals?tab=menus&vendor=${encodeURIComponent(s.vendorId)}`}
          className="text-sm font-semibold text-maroon hover:underline"
        >
          Open full menu in Menu Moderation →
        </a>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        <Detail label="Services" value={s.services.join(", ") || "—"} />
        <Detail label="Dietary" value={s.dietaryOffering ?? "—"} />
        <Detail
          label="Feast rates"
          value={
            s.priceFrom
              ? `Silver ₹${s.priceFrom} / plate${s.goldRate ? ` · Gold ₹${s.goldRate} / plate` : ""}`
              : "—"
          }
        />
        <Detail
          label="Google rating"
          value={
            s.googleRating ? (
              <>
                {s.googleRating}★{s.googleReviews ? ` (${s.googleReviews} reviews)` : ""}{" "}
                {s.googlePlaceUrl ? (
                  <a
                    href={s.googlePlaceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-maroon hover:underline"
                  >
                    Check on Google Maps →
                  </a>
                ) : (
                  <span className="font-semibold text-maroon">No Maps link — unverifiable</span>
                )}
              </>
            ) : (
              "—"
            )
          }
        />
        <Detail label="Logo" value={s.logo ? <a href={s.logo} target="_blank" rel="noopener noreferrer" className="font-semibold text-maroon hover:underline">View logo →</a> : "—"} />
        <Detail
          label="Event Essentials"
          value={s.essentials ? `${s.essentials.pricing} · ${s.essentials.includes.join(", ") || "nothing listed"}` : "—"}
        />
        <Detail
          label="Stall booking notice"
          value={s.stallNoticeDays == null ? "Platform default" : s.stallNoticeDays === 0 ? "Same day" : `${s.stallNoticeDays} day(s)`}
        />
        <Detail label="Serves" value={s.serviceCities.join(", ") || "—"} />
        <Detail
          label="Feast menu"
          value={
            s.courses.length
              ? s.courses
                  .map((c) => `${c.name} (${c.dishes} ${c.dishes === 1 ? "dish" : "dishes"}, +₹${c.perPlate})`)
                  .join(" · ")
              : "—"
          }
        />
        <Detail
          label="Single Stall menus"
          value={
            s.stalls.length
              ? s.stalls
                  .map((t) =>
                    [
                      t.name,
                      t.perPlate ? `₹${t.perPlate}/plate` : null,
                      t.minPax ? `min ${t.minPax}` : null,
                      t.dishNames?.length
                        ? `— ${t.dishNames.join(", ")}`
                        : t.dishes === 0
                          ? "— no dishes yet"
                          : null,
                    ]
                      .filter(Boolean)
                      .join(" "),
                  )
                  .join(" · ")
              : "—"
          }
        />
        <Detail
          label="Live counters"
          value={s.counters ? `${s.counters} counter${s.counters === 1 ? "" : "s"}` : "—"}
        />
        <Detail label="Feast extras" value={s.feastExtras?.length ? s.feastExtras.join(", ") : "—"} />
        <Detail
          label="Baina boxes"
          value={s.bainaBoxes.length ? s.bainaBoxes.map((b) => `${b.name} ₹${b.price}`).join(" · ") : "—"}
        />
        <Detail label="Listing status" value={s.moderation} />
        <Detail label="GST on food" value={gstSummary(s.gstRatePicked, s.gstRateBilled)} />
      </dl>
    </div>
  );
}
