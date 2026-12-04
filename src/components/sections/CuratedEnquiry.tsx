"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useLang } from "@/lib/i18n";
import { useSiteContent } from "@/lib/sitePages";
import { Button, Input } from "@/components/ui";
import { isValidPhone } from "@/lib/validate";

/** Event details the hero booking bar already collected — sent with the
 *  enquiry so the admin sees them and the guest isn't asked twice. */
export interface EnquiryContext {
  occasion?: string;
  city?: string;
  eventDate?: string;
  guests?: string;
}

/**
 * Bhojpatra Special — the enquiry form. Name and mobile
 * are required; a note and the guest's own menu & budget PDF are optional.
 * "Send enquiry" files it in Admin → Enquiries (with the PDF linked) via
 * /api/leads/enquiry-doc, then offers WhatsApp with the PDF link folded in
 * (wa.me links can't carry real attachments). A link to the Multi-Brand
 * Feast planner (/book) sits alongside for guests who'd rather build it
 * themselves.
 */
export function CuratedEnquiryForm({ context }: { context?: EnquiryContext } = {}) {
  const { t } = useLang();
  const { contact } = useSiteContent();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once the enquiry is saved; `docUrl` only when a PDF went with it.
  const [sent, setSent] = useState<{ docUrl?: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const multiParams = new URLSearchParams();
  if (context?.eventDate) multiParams.set("date", context.eventDate);
  if (context?.guests) multiParams.set("guests", context.guests);
  const multiHref = `/book${multiParams.size ? `?${multiParams.toString()}` : ""}`;

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ""; // let the same file be re-picked after an error
    if (!f) return;
    setError(null);
    if (f.type && f.type !== "application/pdf") {
      setError(t("Please upload a PDF file.", "कृपया एक PDF फ़ाइल अपलोड करें।"));
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setError(t("File is too large — maximum 5 MB.", "फ़ाइल बहुत बड़ी है — अधिकतम 5 MB।"));
      return;
    }
    setFile(f);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError(t("Please enter your name.", "कृपया अपना नाम लिखें।"));
      return;
    }
    if (!isValidPhone(phone)) {
      setError(t("Please enter a valid 10-digit mobile number.", "कृपया सही 10 अंकों का मोबाइल नंबर लिखें।"));
      return;
    }
    setSending(true);
    try {
      const form = new FormData();
      form.append("name", name.trim());
      form.append("phone", phone.trim());
      if (note.trim()) form.append("message", note.trim());
      if (file) form.append("file", file);
      for (const [k, v] of Object.entries(context ?? {})) if (v) form.append(k, v);
      const res = await fetch("/api/leads/enquiry-doc", { method: "POST", body: form });
      const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok) throw new Error(body?.error);
      setSent({ docUrl: body?.url });
    } catch (err) {
      setError(
        (err instanceof Error && err.message) ||
          t("Couldn't send. Please try again.", "भेजा नहीं जा सका। कृपया फिर से कोशिश करें।"),
      );
    } finally {
      setSending(false);
    }
  }

  const waText = [
    t(
      "Hi Bhojpatra, I'd like a Bhojpatra Special plan for my event.",
      "नमस्ते भोजपत्र, मुझे अपने इवेंट के लिए भोजपत्र स्पेशल प्लान चाहिए।",
    ),
    name.trim() && `${t("Name", "नाम")}: ${name.trim()}`,
    note.trim(),
    sent?.docUrl &&
      // Only reachable after a client-side upload, so window is safe here.
      `${t("My menu & budget PDF:", "मेरा मेन्यू और बजट PDF:")} ${new URL(sent.docUrl, window.location.origin).href}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  const waLink = `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(waText)}`;

  const multiLink = (
    <Link
      href={multiHref}
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon underline-offset-4 hover:underline"
    >
      <ClocheGlyph className="h-4 w-4 shrink-0" />
      {t("Or plan a Multi-Brand Feast yourself →", "या खुद मल्टी-ब्रांड भोज प्लान करें →")}
    </Link>
  );

  if (sent) {
    return (
      <div className="rounded-card border border-maroon/20 bg-cream/40 px-6 py-6 text-center">
        <p className="font-display text-xl text-maroon">{t("Thank you!", "धन्यवाद!")}</p>
        <p className="mt-2 text-sm text-ink-soft">
          {t(
            "Your enquiry has reached the Bhojpatra team — we'll call you shortly with a plan.",
            "आपकी पूछताछ भोजपत्र टीम तक पहुँच गई है — हम जल्द ही प्लान के साथ आपको कॉल करेंगे।",
          )}
        </p>
        <div className="mt-4 flex flex-col items-center gap-3">
          <Button href={waLink} target="_blank" rel="noopener noreferrer" leftIcon={<WhatsAppIcon className="h-4 w-4" />}>
            <span className="font-display">{t("Also chat on WhatsApp", "व्हाट्सएप पर भी चैट करें")}</span>
          </Button>
          {multiLink}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-card border border-maroon/20 bg-cream/40 px-5 py-5 sm:px-6">
      <p className="font-display text-lg text-maroon">
        {t("Bhojpatra Special", "भोजपत्र स्पेशल")}
      </p>
      <p className="mt-1 text-sm text-ink-soft">
        {t(
          "A package curated by our experts — tell us about your event, attach your custom menu, and we'll plan it with you.",
          "हमारे विशेषज्ञों का खास पैकेज — अपने इवेंट के बारे में बताइए, अपना कस्टम मेन्यू जोड़िए, हम साथ मिलकर प्लान करेंगे।",
        )}
      </p>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label={t("Your name", "आपका नाम")}
          placeholder={t("Your name *", "आपका नाम *")}
          autoComplete="name"
          className="min-h-10 text-sm"
        />
        <Input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          aria-label={t("Mobile number", "मोबाइल नंबर")}
          placeholder={t("Mobile number *", "मोबाइल नंबर *")}
          className="min-h-10 text-sm"
        />
      </div>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        maxLength={1000}
        aria-label={t("Tell us about your event (optional)", "अपने इवेंट के बारे में बताएं (वैकल्पिक)")}
        placeholder={t("Cuisines, brands or budget in mind? (optional)", "कोई व्यंजन, ब्रांड या बजट? (वैकल्पिक)")}
        className="mt-2.5 w-full resize-none rounded-lg border border-maroon/20 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-soft focus:border-maroon focus:outline-none"
      />

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {file ? (
          <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-white px-4 py-2 text-xs text-ink shadow-card ring-1 ring-maroon/25">
            <PdfIcon className="h-3.5 w-3.5 shrink-0 text-maroon" />
            <span className="max-w-48 truncate font-semibold">{file.name}</span>
            <button
              type="button"
              onClick={() => setFile(null)}
              aria-label={t("Remove attached PDF", "जोड़ी गई PDF हटाएँ")}
              className="ml-1 leading-none text-maroon transition hover:opacity-70"
            >
              ✕
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-dashed border-maroon/40 px-4 py-2 text-xs font-semibold text-maroon transition-all duration-300 hover:bg-cream/60 active:scale-95"
          >
            <PdfIcon className="h-3.5 w-3.5 shrink-0" />
            {t("Attach your custom menu & budget (PDF, optional)", "अपना कस्टम मेन्यू और बजट जोड़ें (PDF, वैकल्पिक)")}
          </button>
        )}
        <input ref={fileRef} type="file" accept="application/pdf,.pdf" onChange={onPick} className="hidden" />
      </div>

      {error && <p className="mt-2 text-xs font-semibold text-maroon">{error}</p>}

      <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
        {multiLink}
        <Button type="submit" loading={sending} className="w-full sm:w-auto">
          <span className="font-display">{t("Send enquiry", "पूछताछ भेजें")}</span>
        </Button>
      </div>
    </form>
  );
}

/** The same enquiry in a dialog (bottom sheet on phones). */
export function CuratedEnquiryPopup({
  open,
  onClose,
  context,
}: {
  open: boolean;
  onClose: () => void;
  context?: EnquiryContext;
}) {
  const { t } = useLang();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- portal target exists only after mount
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!mounted || !open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label={t("Close", "बंद करें")}
        onClick={onClose}
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Bhojpatra Special enquiry", "भोजपत्र स्पेशल पूछताछ")}
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-t-sheet bg-white p-3 pb-[calc(0.75rem+var(--safe-bottom))] shadow-modal sm:rounded-card sm:p-4 pt-12 sm:pt-12"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Close", "बंद करें")}
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white text-maroon ring-1 ring-maroon/20 transition hover:bg-cream/60"
        >
          ✕
        </button>
        <CuratedEnquiryForm context={context} />
      </div>
    </div>,
    document.body,
  );
}

/** WhatsApp glyph — rendered in a single brand colour via currentColor. */
export function WhatsAppIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51l-.57-.01c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.06 2.87 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.69.25-1.28.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.46 9.46 0 01-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.45 9.45 0 01-1.45-5.04c0-5.22 4.25-9.47 9.48-9.47 2.53 0 4.91.99 6.7 2.78a9.42 9.42 0 012.77 6.7c0 5.22-4.25 9.47-9.47 9.47zm8.06-17.53A11.36 11.36 0 0012.04.5C5.76.5.65 5.61.65 11.89c0 2.01.53 3.98 1.53 5.71L.5 23.5l6.05-1.59a11.35 11.35 0 005.49 1.4h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.18-5.9-3.34-8.05z" />
    </svg>
  );
}

/** Document/paperclip glyph for the PDF attach control — currentColor. */
function PdfIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
    </svg>
  );
}


/** Covered-dish glyph for the Multi-Brand link — currentColor. */
function ClocheGlyph({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6M10 6h4" />
    </svg>
  );
}
