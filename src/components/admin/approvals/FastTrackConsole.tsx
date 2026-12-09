"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import DataTable, { type Column } from "@/components/admin/shared/DataTable";
import Modal from "@/components/admin/shared/Modal";
import type { VendorApplication } from "@/lib/admin/types";

/** Pretty label for an attachment kind. */
const KIND_LABEL: Record<string, string> = {
  logo: "Logo",
  cover: "Cover photo",
  menu: "Menu",
  venue: "Venue",
  "gift-box": "Gift box",
  other: "Other",
};

/** The setup call as "Fri, 12 Dec · 11:30 AM". */
function callLabel(call: { date: string; slot: string }): string {
  const d = new Date(`${call.date}T00:00:00Z`);
  const day = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return `${day} · ${call.slot}`;
}

const price = (a: VendorApplication) =>
  a.fastTrack ? `₹${a.fastTrack.startingPrice.toLocaleString("en-IN")} ${a.fastTrack.priceUnit}` : "—";

/**
 * Approvals → Fast track: applications from the public no-login vendor form
 * (/vendor/fast-track). They have no account yet, so they can't be approved
 * here: the team calls them, the vendor signs up at /vendor/register with the
 * same email, and the application then moves to "Vendors & KYC".
 */
export default function FastTrackConsole() {
  const [apps, setApps] = useState<VendorApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/vendors/applications", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { applications?: VendorApplication[] }) => {
        if (!active) return;
        setApps(
          (data.applications ?? []).filter((a) => a.source === "fast-track" && !a.hasAccount),
        );
      })
      .catch(() => active && setError("Couldn't load fast-track applications. Please refresh."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const selected = useMemo(() => apps.find((a) => a.id === selectedId) ?? null, [apps, selectedId]);

  const columns: Column<VendorApplication>[] = [
    {
      key: "business",
      header: "Business",
      mobile: "title",
      cell: (a) => (
        <span>
          <span className="font-semibold text-ink">{a.business}</span>
          <span className="block text-xs text-ink-soft">{a.owner}</span>
        </span>
      ),
    },
    { key: "offers", header: "Offers", cell: (a) => <span className="text-ink-soft">{a.speciality || "—"}</span> },
    { key: "phone", header: "WhatsApp", cell: (a) => `+91 ${a.phone}` },
    { key: "locality", header: "Locality", cell: (a) => a.fastTrack?.locality ?? "—" },
    { key: "price", header: "Starting price", cell: price },
    { key: "files", header: "Files", cell: (a) => String(a.attachments?.length ?? 0) },
    { key: "call", header: "Setup call", cell: (a) => (a.setupCall ? callLabel(a.setupCall) : "Not booked") },
    { key: "submitted", header: "Submitted", cell: (a) => a.submitted },
  ];

  return (
    <div className="space-y-4" data-testid="fast-track-console">
      <p className="text-sm text-ink-soft">
        Vendors who joined through the no-login form at <strong className="text-ink">/vendor/fast-track</strong>.
        Call them on WhatsApp, then have them sign up at <strong className="text-ink">/vendor/register</strong> with
        the same email: their application then moves to <strong className="text-ink">Vendors &amp; KYC</strong> for
        approval.
      </p>
      {error && (
        <p role="alert" className="rounded-control border border-maroon px-3 py-2 text-sm text-maroon">
          {error}
        </p>
      )}
      {loading ? (
        <p className="text-sm text-ink-soft">Loading…</p>
      ) : (
        <DataTable
          columns={columns}
          rows={apps}
          getRowKey={(a) => a.id}
          onRowClick={(a) => setSelectedId(a.id)}
          minWidthClass="min-w-[900px]"
          empty={
            <div className="rounded-2xl border border-cream-3 bg-white p-8 text-center text-sm text-ink-soft">
              No fast-track applications yet.
            </div>
          }
        />
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelectedId(null)} title={selected?.business} size="lg">
        {selected && (
          <div className="space-y-5" data-testid="fast-track-detail">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-maroon px-2.5 py-0.5 text-xs font-semibold text-maroon">
                Fast track · no account yet
              </span>
              {selected.setupCall && (
                <span className="rounded-full bg-maroon px-2.5 py-0.5 text-xs font-semibold text-white">
                  Setup call: {callLabel(selected.setupCall)}
                </span>
              )}
              <span className="text-xs text-ink-soft">Application {selected.id}</span>
            </div>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <Detail label="Owner" value={selected.owner} />
              <Detail label="Offers" value={selected.speciality || "—"} />
              <Detail
                label="WhatsApp"
                value={
                  <a className="text-maroon underline" href={`https://wa.me/91${selected.phone}`} target="_blank" rel="noreferrer">
                    +91 {selected.phone}
                  </a>
                }
              />
              <Detail label="Email" value={selected.email || "—"} />
              <Detail label="City · locality" value={`${selected.city} · ${selected.fastTrack?.locality ?? "—"}`} />
              <Detail label="Starting price" value={price(selected)} />
              <Detail label="Largest event" value={selected.maxGuests ? `${selected.maxGuests} guests` : "—"} />
              <Detail label="FSSAI (given)" value={selected.fssaiNumber || "—"} />
              <Detail
                label="Link"
                value={
                  selected.fastTrack?.socialLink ? (
                    <a className="text-maroon underline" href={selected.fastTrack.socialLink} target="_blank" rel="noreferrer">
                      {selected.fastTrack.socialLink}
                    </a>
                  ) : (
                    "—"
                  )
                }
              />
              <Detail label="Heard about us" value={selected.fastTrack?.heardFrom || "—"} />
              <Detail label="Submitted" value={selected.submitted} />
              <Detail
                label="Contact consent"
                value={selected.fastTrack ? new Date(selected.fastTrack.consentAt).toLocaleString("en-IN") : "—"}
              />
            </dl>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Vendor&apos;s note</h3>
              <p className="mt-1 whitespace-pre-line text-sm text-ink">{selected.fastTrack?.notes || "—"}</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Files ({selected.attachments?.length ?? 0})
              </h3>
              {selected.attachments?.length ? (
                <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {selected.attachments.map((f) => (
                    <li key={f.id}>
                      <a
                        href={`/api/vendor/fast-track/file/${f.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 rounded-xl border border-cream-3 p-2 text-sm hover:border-maroon"
                      >
                        {f.mimeType.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element -- admin-only private file
                          <img
                            src={`/api/vendor/fast-track/file/${f.id}`}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-maroon text-xs font-semibold text-maroon">
                            PDF
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block font-semibold text-ink">{KIND_LABEL[f.kind] ?? f.kind}</span>
                          <span className="block truncate text-xs text-ink-soft">
                            {f.fileName} · {Math.max(1, Math.round(f.size / 1024))} KB
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-ink-soft">No files.</p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-ink">{value}</dd>
    </div>
  );
}
