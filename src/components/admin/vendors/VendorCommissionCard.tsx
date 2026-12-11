"use client";

/**
 * Admin vendor page → this vendor's Bhojpatra commission: their own % (set at
 * approval) or the platform default, with an edit control. Reads through
 * /api/admin/vendor-commission and saves through the same admin-only
 * PATCH /api/vendors/applications/[id] the approval modal uses.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Field, Input } from "@/components/ui";
import WidgetCard from "@/components/admin/shared/WidgetCard";
import {
  MAX_COMMISSION_PERCENT,
  commissionPercentError,
  describeVendorCommission,
  formatCommissionPercent,
  parseCommissionPercent,
} from "@/lib/vendorCommission";

interface CommissionInfo {
  applicationId: string | null;
  commissionPercent: number | null;
  defaultPercent: number;
}

export default function VendorCommissionCard({ vendorId }: { vendorId: string }) {
  const [info, setInfo] = useState<CommissionInfo | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/admin/vendor-commission?vendorId=${encodeURIComponent(vendorId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as CommissionInfo;
        if (cancelled) return;
        setInfo(data);
        setDraft(String(data.commissionPercent ?? data.defaultPercent));
        setLoadFailed(false);
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vendorId, reloadKey]);

  /** PATCH the application; `pct` null returns the vendor to the default. */
  const save = async (pct: number | null) => {
    if (!info?.applicationId) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/vendors/applications/${encodeURIComponent(info.applicationId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commissionPercent: pct }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        application?: { commissionPercent?: number };
        error?: string;
      };
      if (!res.ok || !data.application) {
        setMsg({
          text:
            res.status === 401 || res.status === 403
              ? "Your admin session has expired — please sign in again."
              : (data.error ?? "Couldn't save the commission. Please try again."),
          ok: false,
        });
        return;
      }
      const savedPct = data.application.commissionPercent ?? null;
      setInfo({ ...info, commissionPercent: savedPct });
      setDraft(String(savedPct ?? info.defaultPercent));
      setMsg({
        text: `Saved — future settlements use ${describeVendorCommission(savedPct, info.defaultPercent)}.`,
        ok: true,
      });
    } catch {
      setMsg({ text: "Couldn't save the commission. Check your connection and try again.", ok: false });
    } finally {
      setSaving(false);
    }
  };

  const error = commissionPercentError(draft);
  const current = info ? (info.commissionPercent ?? info.defaultPercent) : null;
  // Compare with the rate in force: a vendor on the platform default shows that
  // default in the box, which is not an edit (saving it would pin the vendor).
  const dirty = info != null && !error && parseCommissionPercent(draft) !== current;

  return (
    <WidgetCard title="Bhojpatra Commission">
      {loadFailed ? (
        <div className="space-y-3">
          <p className="text-sm text-maroon">Couldn&apos;t load this vendor&apos;s commission.</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setLoadFailed(false);
              setReloadKey((k) => k + 1);
            }}
          >
            Retry
          </Button>
        </div>
      ) : !info ? (
        <p className="text-sm text-ink-soft">Loading…</p>
      ) : (
        <div className="space-y-3">
          <p className="font-display text-2xl text-ink">
            {describeVendorCommission(info.commissionPercent, info.defaultPercent)}
          </p>
          <p className="text-sm text-ink-soft">
            Kept from every booking (all services) before this vendor&apos;s payout. Past
            settlements keep the rate they were settled at.
          </p>
          {info.applicationId ? (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-36">
                  <Field label="Commission %" htmlFor="vendor-commission" error={error && draft !== String(current) ? error : undefined}>
                    <Input
                      id="vendor-commission"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={MAX_COMMISSION_PERCENT}
                      step={0.01}
                      value={draft}
                      error={!!error}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        setMsg(null);
                      }}
                    />
                  </Field>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={saving || !dirty}
                  onClick={() => save(parseCommissionPercent(draft))}
                >
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
              {info.commissionPercent != null && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={() => save(null)}
                >
                  Use platform default ({formatCommissionPercent(info.defaultPercent)})
                </Button>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-soft">
              No application on file, so this vendor pays the platform default. Change it in{" "}
              <Link
                href="/admin/finance?tab=settlements&view=advances"
                className="font-semibold text-maroon hover:underline"
              >
                Settlements → Vendor Advances
              </Link>
              .
            </p>
          )}
          {msg && (
            <p role="status" className={"text-sm font-medium " + (msg.ok ? "text-ink" : "text-maroon")}>
              {msg.text}
            </p>
          )}
        </div>
      )}
    </WidgetCard>
  );
}
