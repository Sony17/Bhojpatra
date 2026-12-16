"use client";

/**
 * Feedback — platform-experience ratings and "how did you hear about us"
 * answers from the website (/feedback) and the mobile apps. Read-only: GET
 * /api/feedback. The "heard from" breakdown shows which channels bring people.
 */

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/admin/shared/PageHeader";
import StatCard from "@/components/admin/shared/StatCard";
import SearchBar from "@/components/admin/shared/SearchBar";
import SelectFilter from "@/components/admin/shared/SelectFilter";
import DataTable, { type Column } from "@/components/admin/shared/DataTable";
import Pagination from "@/components/admin/shared/Pagination";
import EmptyState from "@/components/admin/shared/EmptyState";
import LoadingSkeleton from "@/components/admin/shared/LoadingSkeleton";
import Modal from "@/components/admin/shared/Modal";
import { Field } from "@/components/admin/shared/FormControls";
import { exportCsv } from "@/components/admin/shared/exportCsv";
import { Mail, Star, TrendingUp, Users } from "@/components/admin/shared/icons";
import { Button } from "@/components/ui";
import {
  HEARD_FROM,
  RATING_LABELS,
  type FeedbackRecord,
} from "@/lib/feedbackOptions";

const PAGE_SIZE = 10;

const RATING_OPTIONS = [
  { label: "All Ratings", value: "All" },
  ...[5, 4, 3, 2, 1].map((n) => ({ label: `${n} – ${RATING_LABELS[n].en}`, value: String(n) })),
];
const HEARD_OPTIONS = [
  { label: "All Channels", value: "All" },
  ...HEARD_FROM.map((h) => ({ label: h.en, value: h.value })),
];
const SOURCE_OPTIONS = [
  { label: "Web + App", value: "All" },
  { label: "Website", value: "web" },
  { label: "Android app", value: "android" },
  { label: "iPhone app", value: "ios" },
];
const SOURCE_LABEL: Record<string, string> = {
  web: "Website",
  android: "Android app",
  ios: "iPhone app",
};

function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const heardText = (f: FeedbackRecord) =>
  f.heardFrom === "Other" && f.heardFromOther ? `Other: ${f.heardFromOther}` : f.heardFrom;

function Stars({ n }: { n: number }) {
  return (
    <span className="whitespace-nowrap text-maroon" aria-label={`${n} out of 5`}>
      {"★".repeat(n)}
      <span className="text-ink/20">{"★".repeat(5 - n)}</span>
    </span>
  );
}

export default function FeedbackList() {
  const [rows, setRows] = useState<FeedbackRecord[] | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState("");
  const [rating, setRating] = useState("All");
  const [heard, setHeard] = useState("All");
  const [source, setSource] = useState("All");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/feedback", { cache: "no-store" });
        if (!res.ok) throw new Error("Request failed");
        const data = (await res.json()) as { feedback?: FeedbackRecord[] };
        if (active) setRows(data.feedback ?? []);
      } catch {
        if (active) {
          setError(true);
          setRows([]);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const onFilter = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setPage(1);
  };

  const all = useMemo(() => rows ?? [], [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((f) => {
      const matchesQ =
        !needle ||
        (f.message ?? "").toLowerCase().includes(needle) ||
        (f.name ?? "").toLowerCase().includes(needle) ||
        (f.email ?? "").toLowerCase().includes(needle) ||
        (f.heardFromOther ?? "").toLowerCase().includes(needle);
      return (
        matchesQ &&
        (rating === "All" || String(f.rating) === rating) &&
        (heard === "All" || f.heardFrom === heard) &&
        (source === "All" || f.source === source)
      );
    });
  }, [all, q, rating, heard, source]);

  // Stats follow the source filter so web and app can be compared.
  const stats = useMemo(() => {
    const base = source === "All" ? all : all.filter((f) => f.source === source);
    const avg = base.length ? base.reduce((s, f) => s + f.rating, 0) / base.length : 0;
    const happy = base.filter((f) => f.rating >= 4).length;
    const counts = new Map<string, number>();
    for (const f of base) counts.set(f.heardFrom, (counts.get(f.heardFrom) ?? 0) + 1);
    const channels = HEARD_FROM.map((h) => ({ label: h.en, count: counts.get(h.value) ?? 0 }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count);
    return {
      total: base.length,
      avg,
      happyPct: base.length ? Math.round((happy / base.length) * 100) : 0,
      withNote: base.filter((f) => f.message).length,
      channels,
    };
  }, [all, source]);

  const total = filtered.length;
  const pageRows = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page],
  );
  const selected = selectedId ? all.find((f) => f.id === selectedId) ?? null : null;

  const handleExport = () => {
    exportCsv(
      "bhojpatra-feedback.csv",
      filtered.map((f) => ({
        ID: f.id,
        Rating: f.rating,
        "Heard from": heardText(f),
        Feedback: f.message ?? "",
        From: SOURCE_LABEL[f.source] ?? f.source,
        "App version": f.appVersion ?? "",
        Name: f.name ?? "",
        Email: f.email ?? "",
        Account: f.role ?? "Guest",
        "Received At": formatDateTime(f.createdAt),
      })),
    );
  };

  const columns: Column<FeedbackRecord>[] = [
    { key: "rating", header: "Experience", cell: (f) => <Stars n={f.rating} /> },
    {
      key: "message",
      header: "Feedback",
      cell: (f) => (
        <div className="min-w-0 max-w-[340px]">
          <p className="truncate text-ink">{f.message || <span className="text-ink-soft">No note</span>}</p>
          <p className="truncate text-xs text-ink-soft">{f.name || f.email || "Guest"}</p>
        </div>
      ),
    },
    { key: "heardFrom", header: "Heard from", cell: (f) => <span className="text-ink-soft">{heardText(f)}</span> },
    { key: "source", header: "From", cell: (f) => <span className="text-ink-soft">{SOURCE_LABEL[f.source] ?? f.source}</span> },
    { key: "createdAt", header: "Received", cell: (f) => <span className="text-ink-soft">{formatDateTime(f.createdAt)}</span> },
  ];

  if (rows === null) return <LoadingSkeleton rows={8} />;

  const maxChannel = stats.channels[0]?.count ?? 0;
  const filtering = q || rating !== "All" || heard !== "All" || source !== "All";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Panel"
        title="Feedback"
        subtitle="Platform experience ratings and how people heard about Bhojpatra, from the website and the apps."
        actions={
          <Button variant="secondary" onClick={handleExport} disabled={filtered.length === 0}>
            Export CSV
          </Button>
        }
      />

      {error && (
        <p role="alert" className="rounded-xl border border-maroon/30 bg-cream-2 px-4 py-3 text-sm text-maroon">
          Couldn&apos;t load feedback. Please refresh the page.
        </p>
      )}

      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        <StatCard icon={Users} label="Responses" value={String(stats.total)} />
        <StatCard icon={Star} label="Average rating" value={stats.total ? `${stats.avg.toFixed(1)} / 5` : "–"} />
        <StatCard icon={TrendingUp} label="Rated 4 or 5" value={stats.total ? `${stats.happyPct}%` : "–"} />
        <StatCard icon={Mail} label="With a note" value={String(stats.withNote)} />
      </div>

      {stats.channels.length > 0 && (
        <section className="rounded-card border border-maroon/10 bg-white p-5 shadow-card">
          <h2 className="font-sans text-sm font-bold text-ink">How people heard about Bhojpatra</h2>
          <ul className="mt-3 space-y-2">
            {stats.channels.map((c) => (
              <li key={c.label} className="grid grid-cols-[9.5rem_1fr_3rem] items-center gap-3 text-sm">
                <span className="truncate text-ink">{c.label}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-cream-2">
                  <span
                    className="block h-full rounded-full bg-maroon"
                    style={{ width: `${maxChannel ? (c.count / maxChannel) * 100 : 0}%` }}
                  />
                </span>
                <span className="text-right font-semibold text-ink">{c.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBar
          value={q}
          onChange={onFilter(setQ)}
          placeholder="Search feedback, name or email…"
          className="lg:max-w-sm lg:flex-1"
        />
        <div className="flex flex-nowrap gap-2.5 overflow-x-auto no-scrollbar [&>*]:shrink-0">
          <SelectFilter label="Rating" value={rating} options={RATING_OPTIONS} onChange={onFilter(setRating)} />
          <SelectFilter label="Heard from" value={heard} options={HEARD_OPTIONS} onChange={onFilter(setHeard)} />
          <SelectFilter label="Platform" value={source} options={SOURCE_OPTIONS} onChange={onFilter(setSource)} />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={pageRows}
        getRowKey={(f) => f.id}
        onRowClick={(f) => setSelectedId(f.id)}
        minWidthClass="min-w-[820px]"
        empty={
          <EmptyState
            title={filtering ? "No feedback found" : "No feedback yet"}
            message={
              filtering
                ? "Try a different search term or filters."
                : "Responses appear here when people use Feedback on the website or in the app."
            }
          />
        }
      />

      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />

      <Modal
        open={!!selected}
        onClose={() => setSelectedId(null)}
        title={selected ? `Feedback ${selected.id}` : "Feedback"}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 text-lg">
              <Stars n={selected.rating} />
              <span className="text-sm font-semibold text-ink">{RATING_LABELS[selected.rating]?.en}</span>
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <Field label="Heard from"><p className="text-sm text-ink">{heardText(selected)}</p></Field>
              <Field label="Sent from">
                <p className="text-sm text-ink">
                  {SOURCE_LABEL[selected.source] ?? selected.source}
                  {selected.appVersion ? ` (v${selected.appVersion})` : ""}
                </p>
              </Field>
              <Field label="Name"><p className="text-sm text-ink">{selected.name || "–"}</p></Field>
              <Field label="Email">
                {selected.email ? (
                  <a href={`mailto:${selected.email}`} className="text-sm break-all font-medium text-maroon hover:underline">
                    {selected.email}
                  </a>
                ) : (
                  <p className="text-sm text-ink">–</p>
                )}
              </Field>
              <Field label="Account"><p className="text-sm text-ink">
                  {selected.role
                    ? selected.role.charAt(0).toUpperCase() + selected.role.slice(1)
                    : "Guest (not signed in)"}
                </p></Field>
              <Field label="Received"><p className="text-sm text-ink">{formatDateTime(selected.createdAt)}</p></Field>
            </dl>
            <Field label="Feedback">
              <p className="whitespace-pre-wrap rounded-card bg-cream-2 p-3 text-sm text-ink">
                {selected.message || "No note left."}
              </p>
            </Field>
          </div>
        )}
      </Modal>
    </div>
  );
}
