"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useHideMobileTabBar } from "@/lib/mobileChrome";
import {
  FEEDBACK_MESSAGE_MAX,
  HEARD_FROM,
  RATING_LABELS,
} from "@/lib/feedbackOptions";
import { AppBar, Button, Field, Input, Textarea, cn } from "@/components/ui";

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-9 w-9"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17 6.6 19.9l1.1-6.1-4.5-4.2 6.1-.8z" />
    </svg>
  );
}

/**
 * Website feedback form: platform experience (1–5 stars), how the visitor
 * heard about Bhojpatra, and an optional note. Posts to /api/feedback; the
 * mobile apps send the same fields with `source: "android" | "ios"`.
 */
export default function FeedbackForm() {
  const { t } = useLang();
  const session = useSession();
  useHideMobileTabBar();

  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [heardFrom, setHeardFrom] = useState("");
  const [heardOther, setHeardOther] = useState("");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const shown = hover || rating;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    if (!rating) {
      setError(t("Please rate your experience.", "कृपया अपने अनुभव को रेटिंग दें।"));
      return;
    }
    if (!heardFrom) {
      setError(
        t("Please tell us how you heard about Bhojpatra.", "कृपया बताएं कि आपको Bhojpatra के बारे में कैसे पता चला।"),
      );
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          heardFrom,
          heardFromOther: heardOther,
          message,
          name,
          email,
          website: honeypot,
          source: "web",
        }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(json?.error ?? t("Something went wrong. Please try again.", "कुछ गलत हो गया। कृपया पुनः प्रयास करें।"));
        return;
      }
      setDone(true);
    } catch {
      setError(
        t(
          "Your feedback didn't go through. Please check your connection and try again.",
          "आपका फ़ीडबैक नहीं जा पाया। कृपया अपना कनेक्शन देखकर फिर कोशिश करें।",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <AppBar title={t("Feedback", "फ़ीडबैक")} backHref="/" className="lg:hidden" />
      <div className="mx-auto w-full max-w-[640px] px-4 pb-10 pt-4 sm:px-6 lg:pt-8">
        <h1 className="hidden font-display text-[32px] leading-tight text-maroon lg:block">
          {t("Share your feedback", "अपना फ़ीडबैक दें")}
        </h1>
        <p className="text-[14px] text-ink/75 lg:mt-1">
          {t(
            "Tell us how Bhojpatra is working for you. It takes under a minute and helps us improve.",
            "बताइए Bhojpatra आपके लिए कैसा रहा। एक मिनट से कम लगेगा और इससे हमें बेहतर बनने में मदद मिलती है।",
          )}
        </p>

        <div className="mt-4 rounded-card border border-brand-cream bg-white p-4 shadow-card sm:p-6">
          {done ? (
            <div className="flex flex-col items-center py-8 text-center" role="status">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-maroon text-white">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <h2 className="mt-4 text-lg font-extrabold text-ink">
                {t("Thank you for your feedback!", "आपके फ़ीडबैक के लिए धन्यवाद!")}
              </h2>
              <p className="mt-1 text-[13px] text-ink/70">
                {t("Our team reads every response.", "हमारी टीम हर जवाब पढ़ती है।")}
              </p>
              <Button href="/" className="mt-5">
                {t("Back to home", "होम पर जाएं")}
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="flex flex-col gap-6">
              {error && (
                <div role="alert" className="rounded-control border border-maroon bg-maroon/5 px-3.5 py-2.5 text-sm font-medium text-maroon">
                  {error}
                </div>
              )}

              {/* 1. Platform experience */}
              <fieldset>
                <legend className="text-[15px] font-extrabold text-ink">
                  {t("How was your experience with Bhojpatra?", "Bhojpatra के साथ आपका अनुभव कैसा रहा?")}
                </legend>
                <div
                  role="radiogroup"
                  aria-label={t("Rating out of 5", "5 में से रेटिंग")}
                  className="mt-2 flex items-center gap-1"
                  onMouseLeave={() => setHover(0)}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={rating === n}
                      aria-label={`${n} – ${t(RATING_LABELS[n].en, RATING_LABELS[n].hi)}`}
                      onClick={() => setRating(n)}
                      onMouseEnter={() => setHover(n)}
                      className={cn(
                        "tap focus-ring flex items-center justify-center rounded-full transition-transform active:scale-90",
                        n <= shown ? "text-maroon" : "text-ink/25",
                      )}
                    >
                      <StarIcon filled={n <= shown} />
                    </button>
                  ))}
                  <span className="ml-2 text-[13px] font-semibold text-ink/70" aria-live="polite">
                    {shown ? t(RATING_LABELS[shown].en, RATING_LABELS[shown].hi) : ""}
                  </span>
                </div>
              </fieldset>

              {/* 2. How they heard about us */}
              <fieldset>
                <legend className="text-[15px] font-extrabold text-ink">
                  {t("How did you hear about Bhojpatra?", "आपको Bhojpatra के बारे में कैसे पता चला?")}
                </legend>
                <div role="radiogroup" className="mt-2 flex flex-wrap gap-2">
                  {HEARD_FROM.map((h) => {
                    const on = heardFrom === h.value;
                    return (
                      <button
                        key={h.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setHeardFrom(h.value)}
                        className={cn(
                          "focus-ring h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
                          on
                            ? "border-maroon bg-maroon text-white"
                            : "border-ink/15 bg-white text-ink hover:border-maroon/50",
                        )}
                      >
                        {t(h.en, h.hi)}
                      </button>
                    );
                  })}
                </div>
                {heardFrom === "Other" && (
                  <Input
                    className="mt-2"
                    value={heardOther}
                    maxLength={120}
                    onChange={(e) => setHeardOther(e.target.value)}
                    placeholder={t("Where did you hear about us?", "आपने हमारे बारे में कहाँ सुना?")}
                    aria-label={t("Where did you hear about us?", "आपने हमारे बारे में कहाँ सुना?")}
                  />
                )}
              </fieldset>

              {/* 3. Free-text feedback */}
              <Field
                label={t("Anything else you'd like to tell us? (optional)", "कुछ और बताना चाहेंगे? (वैकल्पिक)")}
                hint={`${message.length}/${FEEDBACK_MESSAGE_MAX}`}
              >
                <Textarea
                  value={message}
                  maxLength={FEEDBACK_MESSAGE_MAX}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t(
                    "What did you like? What could be better?",
                    "आपको क्या अच्छा लगा? क्या बेहतर हो सकता है?",
                  )}
                />
              </Field>

              {/* Contact details only for visitors who are not signed in. */}
              {!session && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label={t("Name (optional)", "नाम (वैकल्पिक)")}>
                    <Input value={name} maxLength={100} autoComplete="name" onChange={(e) => setName(e.target.value)} />
                  </Field>
                  <Field label={t("Email (optional)", "ईमेल (वैकल्पिक)")}>
                    <Input type="email" value={email} maxLength={200} autoComplete="email" onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
                  </Field>
                </div>
              )}

              {/* Honeypot for bots; hidden from people and screen readers. */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="absolute -left-[9999px] h-0 w-0 opacity-0"
              />

              <Button type="submit" size="lg" fullWidth loading={submitting}>
                {t("Send feedback", "फ़ीडबैक भेजें")}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
