"use client";

import { useState, type FormEvent } from "react";
import { Button, Field, Input, Select } from "@/components/ui";
import { isValidPhone } from "@/lib/validate";

export type AdField = {
  key: string;
  label: string;
  type: "text" | "date" | "number" | "select";
  placeholder?: string;
  options?: string[];
};

type Status = "idle" | "submitting" | "done" | "error";

/** UTM tags the ad network appends, kept so the team can tell campaigns apart. */
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "gclid", "fbclid"];

/**
 * The callback form on every ad landing page. Name and mobile are always
 * asked; each page adds its own fields (event date, guests, city …). The
 * extras and any UTM tags travel in the lead's `note`, so the admin Lead
 * Generation console and the alert email show the full brief.
 */
export default function AdEnquiryForm({
  source,
  title,
  sub,
  fields,
  cta,
}: {
  source: "ad-catering" | "ad-baina" | "ad-venue" | "ad-vendor";
  title: string;
  sub: string;
  fields: AdField[];
  cta: string;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  const set = (k: string, v: string) => setValues((prev) => ({ ...prev, [k]: v }));
  const today = new Date().toISOString().slice(0, 10);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "submitting") return;
    if (!name.trim()) {
      setStatus("error");
      setError("Please tell us your name.");
      return;
    }
    if (!isValidPhone(phone)) {
      setStatus("error");
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const utm = UTM_KEYS.filter((k) => params.get(k)).map((k) => `${k}=${params.get(k)}`);
    const note = [
      `Name: ${name.trim()}`,
      ...fields
        .filter((f) => values[f.key]?.trim())
        .map((f) => `${f.label}: ${values[f.key].trim()}`),
      ...(utm.length ? [utm.join(" ")] : []),
    ].join(" · ");

    setStatus("submitting");
    setError("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, source, note }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setStatus("done");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (status === "done") {
    return (
      <div
        id="enquire"
        role="status"
        className="scroll-mt-28 rounded-[18px] border border-cream bg-white p-6 text-center shadow-pop sm:p-8"
      >
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-maroon text-white">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-6 w-6" aria-hidden>
            <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <p className="text-[1.2rem] font-bold text-maroon">Thank you, {name.trim().split(" ")[0]}!</p>
        <p className="mt-1.5 text-[14.5px] leading-relaxed">
          Our team will call you on <span className="font-semibold">+91 {phone.replace(/\D/g, "").slice(-10)}</span> shortly.
        </p>
      </div>
    );
  }

  return (
    <form
      id="enquire"
      onSubmit={submit}
      noValidate
      className="scroll-mt-28 rounded-[18px] border border-cream bg-white p-4 shadow-pop sm:p-6"
    >
      <p className="text-[1.15rem] font-bold leading-tight text-maroon sm:text-[1.3rem]">{title}</p>
      <p className="mb-4 mt-1 text-[13px] leading-snug sm:text-[14px]">{sub}</p>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 sm:col-span-1">
          <Field label="Your name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Full name" />
          </Field>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <Field label="Mobile number" required>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="10-digit mobile"
              error={status === "error" && phone.trim() !== "" && !isValidPhone(phone)}
            />
          </Field>
        </div>
        {fields.map((f) => (
          <div key={f.key} className="col-span-1">
            <Field label={f.label}>
              {f.type === "select" ? (
                <Select
                  value={values[f.key] ?? ""}
                  onChange={(v) => set(f.key, v)}
                  placeholder={f.placeholder ?? "Select"}
                  options={(f.options ?? []).map((o) => ({ value: o, label: o }))}
                />
              ) : (
                <Input
                  type={f.type}
                  min={f.type === "date" ? today : f.type === "number" ? 1 : undefined}
                  inputMode={f.type === "number" ? "numeric" : undefined}
                  value={values[f.key] ?? ""}
                  onChange={(e) => set(f.key, e.target.value)}
                  placeholder={f.placeholder}
                />
              )}
            </Field>
          </div>
        ))}
      </div>

      {status === "error" && error && (
        <p role="alert" className="mt-3 text-[13px] font-medium text-maroon">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" fullWidth loading={status === "submitting"} className="mt-4 rounded-full!">
        {cta}
      </Button>
      <p className="mt-2.5 text-center text-[11.5px] leading-snug">
        No spam. We only call about your enquiry.
      </p>
    </form>
  );
}
