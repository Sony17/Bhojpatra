"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useLang } from "@/lib/i18n";
import { isValidPhone } from "@/lib/validate";
import { Button, Card, Field, Input, Textarea } from "@/components/ui";

type Status = "idle" | "submitting" | "success" | "error";

/** A landing page's finder bar fires this with its picks; the form copies
 *  them into the note so the visitor only adds a name and number. */
export const PREFILL_EVENT = "landing:prefill";

/** Ad-network tags kept with the enquiry, so the team can tell campaigns apart
 *  now that ad clicks land on the regular landing pages. */
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "gclid", "fbclid"];

function campaignTags(): string {
  const p = new URLSearchParams(window.location.search);
  return UTM_KEYS.filter((k) => p.get(k))
    .map((k) => `${k}=${p.get(k)?.slice(0, 80)}`)
    .join(" ");
}

/**
 * Compact "call me back" enquiry for the ad and /landing/* pages.
 *
 * Posts to /api/contact — the same enquiry inbox the Contact page feeds
 * (Admin → Enquiries, plus the owner alert email). `subject` tells the team
 * which page the lead came from; `context` is prefixed to the message so a
 * blank note still arrives as a usable enquiry.
 */
export default function LandingLeadForm({
  id = "enquire",
  title,
  subtitle,
  subject,
  context,
  notePlaceholder,
}: {
  id?: string;
  title: string;
  subtitle: string;
  /** Enquiry subject shown in the admin inbox, e.g. "Venue enquiry (ad)". */
  subject: string;
  /** One line prefixed to the message, e.g. "Interested in booking a venue". */
  context: string;
  notePlaceholder?: string;
}) {
  const { t } = useLang();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const onPrefill = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (typeof detail === "string" && detail) setNote(detail);
    };
    window.addEventListener(PREFILL_EVENT, onPrefill);
    return () => window.removeEventListener(PREFILL_EVENT, onPrefill);
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "submitting") return;
    if (!name.trim()) {
      setStatus("error");
      setError(t("Please enter your name.", "कृपया अपना नाम लिखें।"));
      return;
    }
    if (!isValidPhone(phone)) {
      setStatus("error");
      setError(t("Please enter a valid 10-digit mobile number.", "कृपया सही 10 अंकों का मोबाइल नंबर लिखें।"));
      return;
    }
    setStatus("submitting");
    setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone,
          subject,
          message: [context, note.trim(), campaignTags()].filter(Boolean).join(" — "),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatus("error");
        setError(data.error ?? t("Something went wrong. Please try again.", "कुछ गलत हो गया। कृपया फिर से कोशिश करें।"));
        return;
      }
      setStatus("success");
    } catch {
      setStatus("error");
      setError(t("We couldn't connect — please try again.", "कनेक्ट नहीं हो पाया — कृपया फिर कोशिश करें।"));
    }
  }

  return (
    <section id={id} className="scroll-mt-28">
      <Card padding="none" className="mx-auto max-w-3xl p-5 sm:p-7">
        <h2 className="font-sans text-xl font-bold leading-tight text-maroon sm:text-2xl">{title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{subtitle}</p>

        {status === "success" ? (
          <p role="status" className="mt-5 rounded-control border border-maroon/25 bg-cream/40 px-4 py-3 text-sm font-semibold text-maroon">
            {t(
              "Thank you! Our team will call you back shortly.",
              "धन्यवाद! हमारी टीम जल्द ही आपको कॉल करेगी।",
            )}
          </p>
        ) : (
          <form onSubmit={submit} noValidate className="mt-5 grid gap-3 sm:grid-cols-2">
            <Field label={t("Your name", "आपका नाम")} required>
              <Input
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("Full name", "पूरा नाम")}
              />
            </Field>
            <Field label={t("Mobile number", "मोबाइल नंबर")} required>
              <Input
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t("10-digit mobile", "10 अंकों का मोबाइल")}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("Anything we should know? (optional)", "कुछ और बताना चाहें? (वैकल्पिक)")}>
                <Textarea
                  name="note"
                  rows={2}
                  className="min-h-20"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={notePlaceholder ?? t("Event date, city, number of guests…", "इवेंट की तारीख, शहर, मेहमानों की संख्या…")}
                />
              </Field>
            </div>
            {status === "error" && error && (
              <p role="alert" className="text-sm font-medium text-maroon sm:col-span-2">
                {error}
              </p>
            )}
            <div className="sm:col-span-2">
              <Button type="submit" size="lg" loading={status === "submitting"} className="w-full sm:w-auto">
                {t("Request a call back", "कॉल बैक का अनुरोध करें")}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </section>
  );
}
