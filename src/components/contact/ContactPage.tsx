"use client";

import { useState } from "react";
import { useSiteContent } from "@/lib/sitePages";
import { useLang } from "@/lib/i18n";
import { Button, Card, Container, Field, Input, Select, Textarea } from "@/components/ui";

const WHATSAPP_MESSAGE =
  "Hi Bhojpatra! I'd like to enquire about booking catering for my event.";

const SUBJECTS: { value: string; en: string; hi: string }[] = [
  { value: "Wedding", en: "Wedding", hi: "शादी" },
  { value: "Engagement", en: "Engagement", hi: "सगाई" },
  { value: "Birthday Party", en: "Birthday Party", hi: "बर्थडे पार्टी" },
  { value: "Corporate Event", en: "Corporate Event", hi: "कॉर्पोरेट इवेंट" },
  { value: "Reception", en: "Reception", hi: "रिसेप्शन" },
  { value: "Other Occasion", en: "Other Occasion", hi: "अन्य अवसर" },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [subject, setSubject] = useState("");
  const { contact } = useSiteContent();
  const { t } = useLang();

  const PHONE_DISPLAY = contact.phoneDisplay;
  const WHATSAPP_NUMBER = contact.whatsapp;
  const EMAIL = contact.email;
  const ADDRESS = contact.address;
  const HOURS = contact.hours;
  const INSTAGRAM = contact.instagram;
  const DOMAIN = contact.website;

  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    WHATSAPP_MESSAGE,
  )}`;
  const directionsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    ADDRESS,
  )}`;
  const mapEmbedSrc = `https://www.google.com/maps?q=${encodeURIComponent(
    ADDRESS,
  )}&output=embed`;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email: data.get("email"),
          phone: data.get("mobile"),
          subject,
          message: data.get("message"),
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!res.ok) {
        setError(
          json?.error ??
            t("Something went wrong. Please try again.", "कुछ गलत हो गया। कृपया पुनः प्रयास करें।"),
        );
        return;
      }
      form.reset();
      setSubject("");
      setSubmitted(true);
    } catch {
      setError(
        t(
          "Your message didn't go through — please check your connection and try again.",
          "आपका संदेश नहीं जा पाया — कृपया अपना कनेक्शन देखकर फिर कोशिश करें।",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Container size="lg" className="px-4 py-6 sm:px-5 sm:py-12 lg:py-16">
      <div className="max-w-xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-maroon">
          {contact.eyebrow}
        </p>
        <h1 className="mt-1.5 font-sans text-2xl font-bold tracking-tight text-ink sm:mt-2 sm:font-display sm:text-3xl sm:font-normal lg:text-4xl">
          {contact.title}
        </h1>
        <p className="font-script mt-3 text-xl text-ink-soft">
          {contact.intro}
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8">
        {/* LEFT — enquiry form */}
        <Card padding="lg" className="sm:p-8">
          <h2 className="font-display text-xl font-semibold text-ink">
            {t("Send us a message", "हमें संदेश भेजें")}
          </h2>

          {submitted && (
            <div className="mt-4 rounded-control border border-maroon/30 bg-maroon/5 px-4 py-3 text-sm font-medium text-maroon">
              {t(
                "Thanks! We'll reach out shortly.",
                "धन्यवाद! हम जल्द ही आपसे संपर्क करेंगे।",
              )}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-control border border-maroon bg-maroon/10 px-4 py-3 text-sm font-medium text-maroon">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
            <Field label={t("Name", "नाम")} htmlFor="name">
              <Input
                id="name"
                name="name"
                type="text"
                required
                autoComplete="name"
                placeholder={t("Your full name", "आपका पूरा नाम")}
              />
            </Field>

            <Field label={t("Email", "ईमेल")} htmlFor="email">
              <Input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
              />
            </Field>

            <Field label={t("Mobile", "मोबाइल")} htmlFor="mobile">
              <Input
                id="mobile"
                name="mobile"
                type="tel"
                required
                autoComplete="tel"
                placeholder={t("10-digit mobile number", "10 अंकों का मोबाइल नंबर")}
              />
            </Field>

            <Field label={t("Subject / Occasion", "विषय / अवसर")} htmlFor="subject">
              <Select
                id="subject"
                name="subject"
                required
                value={subject}
                onChange={setSubject}
                placeholder={t("Choose an occasion", "अवसर चुनें")}
                ariaLabel={t("Subject / Occasion", "विषय / अवसर")}
                options={SUBJECTS.map((s) => ({
                  value: s.value,
                  label: t(s.en, s.hi),
                }))}
              />
            </Field>

            <Field label={t("Message", "संदेश")} htmlFor="message">
              <Textarea
                id="message"
                name="message"
                required
                rows={4}
                placeholder={t(
                  "Tell us about your event — date, guest count & city.",
                  "अपने इवेंट के बारे में बताएं — तारीख, मेहमानों की संख्या और शहर।",
                )}
              />
            </Field>

            <Button
              type="submit"
              size="lg"
              fullWidth
              disabled={submitting}
              className="mt-1"
            >
              {submitting
                ? t("Sending…", "भेज रहे हैं…")
                : t("Send message", "संदेश भेजें")}
            </Button>
          </form>

          <div className="mt-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-cream-3" />
            <span className="text-xs uppercase tracking-wide text-ink-soft">
              {t("or", "या")}
            </span>
            <span className="h-px flex-1 bg-cream-3" />
          </div>

          <Button
            variant="secondary"
            size="lg"
            fullWidth
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5"
            leftIcon={<span aria-hidden="true">💬</span>}
          >
            {t("Chat on WhatsApp", "WhatsApp पर चैट करें")}
          </Button>
        </Card>

        {/* RIGHT — business details */}
        <div className="flex flex-col gap-6">
          <div className="rounded-card bg-maroon p-6 text-cream shadow-card sm:p-8">
            <p className="eyebrow text-sm font-medium text-cream/80">
              Bhojpatra
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold">
              {t(
                "India's Feast Booking Platform",
                "भारत का फीस्ट बुकिंग प्लेटफॉर्म",
              )}
            </h2>

            <ul className="mt-6 flex flex-col gap-5 text-sm">
              <DetailRow icon="📞" label={t("Phone / WhatsApp", "फोन / WhatsApp")}>
                <a href={`tel:+${WHATSAPP_NUMBER}`} className="hover:underline">
                  {PHONE_DISPLAY}
                </a>
              </DetailRow>
              <DetailRow icon="✉️" label={t("Email", "ईमेल")}>
                <a href={`mailto:${EMAIL}`} className="hover:underline">
                  {EMAIL}
                </a>
              </DetailRow>
              <DetailRow icon="📍" label={t("Address", "पता")}>
                {ADDRESS}
              </DetailRow>
              <DetailRow icon="🕒" label={t("Hours", "समय")}>
                {HOURS}
              </DetailRow>
              <DetailRow icon="📷" label={t("Instagram", "इंस्टाग्राम")}>
                <a
                  href={`https://instagram.com/${INSTAGRAM.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {INSTAGRAM}
                </a>
              </DetailRow>
              <DetailRow icon="🌐" label={t("Website", "वेबसाइट")}>
                <a
                  href={`https://${DOMAIN}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {DOMAIN}
                </a>
              </DetailRow>
            </ul>

            <a
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-7 inline-flex items-center justify-center gap-2 rounded-full border border-cream px-6 py-3 text-sm font-semibold text-cream transition hover:bg-cream/10"
            >
              <span aria-hidden="true">🧭</span>
              {t("Get Directions", "दिशा-निर्देश पाएं")}
            </a>
          </div>

          <Card padding="lg">
            <h3 className="font-display text-base font-semibold text-ink">
              {t("Operating Hours", "कार्य समय")}
            </h3>
            <p className="mt-2 text-sm text-ink-soft">
              {t("We're available", "हम उपलब्ध हैं")} {HOURS}.{" "}
              {t(
                "Drop a message any time on WhatsApp and we'll get back to you during business hours.",
                "WhatsApp पर कभी भी संदेश भेजें और हम कार्य समय के दौरान आपसे संपर्क करेंगे।",
              )}
            </p>
          </Card>
        </div>
      </div>

      {/* Map — follows the CMS address, no API key needed */}
      {ADDRESS && (
        <Card padding="none" className="mt-6 overflow-hidden lg:mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-ink">
                {t("Find us", "हमें यहाँ पाएं")}
              </h2>
              <p className="mt-0.5 text-sm text-ink-soft">{ADDRESS}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("Open in Google Maps", "Google Maps में खोलें")}
            </Button>
          </div>
          <iframe
            title={t("Bhojpatra location map", "भोजपत्र का स्थान नक्शा")}
            src={mapEmbedSrc}
            className="block h-72 w-full border-0 sm:h-96"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </Card>
      )}
    </Container>
  );
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream/15 text-base"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-cream/70">{label}</p>
        <p className="mt-0.5 break-words font-medium">{children}</p>
      </div>
    </li>
  );
}
