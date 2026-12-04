"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon, type FeatureIcon } from "@/components/landing/LandingParts";
import { PREFILL_EVENT } from "@/components/landing/LandingLeadForm";

/**
 * The bar under each landing hero, in the shape of /catering's caterer finder.
 * Three ways it can act (all plain data, so a server page can configure it):
 *  - "search":  open a catalogue with the picks as its URL filters
 *               (e.g. /venues?type=Resort&guests=100-500);
 *  - "enquire": write the picks into the page's call-back form and scroll to
 *               it, so the visitor only adds a name and number;
 *  - "route":   send the visitor to the page that matches one pick
 *               (e.g. the right partner sign-up for their business type).
 */

export type FinderOption = { label: string; value?: string };
export type FinderField = {
  key: string;
  label: string;
  icon: FeatureIcon;
  kind: "select" | "text" | "date";
  placeholder?: string;
  options?: FinderOption[];
  /** "search" mode: the URL parameter this field fills. */
  param?: string;
};

export type FinderAction =
  | { mode: "search"; path: string }
  | { mode: "enquire" }
  | { mode: "route"; field: string; routes: Record<string, string>; fallback: string };

function Box({ icon, label, children }: { icon: FeatureIcon; label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-cream bg-white px-2.5 py-1.5 lg:gap-2.5 lg:px-3 lg:py-2">
      <Icon name={icon} className="h-4 w-4 shrink-0 text-maroon lg:h-5 lg:w-5" />
      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-semibold leading-tight lg:text-[11px]">{label}</span>
        {children}
      </span>
    </label>
  );
}

const control = "w-full min-w-0 truncate bg-transparent text-[13.5px] leading-snug outline-none lg:text-[13px]";

export default function LandingFinder({
  icon,
  title,
  fields,
  action,
  submit,
}: {
  icon: FeatureIcon;
  title: [string, string];
  fields: FinderField[];
  action: FinderAction;
  submit: string;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const today = new Date().toISOString().slice(0, 10);

  const go = () => {
    if (action.mode === "search") {
      const q = new URLSearchParams();
      for (const f of fields) {
        const v = values[f.key]?.trim();
        if (v && f.param) q.set(f.param, v);
      }
      router.push(`${action.path}${q.size ? `?${q}` : ""}`);
      return;
    }
    if (action.mode === "route") {
      router.push(action.routes[values[action.field] ?? ""] ?? action.fallback);
      return;
    }
    const note = fields
      .filter((f) => values[f.key]?.trim())
      .map((f) => {
        const raw = values[f.key].trim();
        const label = f.options?.find((o) => (o.value ?? o.label) === raw)?.label ?? raw;
        return `${f.label}: ${label}`;
      })
      .join(", ");
    window.dispatchEvent(new CustomEvent(PREFILL_EVENT, { detail: note }));
    document.getElementById("enquire")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
      className="relative z-[1] flex flex-col gap-2.5 rounded-[18px] border border-cream/70 bg-white p-3 shadow-card lg:flex-row lg:items-center lg:gap-3 lg:p-3"
    >
      <div className="hidden items-center gap-3 lg:flex lg:w-[220px] lg:shrink-0 lg:pl-2">
        <Icon name={icon} className="h-8 w-8 shrink-0 text-maroon" />
        <p className="text-[16px] font-bold leading-tight text-maroon">
          {title[0]}
          <br />
          {title[1]}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:flex lg:min-w-0 lg:flex-1 lg:gap-2.5">
        {fields.map((f) => (
          <Box key={f.key} icon={f.icon} label={f.label}>
            {f.kind === "select" ? (
              <select className={control} value={values[f.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}>
                <option value="">{f.placeholder ?? "Select"}</option>
                {f.options?.map((o) => (
                  <option key={o.label} value={o.value ?? o.label}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className={control}
                type={f.kind}
                min={f.kind === "date" ? today : undefined}
                placeholder={f.placeholder}
                value={values[f.key] ?? ""}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              />
            )}
          </Box>
        ))}
      </div>
      <button
        type="submit"
        className="focus-ring inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-maroon px-5 py-2.5 text-[14px] font-semibold text-white shadow-card transition hover:-translate-y-px lg:py-3"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        {submit}
      </button>
    </form>
  );
}
