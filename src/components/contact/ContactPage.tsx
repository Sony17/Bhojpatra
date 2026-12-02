"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { DEFAULT_SITE_CONTENT, useSiteContent } from "@/lib/sitePages";
import { useLang } from "@/lib/i18n";
import { useHideMobileTabBar } from "@/lib/mobileChrome";
import { AppBar, Button, cn } from "@/components/ui";

const WHATSAPP_MESSAGE =
  "Hi Bhojpatra! I'd like to enquire about booking catering for my event.";

/** Occasion chips — the picked value still posts as `subject`. */
const OCCASIONS: { value: string; en: string; hi: string }[] = [
  { value: "Wedding", en: "Wedding", hi: "शादी" },
  { value: "Birthday", en: "Birthday", hi: "बर्थडे" },
  { value: "Housewarming", en: "Housewarming", hi: "गृह प्रवेश" },
  { value: "Corporate", en: "Corporate", hi: "कॉर्पोरेट" },
  { value: "Festival", en: "Festival", hi: "त्योहार" },
  { value: "Other", en: "Other", hi: "अन्य" },
];

/** Business hours in IST (24h). */
const OPEN_HOUR = 10;
const CLOSE_HOUR = 19;

/** Open right now in India? `null` until mounted so SSR and first paint agree. */
function useOpenNow(): boolean | null {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    const check = () => {
      const hour = Number(
        new Intl.DateTimeFormat("en-GB", {
          hour: "numeric",
          hourCycle: "h23",
          timeZone: "Asia/Kolkata",
        }).format(new Date()),
      );
      setOpen(hour >= OPEN_HOUR && hour < CLOSE_HOUR);
    };
    check();
    const id = window.setInterval(check, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return open;
}

/** Contact field from the CMS, falling back to the seed when it was saved blank. */
function pick<K extends keyof typeof DEFAULT_SITE_CONTENT.contact>(
  stored: typeof DEFAULT_SITE_CONTENT.contact,
  key: K,
): string {
  const v = stored[key];
  return typeof v === "string" && v.trim() ? v.trim() : DEFAULT_SITE_CONTENT.contact[key];
}

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [occasion, setOccasion] = useState("");
  const { contact } = useSiteContent();
  const { t } = useLang();
  const openNow = useOpenNow();
  useHideMobileTabBar();

  const PHONE_DISPLAY = pick(contact, "phoneDisplay");
  const WHATSAPP_NUMBER = pick(contact, "whatsapp").replace(/\D/g, "");
  const EMAIL = pick(contact, "email");
  const ADDRESS = pick(contact, "address");
  const HOURS = pick(contact, "hours");
  const INSTAGRAM = pick(contact, "instagram");
  const TITLE = pick(contact, "title");
  const INTRO = pick(contact, "intro");

  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    WHATSAPP_MESSAGE,
  )}`;
  const telHref = `tel:+${WHATSAPP_NUMBER}`;
  const directionsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    ADDRESS,
  )}`;
  const mapEmbedSrc = `https://www.google.com/maps?q=${encodeURIComponent(
    ADDRESS,
  )}&output=embed`;
  const instagramHref = `https://instagram.com/${INSTAGRAM.replace(/^@/, "")}`;

  // Success state replaces the form, then the form comes back after 10 s.
  useEffect(() => {
    if (!submitted) return;
    const id = window.setTimeout(() => setSubmitted(false), 10_000);
    return () => window.clearTimeout(id);
  }, [submitted]);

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
          subject: data.get("subject") || "General",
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
      setOccasion("");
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

  const statusLabel =
    openNow === false
      ? t("Closed · opens 10 AM", "बंद · सुबह 10 बजे खुलेगा")
      : openNow
        ? t("Open now · 10 AM – 7 PM", "अभी खुला · सुबह 10 – शाम 7")
        : t("Open all days · 10 AM – 7 PM", "हर दिन खुला · सुबह 10 – शाम 7");

  const labelCls = "flex flex-col gap-1.5 text-[12.5px] font-semibold text-ink";
  const fieldCls =
    "h-[46px] w-full rounded-[10px] border border-ink/15 bg-white px-3 text-sm text-ink outline-none transition-colors placeholder:text-ink/45 focus:border-maroon focus:ring-2 focus:ring-maroon/20";

  return (
    <>
      <AppBar title={t("Contact us", "संपर्क करें")} backHref="/" className="lg:hidden" />

      {/* ── Hero + quick actions ─────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-brand-cream/35 lg:mx-auto lg:mt-4 lg:max-w-[1240px] lg:rounded-hero">
        <div aria-hidden className="absolute inset-y-0 right-0 hidden w-[48%] lg:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/hero-slides/table-service.jpg"
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/0 via-40% to-white/0" />
        </div>

        <div className="relative px-4 py-5 sm:px-6 lg:px-8 lg:py-9">
          <nav aria-label="Breadcrumb" className="hidden text-[12.5px] text-ink/60 lg:block">
            <Link href="/" className="hover:text-maroon">
              {t("Home", "होम")}
            </Link>{" "}
            / <span className="text-ink">{t("Contact", "संपर्क")}</span>
          </nav>
          <h1 className="font-display text-[28px] leading-tight text-maroon lg:mt-2.5 lg:text-[40px]">
            {TITLE}
          </h1>
          <p className="mt-1.5 max-w-[480px] text-sm text-ink/80 lg:mt-2 lg:text-[15.5px]">
            {INTRO}
          </p>

          <span
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-brand-cream bg-white px-3 py-1.5 text-xs font-bold text-ink lg:mt-3.5 lg:text-[12.5px]"
            role="status"
          >
            <span
              aria-hidden
              className={cn(
                "h-2 w-2 rounded-full",
                openNow === false ? "bg-ink/40" : "bg-maroon",
                openNow && "animate-pulse",
              )}
            />
            {statusLabel}
          </span>

          <div className="mt-3.5 grid grid-cols-3 gap-2 lg:mt-5 lg:max-w-[624px] lg:gap-3">
            <QuickAction
              href={whatsappHref}
              external
              primary
              icon={<WhatsAppIcon />}
              title={t("WhatsApp us", "WhatsApp करें")}
              shortTitle="WhatsApp"
              sub={t("Fastest reply", "सबसे तेज़ जवाब")}
            />
            <QuickAction
              href={telHref}
              icon={<PhoneIcon />}
              title={t("Call us", "कॉल करें")}
              shortTitle={t("Call", "कॉल")}
              sub={PHONE_DISPLAY}
            />
            <QuickAction
              href={`mailto:${EMAIL}`}
              icon={<MailIcon />}
              title={t("Email us", "ईमेल करें")}
              shortTitle={t("Email", "ईमेल")}
              sub={EMAIL}
            />
          </div>
        </div>
      </section>

      {/* ── Form + info ──────────────────────────────────────────────── */}
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-start gap-3 px-4 pb-8 pt-3 sm:px-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-6 lg:px-0 lg:pb-12 lg:pt-7">
        <div className="rounded-[16px] border border-brand-cream bg-white p-4 shadow-soft lg:rounded-[18px] lg:p-6">
          {submitted ? (
            <div className="flex flex-col items-center py-10 text-center" role="status">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-maroon text-white">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <h2 className="mt-4 font-sans text-lg font-extrabold text-ink">
                {t("Thanks! We'll reach out shortly.", "धन्यवाद! हम जल्द ही आपसे संपर्क करेंगे।")}
              </h2>
              <p className="mt-1 text-[13px] text-ink/70">
                {t("Need an answer sooner? Message us directly.", "जल्दी जवाब चाहिए? हमें सीधे मैसेज करें।")}
              </p>
              <Button
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5"
                leftIcon={<WhatsAppIcon className="h-4 w-4" />}
              >
                {t("Chat on WhatsApp", "WhatsApp पर चैट करें")}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3 lg:gap-3.5">
              <div>
                <h2 className="font-sans text-base font-extrabold text-ink lg:text-[19px]">
                  {t("Send us a message", "हमें संदेश भेजें")}
                </h2>
                <p className="mt-1 hidden text-[13px] text-ink/70 lg:block">
                  {t("We usually reply within business hours.", "हम आमतौर पर कार्य समय में जवाब देते हैं।")}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-maroon bg-maroon/5 px-3.5 py-2.5 text-sm font-medium text-maroon"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className={labelCls}>
                  {t("Name", "नाम")}
                  <input
                    name="name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder={t("Your full name", "आपका पूरा नाम")}
                    className={fieldCls}
                  />
                </label>
                <label className={labelCls}>
                  {t("Mobile", "मोबाइल")}
                  <span className="flex h-[46px] overflow-hidden rounded-[10px] border border-ink/15 bg-white focus-within:border-maroon focus-within:ring-2 focus-within:ring-maroon/20">
                    <span className="flex items-center border-r border-ink/15 bg-brand-cream/30 px-2.5 text-sm font-normal text-ink">
                      +91
                    </span>
                    <input
                      name="mobile"
                      type="tel"
                      inputMode="numeric"
                      required
                      autoComplete="tel-national"
                      pattern="[0-9 ]{10,11}"
                      maxLength={11}
                      placeholder={t("10-digit mobile", "10 अंकों का मोबाइल")}
                      className="min-w-0 flex-1 border-0 bg-transparent px-3 text-sm font-normal text-ink outline-none placeholder:text-ink/45"
                    />
                  </span>
                </label>
              </div>

              <label className={labelCls}>
                <span>
                  {t("Email", "ईमेल")}{" "}
                  <span className="font-normal text-ink/60">{t("(optional)", "(वैकल्पिक)")}</span>
                </span>
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className={fieldCls}
                />
              </label>

              <div>
                <div id="occasion-label" className="mb-2 text-[12.5px] font-semibold text-ink">
                  {t("Occasion", "अवसर")}
                </div>
                <div role="radiogroup" aria-labelledby="occasion-label" className="flex flex-wrap gap-2">
                  {OCCASIONS.map((o) => {
                    const on = occasion === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setOccasion(on ? "" : o.value)}
                        className={cn(
                          "h-[34px] rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors",
                          on
                            ? "border-maroon bg-maroon/5 text-maroon"
                            : "border-ink/15 bg-white text-ink hover:border-maroon/50",
                        )}
                      >
                        {t(o.en, o.hi)}
                      </button>
                    );
                  })}
                </div>
                <input type="hidden" name="subject" value={occasion} />
              </div>

              <label className={labelCls}>
                {t("Message", "संदेश")}
                <textarea
                  name="message"
                  required
                  rows={4}
                  placeholder={t(
                    "Tell us about your event — date, guest count & city.",
                    "अपने इवेंट के बारे में बताएं — तारीख, मेहमानों की संख्या और शहर।",
                  )}
                  className={cn(fieldCls, "h-auto min-h-24 resize-y py-2.5")}
                />
              </label>

              <Button type="submit" size="lg" fullWidth disabled={submitting} className="mt-0.5">
                {submitting ? t("Sending…", "भेज रहे हैं…") : t("Send message", "संदेश भेजें")}
              </Button>
            </form>
          )}
        </div>

        <aside className="flex flex-col gap-3 lg:gap-4">
          {/* Info card — desktop only; phones fold address + handle into the map card */}
          <div className="hidden flex-col gap-3.5 rounded-[18px] border border-brand-cream bg-white p-5 shadow-soft lg:flex">
            <InfoRow icon={<PinIcon />} label={t("Address", "पता")}>
              {ADDRESS}
            </InfoRow>
            <InfoRow icon={<ClockIcon />} label={t("Hours", "समय")}>
              {HOURS}
            </InfoRow>
            <InfoRow icon={<InstagramIcon />} label="Instagram">
              <a href={instagramHref} target="_blank" rel="noopener noreferrer" className="text-maroon hover:underline">
                {INSTAGRAM}
              </a>
            </InfoRow>
          </div>

          <div className="overflow-hidden rounded-[16px] border border-brand-cream bg-white shadow-soft lg:rounded-[18px]">
            <iframe
              title={t("Bhojpatra location map", "भोजपत्र का स्थान नक्शा")}
              src={mapEmbedSrc}
              className="block h-[120px] w-full border-0 lg:h-[170px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
            <div className="flex items-center gap-3 px-3.5 py-3 lg:px-4 lg:py-3.5">
              <div className="min-w-0 flex-1 text-[13px]">
                <b className="block truncate text-sm text-ink lg:hidden">{ADDRESS}</b>
                <span className="text-ink/70 lg:hidden">
                  {t("Open all days", "हर दिन खुला")} ·{" "}
                  <a href={instagramHref} target="_blank" rel="noopener noreferrer" className="text-maroon">
                    {INSTAGRAM}
                  </a>
                </span>
                <span className="hidden text-ink/80 lg:inline">{ADDRESS}</span>
              </div>
              <a
                href={directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-[10px] bg-maroon px-3 py-2.5 text-[12.5px] font-bold text-white transition-opacity hover:opacity-90 lg:px-3.5 lg:text-[13px]"
              >
                <span className="lg:hidden">{t("Directions", "दिशा")}</span>
                <span className="hidden lg:inline">{t("Get directions", "दिशा-निर्देश पाएं")}</span>
              </a>
            </div>
          </div>

          <Link
            href="/landing/partners"
            className="flex items-center gap-2.5 rounded-[14px] border-[1.5px] border-dashed border-brand-cream bg-white px-3.5 py-3 transition-colors hover:border-maroon/50 lg:px-4 lg:py-3.5"
          >
            <span className="flex-1 text-[12.5px] text-ink/70 lg:text-[13px]">
              <b className="block text-[13.5px] text-ink lg:text-sm">
                {t("Caterer, sweet house or venue?", "कैटरर, मिठाई की दुकान या वेन्यू?")}
              </b>
              {t("List with us and get event leads.", "हमारे साथ लिस्ट करें और इवेंट लीड पाएं।")}
            </span>
            <span className="text-[13px] font-extrabold text-maroon lg:text-[13.5px]">
              <span className="lg:hidden">{t("Partner →", "पार्टनर →")}</span>
              <span className="hidden lg:inline">{t("Partner with us →", "पार्टनर बनें →")}</span>
            </span>
          </Link>
        </aside>
      </div>
    </>
  );
}

function QuickAction({
  href,
  external,
  primary,
  icon,
  title,
  shortTitle,
  sub,
}: {
  href: string;
  external?: boolean;
  primary?: boolean;
  icon: ReactNode;
  title: string;
  shortTitle: string;
  sub: string;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cn(
        "flex min-w-0 flex-col items-center gap-1.5 rounded-[14px] px-2 py-3 text-center transition-transform active:scale-[0.98] lg:items-start lg:px-4 lg:py-3.5 lg:text-left",
        primary
          ? "bg-maroon text-white shadow-brand"
          : "border border-brand-cream bg-white text-ink hover:border-maroon/40",
      )}
    >
      <span className={cn("[&>svg]:h-[22px] [&>svg]:w-[22px] lg:[&>svg]:h-6 lg:[&>svg]:w-6", primary ? "text-white" : "text-maroon")}>
        {icon}
      </span>
      <b className="text-[12.5px] lg:hidden">{shortTitle}</b>
      <b className="hidden text-[15px] lg:block">{title}</b>
      <span className={cn("hidden max-w-full truncate text-xs lg:block", primary ? "text-white/90" : "text-ink/70")}>
        {sub}
      </span>
    </a>
  );
}

function InfoRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-maroon/5 text-maroon [&>svg]:h-[18px] [&>svg]:w-[18px]">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-ink/60">{label}</div>
        <div className="mt-0.5 break-words text-sm text-ink">{children}</div>
      </div>
    </div>
  );
}

/* ── Stroke icons ─────────────────────────────────────────────────── */

const stroke = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg {...stroke} className={className}>
      <path d="M21 12a8 8 0 01-11.8 7L4 20l1.1-4.6A8 8 0 1121 12z" />
    </svg>
  );
}
function PhoneIcon() {
  return (
    <svg {...stroke}>
      <path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7l.5 3a2 2 0 01-.6 1.8L7.7 9.8a16 16 0 006 6l1.3-1.3a2 2 0 011.8-.6l3 .5a2 2 0 011.7 2z" />
    </svg>
  );
}
function MailIcon() {
  return (
    <svg {...stroke}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M22 6l-10 7L2 6" />
    </svg>
  );
}
function PinIcon() {
  return (
    <svg {...stroke}>
      <path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg {...stroke}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
function InstagramIcon() {
  return (
    <svg {...stroke}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r=".8" fill="currentColor" />
    </svg>
  );
}
