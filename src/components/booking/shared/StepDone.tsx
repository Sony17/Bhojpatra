"use client";

import { LineIcon } from "@/components/glyphs";
import { useEffect, useState } from "react";
import WhatsAppShareButton from "@/components/WhatsAppShareButton";
import BackLink from "@/components/ui/BackLink";
import { inr, money, perPlateCost } from "@/lib/money";
import { cities } from "@/lib/data";
import { type OccasionOption } from "@/lib/occasions";
import { useErrorDialog, type ErrorDialogSpec } from "@/components/ui/ErrorDialog";
import { downloadFailureSpec } from "@/lib/failureDialogs";

type City = (typeof cities)[number];

/* ─── Confirmation view ───────────────────────────────────────────────────
 * The success screen both booking flows land on once the order is persisted —
 * booking id, the event at a glance, what's paid vs outstanding, and the two
 * follow-up actions (invoice download + WhatsApp share).
 */
export default function StepDone({
  t,
  bookingId,
  occasion,
  eventDate,
  city,
  venue,
  guests,
  grandTotal,
  paidAmount,
  paymentRef,
  referrerName,
  onDownload,
  whatsappHref,
  status,
  verifying = false,
  attention,
}: {
  t: (en: string, hi: string) => string;
  bookingId: string;
  occasion: OccasionOption | undefined;
  eventDate: string;
  city: City | undefined;
  venue: string;
  guests: number;
  grandTotal: number;
  paidAmount: number;
  /** The payment reference behind `paidAmount` — the Razorpay payment id for
   *  gateway payments, or the customer's UPI UTR for the manual flow. */
  paymentRef?: string;
  referrerName: string;
  /** May be async (PDF generation) — a failure is caught here and shown. */
  onDownload: () => void | Promise<void>;
  whatsappHref: string;
  /** The order's server-decided status, when the flow knows it. A Pending
   *  order is "received", never "confirmed". Omitted → the legacy copy. */
  status?: "Pending" | "Confirmed";
  /** A manual UPI/QR transfer was reported and awaits the team's check. */
  verifying?: boolean;
  /** Something the guest should know about the order that doesn't change its
   *  outcome (e.g. the post-payment status read failed). Shown as a popup and
   *  pauses the auto-redirect so they can read it. */
  attention?: ErrorDialogSpec;
}) {
  const { showError } = useErrorDialog();
  const pending = status === "Pending";
  const total = Math.round(grandTotal);
  const balance = Math.max(0, total - paidAmount);
  const fullyPaid = paidAmount >= total;

  // After the success screen has been seen, return the guest to the Bhojpatra
  // home page — a visible countdown they can cancel (to download the menu,
  // share, or just linger). `null` means the redirect was called off.
  const [secondsLeft, setSecondsLeft] = useState<number | null>(15);
  useEffect(() => {
    if (!attention) return;
    showError(attention);
    // Show once per distinct notice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attention?.title, attention?.message]);
  const handleDownload = async () => {
    try {
      await onDownload();
    } catch {
      // Hold the redirect so the guest can retry or read the popup.
      setSecondsLeft(null);
      showError(
        downloadFailureSpec({ t, bookingId, retry: () => void handleDownload() }),
      );
    }
  };
  useEffect(() => {
    // A pending notice holds the redirect so the guest can read it.
    if (secondsLeft === null || attention) return;
    if (secondsLeft <= 0) {
      window.location.assign("/");
      return;
    }
    const timer = setTimeout(
      () => setSecondsLeft((s) => (s === null ? null : s - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [secondsLeft, attention]);

  return (
    <div className="mx-auto max-w-2xl text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-maroon text-3xl text-cream shadow-sm">
        ✓
      </div>
      <h1 className="mt-5 text-3xl text-ink sm:text-4xl">
        {pending
          ? t("Booking Received!", "बुकिंग मिल गई!")
          : t("Booking Confirmed!", "बुकिंग पक्की!")}
      </h1>
      <p className="font-script mt-3 text-xl text-ink-soft">
        {t("your feast is on its way", "आपका भोज तैयार है")}
      </p>
      <p className="mt-4 inline-block rounded-full bg-cream-2 px-5 py-2 text-sm font-semibold text-maroon">
        {t("Booking ID", "बुकिंग आईडी")}: {bookingId}
      </p>
      {referrerName && (
        <p className="mt-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon px-4 py-2 text-sm font-semibold text-cream">
            <span aria-hidden="true">★</span>
            {t("Referred by", "रेफ़र किया")} {referrerName}
          </span>
        </p>
      )}

      <div className="mt-6 rounded-2xl border border-cream-3 bg-white p-5 text-left shadow-sm">
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-soft">{t("Occasion", "अवसर")}</dt>
            <dd className="font-semibold text-ink">
              {occasion ? t(occasion.name, occasion.nameHi) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-ink-soft">{t("Date", "तारीख")}</dt>
            <dd className="font-semibold text-ink">{eventDate || "—"}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">{t("City", "शहर")}</dt>
            <dd className="font-semibold text-ink">
              {city ? t(city.name, city.nameHi) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-ink-soft">{t("Venue", "वेन्यू")}</dt>
            <dd className="font-semibold text-ink">{venue || "—"}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">{t("Guests", "मेहमान")}</dt>
            <dd className="font-semibold text-ink">{inr.format(guests)}</dd>
          </div>
          <div>
            {guests > 0 && grandTotal > 0 ? (
              <>
                <dt className="text-ink-soft">{t("Per Plate", "प्रति प्लेट")}</dt>
                <dd className="text-base font-semibold text-maroon">
                  ≈ {money(perPlateCost(grandTotal, guests))} /{" "}
                  {t("plate", "प्लेट")}
                </dd>
                <dd className="text-xs text-ink-soft">
                  {t(
                    `Grand total ${money(grandTotal)}`,
                    `कुल राशि ${money(grandTotal)}`,
                  )}
                </dd>
              </>
            ) : (
              <>
                <dt className="text-ink-soft">{t("Grand Total", "कुल राशि")}</dt>
                <dd className="font-semibold text-ink">{money(grandTotal)}</dd>
              </>
            )}
          </div>
          {paidAmount > 0 && (
            <>
              <div>
                <dt className="text-ink-soft">
                  {fullyPaid ? t("Paid", "भुगतान") : t("Advance Paid", "एडवांस भुगतान")}
                </dt>
                <dd className="font-semibold text-maroon">{money(paidAmount)}</dd>
                {paymentRef && (
                  <dd className="break-all text-xs text-ink-soft">
                    {t("Payment ref", "भुगतान रेफ़रेंस")}: {paymentRef}
                  </dd>
                )}
              </div>
              {!fullyPaid && (
                <div>
                  <dt className="text-ink-soft">{t("Balance Due", "शेष राशि")}</dt>
                  <dd className="font-semibold text-ink">{money(balance)}</dd>
                </div>
              )}
            </>
          )}
        </dl>
      </div>

      <p className="mt-4 text-sm text-ink-soft">
        {pending
          ? verifying
            ? t(
                "We've noted your UPI payment and are matching it with our bank statement. Your booking is Pending until then — we'll email you as soon as it's confirmed.",
                "हमने आपका UPI भुगतान दर्ज कर लिया है और बैंक स्टेटमेंट से मिला रहे हैं। तब तक आपकी बुकिंग लंबित है — पुष्टि होते ही हम आपको ईमेल करेंगे।",
              )
            : t(
                "Your booking is Pending. Our team will call you to arrange the 10% advance, which confirms your date.",
                "आपकी बुकिंग लंबित है। हमारी टीम 10% एडवांस की व्यवस्था के लिए आपको कॉल करेगी, जिससे आपकी तारीख पक्की होगी।",
              )
          : paidAmount > 0
          ? fullyPaid
            ? t(
                "Payment received in full and a confirmation has been sent via WhatsApp and email. Our team will reach out to finalise the arrangements.",
                "पूरा भुगतान प्राप्त हुआ और पुष्टि WhatsApp व ईमेल पर भेज दी गई है। व्यवस्था तय करने के लिए हमारी टीम संपर्क करेगी।",
              )
            : t(
                `Your ${money(paidAmount)} advance is received and your date is locked. A confirmation has been sent via WhatsApp and email — our team will collect the ${money(balance)} balance and finalise the arrangements.`,
                `आपका ${money(paidAmount)} एडवांस प्राप्त हुआ और आपकी तारीख पक्की है। पुष्टि WhatsApp व ईमेल पर भेज दी गई है — हमारी टीम ${money(balance)} शेष राशि लेगी और व्यवस्था तय करेगी।`,
              )
          : t(
              "A confirmation has been sent via WhatsApp and email. Our team will reach out to finalise the arrangements and payment.",
              "पुष्टि WhatsApp और ईमेल पर भेज दी गई है। व्यवस्था और भुगतान तय करने के लिए हमारी टीम संपर्क करेगी।",
            )}
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => void handleDownload()}
          className="rounded-full border border-maroon px-4 py-3 text-sm font-semibold text-maroon transition hover:bg-maroon/5 sm:px-6"
        >
          <LineIcon name="download" className="mr-1.5 inline-block h-4 w-4 align-[-0.2em]" />
          {t("Download Menu", "मेन्यू डाउनलोड")}
        </button>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-maroon px-4 py-3 text-sm font-semibold text-cream shadow-sm transition hover:bg-maroon/90 sm:px-6"
        >
          {t("Share on WhatsApp", "WhatsApp पर शेयर करें")}
        </a>
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-3">
        <a
          href="/bookings"
          className="rounded-full border border-maroon px-4 py-3 text-sm font-semibold text-maroon transition hover:bg-maroon/5 sm:px-6"
        >
          {t("View my bookings", "मेरी बुकिंग देखें")}
        </a>
      </div>
      <div className="mt-1 flex justify-center">
        <BackLink href="/" label={t("Back to home", "होम पर वापस")} />
      </div>

      {secondsLeft !== null && !attention && (
        <p className="mt-4 text-sm text-ink-soft">
          {t(
            `Taking you back to Bhojpatra in ${secondsLeft}s…`,
            `${secondsLeft} सेकंड में आपको भोजपत्र होम पेज पर ले जा रहे हैं…`,
          )}{" "}
          <button
            type="button"
            onClick={() => setSecondsLeft(null)}
            className="font-semibold text-maroon underline underline-offset-2"
          >
            {t("Stay on this page", "इसी पेज पर रहें")}
          </button>
        </p>
      )}

      {/* Turn a happy booking into word-of-mouth — promote Bhojpatra to friends. */}
      <p className="mt-8 text-sm text-ink-soft">
        {t("Loved planning with us? Tell a friend.", "हमारे साथ प्लानिंग पसंद आई? किसी दोस्त को बताएं।")}
      </p>
      <div className="mt-2 flex justify-center">
        <WhatsAppShareButton
          variant="ghost"
          size="sm"
          label="Share Bhojpatra"
          labelHi="भोजपत्र शेयर करें"
          message="I just booked my celebration on Bhojpatra — verified caterers & venues, all in one place. Plan yours:"
          messageHi="मैंने अभी Bhojpatra पर अपना उत्सव बुक किया — वेरिफाइड कैटरर और वेन्यू, सब एक जगह। आप भी प्लान करें:"
        />
      </div>
    </div>
  );
}
