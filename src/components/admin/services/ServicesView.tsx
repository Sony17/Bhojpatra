"use client";

import { GLYPH_NAMES, LineIcon, glyphFor } from "@/components/glyphs";
import { useEffect, useState } from "react";
import PageHeader from "@/components/admin/shared/PageHeader";
import { ChevronRight } from "@/components/admin/shared/icons";
import ImageField from "@/components/admin/shared/ImageField";
import { Field, Toggle, inputClass } from "@/components/admin/shared/FormControls";
import { Button } from "@/components/ui";
import LoadErrorNotice from "@/components/admin/shared/LoadErrorNotice";
import { servicePhoto, type ServicePackage } from "@/lib/data";

/**
 * Admin editor for the feast-wide **service packages** the customer chooses in
 * the booking wizard's mandatory "Choose Your Service Package" step. Loads the
 * admin-curated list from `/api/admin/services` (falls back to the seed), lets
 * the admin add / edit / remove packages, and POSTs the whole list back.
 *
 * The include / not-included / best-for lists are edited as one-per-line
 * textareas (split + trimmed on save) — the simplest editor for a string list.
 *
 * Each package also carries a **price by guests** table (guest range → ₹), so
 * the charge varies with head-count; the server sorts it and drops overlaps.
 */

// One editable guest band; blank "To" = open-ended.
interface TierDraft {
  min: string;
  max: string;
  price: string;
}

// Editing shape: list fields are newline-joined text, prices are input text.
interface Draft {
  id: string;
  badge: string;
  name: string;
  nameHi: string;
  subtitle: string;
  subtitleHi: string;
  icon: string;
  image: string;
  includes: string;
  notIncluded: string;
  bestFor: string;
  priceMin: string;
  priceMax: string;
  perPlate: boolean;
  openTop: boolean;
  tiers: TierDraft[];
}

const toDraft = (s: ServicePackage): Draft => ({
  id: s.id,
  badge: s.badge,
  name: s.name,
  nameHi: s.nameHi,
  subtitle: s.subtitle,
  subtitleHi: s.subtitleHi,
  icon: s.icon,
  image: s.image || servicePhoto(s) || "",
  includes: s.includes.join("\n"),
  notIncluded: s.notIncluded.join("\n"),
  bestFor: s.bestFor.join("\n"),
  priceMin: String(s.priceMin),
  priceMax: String(s.priceMax),
  perPlate: s.perPlate,
  openTop: s.openTop === true,
  tiers: (s.guestTiers ?? []).map((t) => ({
    min: String(t.minGuests),
    max: t.maxGuests === null ? "" : String(t.maxGuests),
    price: String(t.price),
  })),
});

const lines = (v: string) =>
  v
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
};

// Draft → the payload row the API normalises further.
const toPayload = (d: Draft) => ({
  id: d.id || undefined,
  badge: d.badge.trim(),
  name: d.name.trim(),
  nameHi: d.nameHi.trim(),
  subtitle: d.subtitle.trim(),
  subtitleHi: d.subtitleHi.trim(),
  icon: d.icon.trim(),
  image: d.image.trim(),
  includes: lines(d.includes),
  notIncluded: lines(d.notIncluded),
  bestFor: lines(d.bestFor),
  priceMin: num(d.priceMin),
  priceMax: num(d.priceMax),
  perPlate: d.perPlate,
  openTop: d.openTop,
  guestTiers: d.tiers
    .filter((t) => t.min.trim() !== "" && t.price.trim() !== "")
    .map((t) => ({
      minGuests: num(t.min),
      maxGuests: t.max.trim() === "" ? null : num(t.max),
      price: num(t.price),
    })),
});

const BLANK: Draft = {
  id: "",
  badge: "",
  name: "",
  nameHi: "",
  subtitle: "",
  subtitleHi: "",
  icon: "cutlery",
  image: "",
  includes: "",
  notIncluded: "",
  bestFor: "",
  priceMin: "0",
  priceMax: "0",
  perPlate: true,
  openTop: false,
  tiers: [],
};

const textareaClass = inputClass + " min-h-[7rem] resize-y";

export default function ServicesView() {
  const [rows, setRows] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  // A failed load must never look like "no packages" — saving then would
  // overwrite the real list.
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const retryLoad = () => {
    setLoadError(false);
    setLoading(true);
    setReloadKey((k) => k + 1);
  };
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  // Accordion: which package cards are expanded (by list position). All start
  // collapsed so the page reads as a short list of packages.
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  useEffect(() => {
    let active = true;
    fetch("/api/admin/services", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { services?: ServicePackage[] } | null) => {
        if (!active) return;
        if (Array.isArray(d?.services)) setRows(d.services.map(toDraft));
        else setLoadError(true);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const update = <K extends keyof Draft>(i: number, key: K, value: Draft[K]) => {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)));
    setSaved(false);
    setError("");
  };
  const addRow = () => {
    const at = rows.length;
    setRows((rs) => [...rs, { ...BLANK, badge: `Package ${rs.length + 1}` }]);
    setOpen((prev) => new Set(prev).add(at));
    setSaved(false);
  };
  const updateTier = (i: number, ti: number, key: keyof TierDraft, value: string) =>
    update(
      i,
      "tiers",
      rows[i].tiers.map((t, idx) => (idx === ti ? { ...t, [key]: value } : t)),
    );
  // A new band starts right after the last one's "To", so the table stays
  // contiguous without the admin doing the arithmetic.
  const addTier = (i: number) => {
    const last = rows[i].tiers[rows[i].tiers.length - 1];
    const nextMin = last ? (last.max.trim() ? num(last.max) + 1 : num(last.min) + 1) : 1;
    update(i, "tiers", [...rows[i].tiers, { min: String(nextMin), max: "", price: "" }]);
  };
  const removeTier = (i: number, ti: number) =>
    update(
      i,
      "tiers",
      rows[i].tiers.filter((_, idx) => idx !== ti),
    );

  const removeRow = (i: number) => {
    setRows((rs) => rs.filter((_, idx) => idx !== i));
    // Shift expanded positions after the removed row up by one.
    setOpen(
      (prev) =>
        new Set([...prev].filter((x) => x !== i).map((x) => (x > i ? x - 1 : x))),
    );
    setSaved(false);
  };
  const moveRow = (i: number, dir: -1 | 1) => {
    setRows((rs) => {
      const j = i + dir;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      const [row] = next.splice(i, 1);
      next.splice(j, 0, row);
      return next;
    });
    // Keep each card's expanded state with the card as it moves.
    const j = i + dir;
    setOpen((prev) => {
      const next = new Set(prev);
      const a = prev.has(i);
      const b = prev.has(j);
      if (a) next.add(j);
      else next.delete(j);
      if (b) next.add(i);
      else next.delete(i);
      return next;
    });
    setSaved(false);
    setError("");
  };

  const save = async () => {
    setError("");
    const cleaned = rows.filter((r) => r.name.trim());
    if (!cleaned.length) {
      setError("Add at least one service package.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ services: cleaned.map(toPayload) }),
      });
      const d = (await res.json().catch(() => ({}))) as {
        error?: string;
        services?: ServicePackage[];
      };
      if (!res.ok) throw new Error(d.error || "Could not save changes.");
      if (Array.isArray(d.services)) setRows(d.services.map(toDraft));
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Panel"
        title="Service Packages"
        subtitle="the feast-wide service tiers customers choose at checkout"
      />
      <p className="max-w-3xl text-sm text-ink-soft">
        These are the packages shown in the booking wizard&rsquo;s mandatory
        &ldquo;Choose Your Service Package&rdquo; step. Each is payable and folds
        into the order total. The amount charged comes from the package&rsquo;s{" "}
        <strong className="text-ink">Price by guests</strong>{" "}
        table for the
        order&rsquo;s head-count (&times; guests when per-guest); a head-count no
        band covers takes the nearest band below it (or the first band). Only a
        package with no bands charges its{" "}
        <strong className="text-ink">Starting price</strong>. The include /
        not-included / best-for lists are one item per line.
      </p>

      {loading ? (
        <p className="text-sm text-ink-soft">Loading&hellip;</p>
      ) : loadError ? (
        <LoadErrorNotice what="service packages" onRetry={retryLoad} />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen(new Set(rows.map((_, i) => i)))}
            >
              Expand all
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setOpen(new Set())}>
              Collapse all
            </Button>
          </div>
          {rows.map((row, i) => {
            const isOpen = open.has(i);
            const bodyId = `service-pkg-${i}`;
            return (
            <section
              key={i}
              className="rounded-2xl border border-cream-3 bg-white shadow-sm"
            >
              <button
                type="button"
                onClick={() => toggle(i)}
                aria-expanded={isOpen}
                aria-controls={bodyId}
                className="focus-ring flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left sm:px-5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-lg text-maroon" aria-hidden="true">
                  <LineIcon name={row.icon} fallback="cutlery" className="h-[1em] w-[1em]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-base font-semibold text-ink sm:text-lg">
                    {row.name.trim() || `Package ${i + 1}`}
                  </span>
                  <span className="block truncate text-xs text-ink-soft">
                    {[
                      row.badge.trim(),
                      row.tiers.length
                        ? `${row.tiers.length} guest band${row.tiers.length === 1 ? "" : "s"}`
                        : `from ₹${num(row.priceMin)}${row.perPlate ? " / guest" : ""}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className={
                    "h-5 w-5 shrink-0 text-maroon transition-transform " +
                    (isOpen ? "rotate-90" : "")
                  }
                />
              </button>
              {isOpen && (
              <div id={bodyId} className="border-t border-cream-3 px-4 pb-5 pt-4 sm:px-5">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={i === 0}
                    onClick={() => moveRow(i, -1)}
                  >
                    Move up
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={i === rows.length - 1}
                    onClick={() => moveRow(i, 1)}
                  >
                    Move down
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => removeRow(i)}>
                    Remove
                  </Button>
                </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Badge">
                  <input
                    className={inputClass}
                    value={row.badge}
                    placeholder="Package A"
                    onChange={(e) => update(i, "badge", e.target.value)}
                  />
                </Field>
                <Field label="Icon" hint="Brand line icon, shown when no photo is set.">
                  <select
                    className={inputClass}
                    value={glyphFor(row.icon, "cutlery")}
                    onChange={(e) => update(i, "icon", e.target.value)}
                  >
                    {GLYPH_NAMES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="sm:col-span-2">
                  <ImageField
                    label="Photo"
                    value={row.image}
                    hint="Card photo in the booking flow. The original four packages already have one; a new package stays blank until you add a photo."
                    onChange={(v) => update(i, "image", v)}
                  />
                </div>
                <Field label="Name (English)">
                  <input
                    className={inputClass}
                    value={row.name}
                    placeholder="Premium Service"
                    onChange={(e) => update(i, "name", e.target.value)}
                  />
                </Field>
                <Field label="Name (Hindi)">
                  <input
                    className={inputClass}
                    value={row.nameHi}
                    placeholder="प्रीमियम सर्विस"
                    onChange={(e) => update(i, "nameHi", e.target.value)}
                  />
                </Field>
                <Field label="Subtitle (English)">
                  <input
                    className={inputClass}
                    value={row.subtitle}
                    placeholder="For Weddings & Receptions"
                    onChange={(e) => update(i, "subtitle", e.target.value)}
                  />
                </Field>
                <Field label="Subtitle (Hindi)">
                  <input
                    className={inputClass}
                    value={row.subtitleHi}
                    placeholder="शादियों और रिसेप्शन के लिए"
                    onChange={(e) => update(i, "subtitleHi", e.target.value)}
                  />
                </Field>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
                <Field
                  label="Starting price (₹)"
                  hint="Fallback when no guest band below matches."
                >
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    value={row.priceMin}
                    onChange={(e) => update(i, "priceMin", e.target.value)}
                  />
                </Field>
                <Field label="Upper band (₹)" hint="Display only.">
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    value={row.priceMax}
                    onChange={(e) => update(i, "priceMax", e.target.value)}
                  />
                </Field>
                <label className="flex items-center gap-2.5 pb-2.5">
                  <Toggle
                    checked={row.perPlate}
                    onChange={(v) => update(i, "perPlate", v)}
                    label="Per guest"
                  />
                  <span className="text-sm text-ink">Per&nbsp;guest</span>
                </label>
                <label className="flex items-center gap-2.5 pb-2.5">
                  <Toggle
                    checked={row.openTop}
                    onChange={(v) => update(i, "openTop", v)}
                    label="Open-ended top"
                  />
                  <span className="text-sm text-ink">Show&nbsp;&ldquo;+&rdquo;</span>
                </label>
              </div>

              <div className="mt-5">
                <p className="text-sm font-semibold text-ink">Price by guests</p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  One row per head-count band. Price is in ₹,{" "}
                  {row.perPlate ? "per guest" : "flat for the event"}. Leave
                  &ldquo;To&rdquo; empty on the last row for &ldquo;and above&rdquo;.
                </p>
                {row.tiers.length > 0 && (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="text-xs uppercase tracking-wider text-ink-soft">
                          <th className="pb-2 pr-3 font-semibold">From (guests)</th>
                          <th className="pb-2 pr-3 font-semibold">To (guests)</th>
                          <th className="pb-2 pr-3 font-semibold">
                            Price (₹{row.perPlate ? " / guest" : ""})
                          </th>
                          <th className="pb-2" aria-label="Actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {row.tiers.map((tier, ti) => (
                          <tr key={ti}>
                            <td className="pb-2 pr-3">
                              <input
                                type="number"
                                min={0}
                                aria-label="From guests"
                                className={inputClass}
                                value={tier.min}
                                onChange={(e) => updateTier(i, ti, "min", e.target.value)}
                              />
                            </td>
                            <td className="pb-2 pr-3">
                              <input
                                type="number"
                                min={0}
                                aria-label="To guests"
                                placeholder="and above"
                                className={inputClass}
                                value={tier.max}
                                onChange={(e) => updateTier(i, ti, "max", e.target.value)}
                              />
                            </td>
                            <td className="pb-2 pr-3">
                              <input
                                type="number"
                                min={0}
                                aria-label="Price"
                                className={inputClass}
                                value={tier.price}
                                onChange={(e) => updateTier(i, ti, "price", e.target.value)}
                              />
                            </td>
                            <td className="pb-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => removeTier(i, ti)}
                              >
                                Remove
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={() => addTier(i)}
                >
                  + Add guest band
                </Button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Field label="Includes (one per line)">
                  <textarea
                    className={textareaClass}
                    value={row.includes}
                    placeholder={"Ceramic Crockery\nUniformed Service Staff"}
                    onChange={(e) => update(i, "includes", e.target.value)}
                  />
                </Field>
                <Field label="Not included (one per line)">
                  <textarea
                    className={textareaClass}
                    value={row.notIncluded}
                    placeholder={"No LED Counter\nNo Decoration"}
                    onChange={(e) => update(i, "notIncluded", e.target.value)}
                  />
                </Field>
                <Field label="Best for (one per line)">
                  <textarea
                    className={textareaClass}
                    value={row.bestFor}
                    placeholder={"Weddings\nReceptions"}
                    onChange={(e) => update(i, "bestFor", e.target.value)}
                  />
                </Field>
              </div>
              </div>
              )}
            </section>
            );
          })}

          <Button variant="secondary" size="sm" onClick={addRow}>
            + Add service package
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-maroon">
          {error}
        </p>
      )}
      <div className="flex items-center gap-4">
        <Button variant="primary" disabled={saving || loading || loadError} onClick={save}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
        {saved && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 rounded-full bg-cream-2 px-3.5 py-1.5 text-sm font-medium text-ink"
          >
            <span aria-hidden="true" className="text-maroon">
              ✓
            </span>{" "}
            Saved
          </span>
        )}
      </div>
    </div>
  );
}
