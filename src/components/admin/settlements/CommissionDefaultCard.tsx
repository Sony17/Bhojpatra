"use client";

/**
 * Platform-default Bhojpatra commission — the % kept on every booking of every
 * vendor who hasn't been given their own rate (set at approval or on the
 * admin vendor page). Lives beside the vendor advance rule in Finance →
 * Advances. Saves to /api/admin/vendor-commission-settings.
 */

import { useEffect, useState } from "react";
import { Button, Card, Field, Input } from "@/components/ui";
import {
  DEFAULT_COMMISSION_PERCENT,
  MAX_COMMISSION_PERCENT,
  commissionPercentError,
  formatCommissionPercent,
  parseCommissionPercent,
} from "@/lib/vendorCommission";

export default function CommissionDefaultCard({ onSaved }: { onSaved?: () => void }) {
  /** The saved default; null until loaded (never assume 5% on a failed load). */
  const [saved, setSaved] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/vendor-commission-settings", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { defaultPercent?: number };
        if (cancelled) return;
        const pct = parseCommissionPercent(data.defaultPercent) ?? DEFAULT_COMMISSION_PERCENT;
        setSaved(pct);
        setDraft(String(pct));
        setLoadFailed(false);
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const save = async () => {
    const err = commissionPercentError(draft);
    if (err) {
      setMsg({ text: err, ok: false });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/vendor-commission-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ defaultPercent: draft.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        defaultPercent?: number;
        error?: string;
      };
      if (!res.ok || data.defaultPercent == null) {
        setMsg({ text: data.error ?? "Couldn't save the commission. Please try again.", ok: false });
        return;
      }
      setSaved(data.defaultPercent);
      setDraft(String(data.defaultPercent));
      setMsg({
        text: `Saved — new bookings settle at ${formatCommissionPercent(data.defaultPercent)} unless the vendor has their own rate.`,
        ok: true,
      });
      onSaved?.();
    } catch {
      setMsg({ text: "Couldn't save the commission. Check your connection and try again.", ok: false });
    } finally {
      setSaving(false);
    }
  };

  const dirty = saved != null && draft.trim() !== String(saved);

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-xl text-ink">Platform commission</h2>
          <p className="text-sm text-ink-soft">
            What Bhojpatra keeps from every booking (Feast, Single Stall, Baina, live counters,
            Essentials) before paying the vendor. Applies to every vendor without their own rate.
            Currently:{" "}
            <span className="font-semibold text-ink">
              {saved == null ? (loadFailed ? "couldn't load" : "loading…") : formatCommissionPercent(saved)}
            </span>
            . Already-settled payouts keep the rate they were settled at.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="sm:w-44">
            <Field label="Default commission %" htmlFor="default-commission">
              <Input
                id="default-commission"
                type="number"
                inputMode="decimal"
                min={0}
                max={MAX_COMMISSION_PERCENT}
                step={0.01}
                value={draft}
                disabled={saved == null}
                placeholder="e.g. 5"
                onChange={(e) => {
                  setDraft(e.target.value);
                  setMsg(null);
                }}
              />
            </Field>
          </div>
          {loadFailed ? (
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
          ) : (
            <Button type="button" variant="primary" size="sm" onClick={save} disabled={saving || !dirty}>
              {saving ? "Saving…" : "Save commission"}
            </Button>
          )}
        </div>
      </div>
      {(msg || loadFailed) && (
        <p role="status" className={"mt-3 text-sm font-medium " + (msg?.ok ? "text-ink" : "text-maroon")}>
          {msg?.text ?? "Couldn't load the current commission — nothing can be saved until it loads."}
        </p>
      )}
    </Card>
  );
}
