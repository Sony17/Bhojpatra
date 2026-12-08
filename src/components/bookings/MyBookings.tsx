"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { type BookingStatus } from "@/lib/data";
import {
  fetchMyBookings,
  onStoredBookingsChange,
  patchMyBooking,
  emitBookingsChanged,
  downloadReceipt,
  bookingInvoice,
  bookingVendors,
  vendorKey,
  type StoredBooking,
  type BookingVendorReview,
  type BookingPatchResult,
} from "@/lib/bookings";
import type { EmiPlan } from "@/lib/emi";
import type { CustomerRefund } from "@/lib/admin/types";
import { downloadInvoice, invoiceShareUrl } from "@/lib/invoice";
import { useLang } from "@/lib/i18n";
import {
  Button,
  type ButtonVariant,
  Card,
  Chip,
  EmptyState,
  Input,
  PullToRefresh,
  SegmentedControl,
  Textarea,
} from "@/components/ui";
import InvoicePreview from "./InvoicePreview";
import { Calendar, ClipboardCheck, Copy, Headset, MapPin, Pot, Users, WhatsApp } from "@/components/icons";
import StarInput from "@/components/reviews/StarInput";
import { money, perPlateCost } from "@/lib/money";
import { orderUnit } from "@/lib/orderUnit";
import { advanceDue, amountDueNow, eventDayReachedIST } from "@/lib/bookingRules";
import {
  startRazorpayCheckout,
  RazorpayCheckoutError,
} from "@/lib/razorpayCheckout";

const ALL = "All" as const;
type Filter = typeof ALL | BookingStatus;

const FILTERS: Filter[] = [ALL, "Confirmed", "Pending", "Completed", "Cancelled"];

const STATUS_HI: Record<Filter, string> = {
  All: "सभी",
  Confirmed: "कन्फर्म्ड",
  Pending: "पेंडिंग",
  Completed: "पूर्ण",
  Cancelled: "रद्द",
};

const OCCASION_HI: Record<string, string> = {
  Wedding: "शादी",
  Engagement: "सगाई",
  "Birthday Party": "बर्थडे पार्टी",
  "Corporate Event": "कॉर्पोरेट इवेंट",
};

/** Months as they appear in a booking's date label (e.g. "12 Dec 2026"). */
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** A booking locks for editing this many days before the event. */
const EDIT_LOCK_DAYS = 30;

/** "12 Dec 2026" → "2026-12-12" (for a native date input); "" if unparseable. */
function labelToISO(label: string): string {
  const [d, mon, y] = label.split(" ");
  const m = MONTHS.indexOf(mon);
  if (!d || m < 0 || !y) return "";
  return `${y}-${String(m + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
}

/** Whole days from today until a booking's event date; null if unparseable. */
function daysUntilLabel(label: string): number | null {
  const iso = labelToISO(label);
  if (!iso) return null;
  const event = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(event.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((event.getTime() - today.getTime()) / 86_400_000);
}

/** Whether a booking may still be edited, and why not when it can't. Editing
 *  closes once the event is within EDIT_LOCK_DAYS, and is never allowed for
 *  completed or cancelled orders. */
function editability(booking: StoredBooking): {
  editable: boolean;
  reason: { en: string; hi: string } | null;
} {
  if (booking.status === "Cancelled" || booking.status === "Completed") {
    return {
      editable: false,
      reason: {
        en: "This booking can no longer be edited.",
        hi: "यह बुकिंग अब संपादित नहीं की जा सकती।",
      },
    };
  }
  const days = daysUntilLabel(booking.date);
  if (days !== null && days <= EDIT_LOCK_DAYS) {
    return {
      editable: false,
      reason: {
        en:
          days < 0
            ? "Your event date has passed."
            : `Editing closes ${EDIT_LOCK_DAYS} days before the event — please contact us for changes.`,
        hi:
          days < 0
            ? "आपकी इवेंट तिथि बीत चुकी है।"
            : `संपादन इवेंट से ${EDIT_LOCK_DAYS} दिन पहले बंद हो जाता है — बदलाव के लिए हमसे संपर्क करें।`,
      },
    };
  }
  return { editable: true, reason: null };
}

export default function MyBookings() {
  const { t } = useLang();
  const [filter, setFilter] = useState<Filter>(ALL);
  // Bookings the user has actually made. Empty until they book through the
  // wizard — fetched from the API (the customer's own orders).
  const [bookings, setBookings] = useState<StoredBooking[]>([]);
  // The booking open in the details modal, tracked by id so edits made in the
  // modal re-read from the freshly reloaded list rather than going stale.
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = useMemo(
    () => bookings.find((b) => b.id === activeId) ?? null,
    [bookings, activeId],
  );
  // The completed booking whose "Rate your experience" modal is open, if any.
  const [reviewId, setReviewId] = useState<string | null>(null);
  const reviewTarget = useMemo(
    () => bookings.find((b) => b.id === reviewId) ?? null,
    [bookings, reviewId],
  );

  // The customer's refund requests, newest first — the latest per booking
  // drives the refund status shown on its card.
  const [refunds, setRefunds] = useState<CustomerRefund[]>([]);
  const loadRefunds = useCallback(() => {
    void fetchMyRefunds().then((list) => {
      if (list) setRefunds(list);
    });
  }, []);
  useEffect(() => {
    let active = true;
    const load = () => {
      void fetchMyRefunds().then((list) => {
        if (active && list) setRefunds(list);
      });
    };
    load();
    const unsub = onStoredBookingsChange(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);
  const latestRefund = useMemo(() => {
    const map = new Map<string, CustomerRefund>();
    for (const r of refunds) if (!map.has(r.bookingId)) map.set(r.bookingId, r);
    return map;
  }, [refunds]);

  const loadBookings = useCallback(async () => {
    const list = await fetchMyBookings();
    setBookings(list);
  }, []);

  useEffect(() => {
    // Bookings come from the API (the customer's own orders). The server runs
    // the past-event auto-complete sweep, so we just fetch the list and re-fetch
    // whenever an edit/complete/review elsewhere fires the change event.
    let active = true;
    const load = () => {
      void fetchMyBookings().then((list) => {
        if (active) setBookings(list);
      });
    };
    load();
    const unsub = onStoredBookingsChange(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const counts = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === "Confirmed").length;
    const completed = bookings.filter((b) => b.status === "Completed").length;
    // Outstanding balance across Confirmed + Pending bookings.
    const dueAmount = bookings
      .filter((b) => b.status === "Confirmed" || b.status === "Pending")
      .reduce((sum, b) => sum + (b.amount - b.paid), 0);
    return {
      total: bookings.length,
      confirmed,
      completed,
      dueAmount,
    };
  }, [bookings]);

  const results = useMemo(
    () =>
      filter === ALL
        ? bookings
        : bookings.filter((b) => b.status === filter),
    [filter, bookings],
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-5 sm:py-12 lg:py-16">
      <div className="max-w-xl px-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-maroon">
          {t("Your Account", "आपका खाता")}
        </p>
        <h1 className="mt-1.5 font-sans text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {t("My Bookings", "मेरी बुकिंग")}
        </h1>
        <p className="mt-1.5 text-sm text-ink/55">
          {t(
            "Track celebrations, payments & confirmations.",
            "समारोह, भुगतान और कन्फर्मेशन ट्रैक करें।",
          )}
        </p>
      </div>

      <PullToRefresh onRefresh={loadBookings}>
        {/* Summary stats — denser on mobile */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:mt-8 sm:gap-4 lg:grid-cols-4">
          <StatCard
            label={t("Total Bookings", "कुल बुकिंग")}
            value={String(counts.total)}
          />
          <StatCard
            label={t("Confirmed", "कन्फर्म्ड")}
            value={String(counts.confirmed)}
          />
          <StatCard
            label={t("Left to pay", "देना बाकी")}
            value={money(counts.dueAmount)}
          />
          <StatCard
            label={t("Completed", "पूर्ण")}
            value={String(counts.completed)}
          />
        </div>

        {/* Sticky status chips */}
        <div className="app-sticky-chrome -mx-4 mt-5 px-4 py-2.5 sm:static sm:mx-0 sm:mt-8 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
          <div className="flex flex-wrap gap-2 pb-0.5">
            {FILTERS.map((f) => (
              <Chip
                key={f}
                selected={filter === f}
                onClick={() => setFilter(f)}
                className="shrink-0"
              >
                {t(f, STATUS_HI[f])}
              </Chip>
            ))}
          </div>
        </div>

        {/* Bookings list */}
        {results.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-3 sm:mt-6 sm:gap-5">
            {results.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                refund={latestRefund.get(booking.id)}
                onRefundRequested={loadRefunds}
                onView={() => setActiveId(booking.id)}
                onReview={() => setReviewId(booking.id)}
              />
            ))}
          </ul>
        ) : (
          <EmptyState
            className="mt-4 sm:mt-6"
            title={t("No bookings here", "यहाँ कोई बुकिंग नहीं")}
            message={
              filter === ALL
                ? t("No bookings yet", "अभी कोई बुकिंग नहीं")
                : t(
                    `You have no ${filter.toLowerCase()} bookings yet.`,
                    `अभी कोई ${STATUS_HI[filter]} बुकिंग नहीं।`,
                  )
            }
            action={
              <Button href="/book" variant="primary">
                {t("Book now", "अभी बुक करें")}
              </Button>
            }
          />
        )}
      </PullToRefresh>

      {active && (
        <BookingDetailsModal booking={active} onClose={() => setActiveId(null)} />
      )}

      {reviewTarget && (
        <ReviewModal
          booking={reviewTarget}
          onClose={() => setReviewId(null)}
        />
      )}
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">
        {label}
      </p>
      <p className="font-display mt-2 text-2xl font-semibold text-maroon">
        {value}
      </p>
    </Card>
  );
}

function StatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useLang();
  const base =
    "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold";
  switch (status) {
    case "Confirmed":
      return (
        <span className={`${base} bg-maroon text-cream`}>
          {t("Confirmed", STATUS_HI.Confirmed)}
        </span>
      );
    case "Pending":
      return (
        <span className={`${base} bg-cream-3 text-ink`}>
          {t("Pending", STATUS_HI.Pending)}
        </span>
      );
    case "Completed":
      return (
        <span className={`${base} bg-cream-2 text-ink`}>
          <span aria-hidden="true">✓</span> {t("Completed", STATUS_HI.Completed)}
        </span>
      );
    case "Cancelled":
      return (
        <span
          className={`${base} border border-cream-3 text-ink-soft line-through`}
        >
          {t("Cancelled", STATUS_HI.Cancelled)}
        </span>
      );
  }
}

/**
 * Two-step control that flips a booking between Confirmed and Completed.
 * A Confirmed booking shows "Mark as Complete" (→ Completed, which unlocks the
 * review flow); a Completed booking shows "Reopen booking" (→ Confirmed, an
 * un-complete). The flip is committed on the server first (PATCH
 * /api/bookings/[id]) — which checks the customer owns the booking and that the
 * transition is allowed — and only mirrored into the local list once the server
 * accepts, so the two never drift. Reopening also sets `reopened` so the
 * past-event auto-complete sweep leaves it alone. Each action takes one extra
 * confirm click so it can't fire by accident. Renders nothing for Pending /
 * Cancelled orders. Shared by the booking card and the details-modal footer.
 */
function CompleteToggle({ booking }: { booking: StoredBooking }) {
  const { t } = useLang();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (booking.status !== "Confirmed" && booking.status !== "Completed") {
    return null;
  }
  const completing = booking.status === "Confirmed";
  // A future event can't be "complete" yet — the toggle appears on the day.
  if (completing && !eventDayReachedIST(booking)) return null;
  const nextStatus: BookingStatus = completing ? "Completed" : "Confirmed";

  const apply = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    // Commit on the server (owner + transition are checked there). Reopens also
    // flag the record so the past-event auto-complete sweep won't flip it back.
    // On success the change event fires and My Bookings re-fetches the list.
    const result = await patchMyBooking(booking.id, {
      status: nextStatus,
      ...(completing ? {} : { reopened: true }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(
        result.error ??
          t(
            "Couldn't update this booking. Please try again.",
            "यह बुकिंग अपडेट नहीं हो सकी। कृपया पुनः प्रयास करें।",
          ),
      );
      return;
    }
    setConfirming(false);
  };

  if (confirming) {
    return (
      <div className="flex shrink-0 flex-col items-start gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm text-ink-soft">
            {completing
              ? t("Mark this event as complete?", "इस इवेंट को पूर्ण चिह्नित करें?")
              : t("Reopen this booking?", "इस बुकिंग को फिर से खोलें?")}
          </span>
          <Button
            variant="primary"
            onClick={apply}
            disabled={busy}
            className="shrink-0"
          >
            {busy
              ? t("Saving…", "सहेज रहे हैं…")
              : completing
                ? t("Yes, it's done", "हाँ, हो गया")
                : t("Yes, reopen", "हाँ, फिर से खोलें")}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setConfirming(false);
              setError("");
            }}
            disabled={busy}
            className="shrink-0"
          >
            {t("Not yet", "अभी नहीं")}
          </Button>
        </div>
        {error && <p className="text-xs font-medium text-maroon">{error}</p>}
      </div>
    );
  }

  return (
    <Button
      variant={completing ? "primary" : "secondary"}
      onClick={() => setConfirming(true)}
      leftIcon={<span aria-hidden="true">{completing ? "✓" : "↩"}</span>}
      className="shrink-0"
    >
      {completing
        ? t("Mark as Complete", "पूर्ण चिह्नित करें")
        : t("Reopen booking", "बुकिंग फिर से खोलें")}
    </Button>
  );
}

/**
 * A one-way status action with a two-step confirm, so it can't fire by accident.
 * The first click reveals a confirm prompt; the second commits the change on the
 * server (PATCH /api/bookings/[id], which re-checks owner + transition) and — on
 * success — lets My Bookings re-fetch via the change event. Used for Pay Advance
 * (Pending → Confirmed) and Cancel (→ Cancelled); the Confirmed ⇄ Completed flip
 * keeps its own two-way toggle in CompleteToggle.
 */
function ConfirmAction({
  triggerLabel,
  tone,
  prompt,
  confirmLabel,
  run,
}: {
  triggerLabel: ReactNode;
  tone: "solid" | "outline" | "ghost";
  prompt: string;
  confirmLabel: string;
  run: () => Promise<BookingPatchResult>;
}) {
  const { t } = useLang();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const apply = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    const result = await run();
    setBusy(false);
    if (!result.ok) {
      setError(
        result.error ??
          t(
            "Couldn't update this booking. Please try again.",
            "यह बुकिंग अपडेट नहीं हो सकी। कृपया पुनः प्रयास करें।",
          ),
      );
      return;
    }
    setConfirming(false);
  };

  if (confirming) {
    return (
      <div className="flex shrink-0 flex-col items-start gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm text-ink-soft">{prompt}</span>
          <Button
            variant="primary"
            onClick={apply}
            disabled={busy}
            className="shrink-0"
          >
            {busy ? t("Saving…", "सहेज रहे हैं…") : confirmLabel}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setConfirming(false);
              setError("");
            }}
            disabled={busy}
            className="shrink-0"
          >
            {t("Not yet", "अभी नहीं")}
          </Button>
        </div>
        {error && <p className="text-xs font-medium text-maroon">{error}</p>}
      </div>
    );
  }

  const triggerVariant: ButtonVariant =
    tone === "solid" ? "primary" : tone === "outline" ? "secondary" : "ghost";

  return (
    <Button
      variant={triggerVariant}
      onClick={() => setConfirming(true)}
      className="shrink-0"
    >
      {triggerLabel}
    </Button>
  );
}

/**
 * "Pay" — pays what the booking owes next through Razorpay Checkout: the rest
 * of the 10% advance while it's short (which is what confirms a Pending
 * booking), then the remaining balance. The amount is decided server-side
 * from the booking; the booking only changes once the gateway-verified payment
 * lands in the ledger. Without the gateway the team collects it instead.
 */
/** A venue booking — stored `kind`, or (older orders) the venue-owner
 *  referral every venue booking used to carry — or a vendor's own service
 *  booked on its own. */
function bookingKind(booking: StoredBooking): "venue" | "service" | undefined {
  if (booking.kind === "service" || booking.invoice?.kind === "service") return "service";
  return booking.kind === "venue" || booking.invoice?.kind === "venue" || booking.referrerType === "venue"
    ? "venue"
    : undefined;
}

/** The booked vendor turned this (still open) order down. The status stays
 *  Pending/Confirmed — the decline is a flag the team acts on — so the card
 *  says so plainly instead of asking for an advance. */
function vendorDeclinedOpen(booking: StoredBooking): boolean {
  return (
    !!booking.vendorDeclined &&
    (booking.status === "Pending" || booking.status === "Confirmed")
  );
}

function VendorDeclinedNote() {
  const { t } = useLang();
  return (
    <div
      role="status"
      className="mt-4 rounded-xl border border-maroon/30 bg-cream/40 p-4 text-sm text-ink"
    >
      <p className="font-semibold text-maroon">
        {t("The caterer couldn't take this booking", "कैटरर यह बुकिंग नहीं ले सके")}
      </p>
      <p className="mt-1 text-ink-soft">
        {t(
          "Don't worry — Bhojpatra will offer you another caterer for the same date and call you to confirm. Nothing to pay until then.",
          "चिंता न करें — भोजपत्र उसी तारीख़ के लिए आपको दूसरा कैटरर देगा और पुष्टि के लिए कॉल करेगा। तब तक कोई भुगतान नहीं।",
        )}
      </p>
    </div>
  );
}

function PayBalanceButton({ booking }: { booking: StoredBooking }) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const due = amountDueNow(booking.amount, booking.paid);
  // A declined order is being re-assigned by the team — nothing to pay until a
  // new caterer is confirmed.
  if (due <= 0 || vendorDeclinedOpen(booking)) return null;
  const advanceShort = booking.paid < advanceDue(booking.amount);

  const pay = async () => {
    setBusy(true);
    setError("");
    try {
      await startRazorpayCheckout({
        bookingId: booking.id,
        amount: due,
        note: `Bhojpatra ${booking.id}`,
        customerName: booking.customer ?? "",
        customerEmail: booking.email ?? "",
        customerPhone: booking.phone ?? "",
      });
      emitBookingsChanged();
    } catch (err) {
      if (err instanceof RazorpayCheckoutError && err.code === "dismissed") return;
      setError(
        err instanceof RazorpayCheckoutError && err.code === "verify"
          ? t(
              "Your payment went through but we couldn't confirm it here. Don't pay again — it will be recorded automatically.",
              "आपका भुगतान हो गया लेकिन हम यहाँ पुष्टि नहीं कर सके। दोबारा भुगतान न करें — यह अपने आप दर्ज हो जाएगा।",
            )
          : err instanceof Error && err.message
            ? err.message
            : t("Couldn't start the payment. Try again.", "भुगतान शुरू नहीं हो सका। फिर कोशिश करें।"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex shrink-0 flex-col items-start gap-1.5">
      <Button variant="primary" onClick={() => void pay()} disabled={busy} className="shrink-0">
        {busy
          ? t("Opening payment…", "भुगतान खुल रहा है…")
          : advanceShort
            ? t(`Pay Advance · ${money(due)}`, `एडवांस भुगतान · ${money(due)}`)
            : t(`Pay Balance · ${money(due)}`, `शेष भुगतान · ${money(due)}`)}
      </Button>
      {error && <p className="text-xs font-medium text-maroon">{error}</p>}
    </div>
  );
}

/** Compact instalment schedule shown on a Pending (EMI) booking so the customer
 *  can see what's financed and when each instalment falls due. Track-only — the
 *  team collects each on its date; "Pay Balance" clears them all at once. */
function EmiSchedule({ plan }: { plan: EmiPlan }) {
  const { t } = useLang();
  return (
    <div className="mt-5 rounded-xl border border-cream-3 bg-cream/40 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-maroon">
        {t(
          `Instalment plan · ${plan.count} EMIs`,
          `किस्त योजना · ${plan.count} EMI`,
        )}
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {plan.installments.map((it) => (
          <li
            key={it.index}
            className="flex items-center justify-between text-sm"
          >
            <span className="text-ink-soft">
              {t(`EMI ${it.index}`, `EMI ${it.index}`)} · {it.dueLabel}
            </span>
            <span className="font-medium text-ink">{money(it.amount)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-soft">
        {t(
          "Our team collects each instalment on its due date.",
          "हमारी टीम प्रत्येक किस्त उसकी देय तिथि पर लेती है।",
        )}
      </p>
    </div>
  );
}

/**
 * "Cancel booking" — cancels a Pending or Confirmed order (→ Cancelled, which is
 * terminal). Rendered low-emphasis so it doesn't compete with the primary
 * actions; the two-step confirm guards against an accidental cancel.
 */
function CancelBookingButton({ booking }: { booking: StoredBooking }) {
  const { t } = useLang();
  return (
    <ConfirmAction
      tone="ghost"
      triggerLabel={
        <>
          <span aria-hidden="true">✕</span>
          {t("Cancel booking", "बुकिंग रद्द करें")}
        </>
      }
      prompt={t(
        "Cancel this booking? This can't be undone.",
        "इस बुकिंग को रद्द करें? इसे पूर्ववत नहीं किया जा सकता।",
      )}
      confirmLabel={t("Yes, cancel", "हाँ, रद्द करें")}
      run={() => patchMyBooking(booking.id, { status: "Cancelled" })}
    />
  );
}

/** The signed-in customer's refunds, newest first; null when unreachable. */
async function fetchMyRefunds(): Promise<CustomerRefund[] | null> {
  try {
    const res = await fetch("/api/refunds", { cache: "no-store" });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as
      | { refunds?: CustomerRefund[] }
      | null;
    return Array.isArray(json?.refunds) ? json.refunds : null;
  } catch {
    return null;
  }
}

/** Where the customer's latest refund on this booking stands. */
function RefundStatusNote({ refund }: { refund: CustomerRefund }) {
  const { t } = useLang();
  const amount = money(refund.amount);
  let text: string;
  switch (refund.status) {
    case "Requested":
      text = t(
        `Refund of ${amount} requested on ${refund.requestedAt} — we're reviewing it.`,
        `${amount} का रिफ़ंड ${refund.requestedAt} को माँगा गया — हम समीक्षा कर रहे हैं।`,
      );
      break;
    case "Approved":
      text = t(
        `Refund of ${amount} approved — we'll send it shortly.`,
        `${amount} का रिफ़ंड मंज़ूर — जल्द भेजा जाएगा।`,
      );
      break;
    case "Processed": {
      const date = refund.processedAt ?? "";
      const byHand = refund.manualAmount
        ? t(
            ` ${money(refund.manualAmount)} sent${refund.payoutTo ? ` to ${refund.payoutTo}` : ""}${refund.payoutRef ? ` (UTR ${refund.payoutRef})` : ""}.`,
            ` ${money(refund.manualAmount)} भेजा गया${refund.payoutTo ? ` — ${refund.payoutTo}` : ""}${refund.payoutRef ? ` (UTR ${refund.payoutRef})` : ""}।`,
          )
        : "";
      const gateway = refund.gatewayAmount
        ? refund.gatewayPending
          ? t(
              ` ${money(refund.gatewayAmount)} is on its way back to your original payment method — it can take 5–7 working days to show.`,
              ` ${money(refund.gatewayAmount)} आपके मूल भुगतान तरीके पर लौट रहा है — दिखने में 5–7 कार्यदिवस लग सकते हैं।`,
            )
          : t(
              ` ${money(refund.gatewayAmount)} credited back to your original payment method${refund.gatewayRefundId ? ` (ref ${refund.gatewayRefundId})` : ""}.`,
              ` ${money(refund.gatewayAmount)} आपके मूल भुगतान तरीके पर लौटा दिया गया${refund.gatewayRefundId ? ` (रेफ़ ${refund.gatewayRefundId})` : ""}।`,
            )
        : refund.gatewayRefundId && !refund.manualAmount
          ? t(
              ` Sent to your original payment method (ref ${refund.gatewayRefundId}).`,
              ` आपके मूल भुगतान तरीके पर भेजा गया (रेफ़ ${refund.gatewayRefundId})।`,
            )
          : "";
      text =
        (refund.gatewayPending
          ? t(`Refund of ${amount} initiated on ${date}.`, `${amount} का रिफ़ंड ${date} को शुरू हुआ।`)
          : t(`Refund of ${amount} sent on ${date}.`, `${amount} का रिफ़ंड ${date} को भेजा गया।`)) +
        gateway +
        byHand;
      break;
    }
    case "Declined":
      text = t(
        "Your last refund request was declined. You can ask again or use Get help.",
        "आपका पिछला रिफ़ंड अनुरोध अस्वीकार हुआ। आप फिर से माँग सकते हैं या मदद लें।",
      );
      break;
  }
  return (
    <p role="status" className="mt-5 rounded-card bg-cream-2 px-4 py-3 text-sm font-medium text-maroon">
      {text}
    </p>
  );
}

/**
 * "Request refund" — raises a refund claim against a booking the customer paid
 * on (POST /api/refunds). Shown once an order is Cancelled or Completed with
 * money collected; the server derives the amount/method from the booking and
 * allows one open claim at a time (a second attempt gets a friendly 409).
 */
function RequestRefundButton({
  booking,
  onRequested,
}: {
  booking: StoredBooking;
  onRequested: () => void;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  // A booking not paid through Razorpay can't be refunded automatically, so
  // ask where to send the money. The server has the final say (needsPayout).
  const [askPayout, setAskPayout] = useState(
    !!booking.paymentMethod && booking.paymentMethod !== "Razorpay",
  );
  const [payoutKind, setPayoutKind] = useState<"upi" | "bank">("upi");
  const [upiId, setUpiId] = useState("");
  const [holderName, setHolderName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");

  if (done) {
    return (
      <p className="shrink-0 text-sm font-medium text-maroon">
        <span aria-hidden="true">✓</span>{" "}
        {t(
          "Refund requested — our team will review it shortly.",
          "रिफ़ंड का अनुरोध हो गया — हमारी टीम जल्द समीक्षा करेगी।",
        )}
      </p>
    );
  }

  if (!open) {
    return (
      <Button
        variant="ghost"
        onClick={() => setOpen(true)}
        leftIcon={<span aria-hidden="true">↺</span>}
        className="shrink-0"
      >
        {t("Ask for a refund", "रिफ़ंड माँगें")}
      </Button>
    );
  }

  const submit = async () => {
    if (busy) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setError(
        t(
          "Please tell us why you're requesting a refund.",
          "कृपया बताएं कि आप रिफ़ंड क्यों चाहते हैं।",
        ),
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: booking.id,
          reason: trimmed,
          ...(askPayout
            ? {
                payoutTo:
                  payoutKind === "upi"
                    ? { upiId }
                    : { holderName, accountNumber, ifsc },
              }
            : {}),
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { error?: string; needsPayout?: boolean }
        | null;
      if (!res.ok) {
        if (json?.needsPayout) setAskPayout(true);
        setError(
          json?.error ??
            t(
              "Couldn't send your request. Please try again.",
              "आपका अनुरोध नहीं भेजा जा सका। कृपया पुनः प्रयास करें।",
            ),
        );
        return;
      }
      setDone(true);
      onRequested();
    } catch {
      setError(
        t(
          "Couldn't send your request. Please try again.",
          "आपका अनुरोध नहीं भेजा जा सका। कृपया पुनः प्रयास करें।",
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col items-start gap-1.5 sm:max-w-md">
      <Textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={2}
        maxLength={1000}
        placeholder={t(
          "Why are you requesting a refund?",
          "आप रिफ़ंड का अनुरोध क्यों कर रहे हैं?",
        )}
        aria-label={t("Refund reason", "रिफ़ंड का कारण")}
        className="w-full"
      />
      {askPayout && (
        <div className="flex w-full flex-col gap-2">
          <p className="text-xs text-ink-soft">
            {t(
              "Where should we send your refund?",
              "आपका रिफ़ंड कहाँ भेजें?",
            )}
          </p>
          <SegmentedControl
            options={[
              { value: "upi", label: t("UPI ID", "UPI आईडी") },
              { value: "bank", label: t("Bank account", "बैंक खाता") },
            ]}
            value={payoutKind}
            onChange={setPayoutKind}
          />
          {payoutKind === "upi" ? (
            <Input
              value={upiId}
              onChange={(e) => setUpiId(e.target.value.replace(/\s/g, ""))}
              placeholder="name@okhdfcbank"
              aria-label={t("UPI ID", "UPI आईडी")}
              autoComplete="off"
            />
          ) : (
            <>
              <Input
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder={t("Account holder name", "खाताधारक का नाम")}
                aria-label={t("Account holder name", "खाताधारक का नाम")}
              />
              <Input
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 18))}
                placeholder={t("Account number", "खाता संख्या")}
                aria-label={t("Account number", "खाता संख्या")}
                inputMode="numeric"
                autoComplete="off"
              />
              <Input
                value={ifsc}
                onChange={(e) => setIfsc(e.target.value.replace(/\s/g, "").toUpperCase().slice(0, 11))}
                placeholder="IFSC (e.g. HDFC0001234)"
                aria-label="IFSC"
                autoComplete="off"
              />
            </>
          )}
        </div>
      )}
      <div className="flex flex-nowrap items-center gap-2.5">
        <Button variant="primary" onClick={submit} disabled={busy} className="shrink-0">
          {busy
            ? t("Sending…", "भेज रहे हैं…")
            : t("Send", "भेजें")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setOpen(false);
            setError("");
          }}
          disabled={busy}
          className="shrink-0"
        >
          {t("Not yet", "अभी नहीं")}
        </Button>
      </div>
      {error && <p className="text-xs font-medium text-maroon">{error}</p>}
    </div>
  );
}

/* "Get help" ticket categories — `en` is the canonical value sent to
   /api/support (it must match the server's TICKET_CATEGORIES whitelist), so it
   never changes; `label`/`hi` are what the guest actually reads. */
const HELP_CATEGORIES: { en: string; label: string; hi: string }[] = [
  { en: "Booking", label: "My booking", hi: "मेरी बुकिंग" },
  { en: "Payment", label: "Paying", hi: "भुगतान" },
  { en: "Refund", label: "Refund", hi: "रिफ़ंड" },
  { en: "Vendor", label: "The caterer", hi: "कैटरर" },
  { en: "Billing", label: "Bill or invoice", hi: "बिल या इनवॉइस" },
  { en: "Technical", label: "Trouble with the app", hi: "ऐप में दिक़्क़त" },
  { en: "General", label: "Something else", hi: "कुछ और" },
];

/**
 * "Get help" — raises a support ticket against this booking (POST
 * /api/support), which lands in the admin Support view. The customer's name
 * and email come from the session server-side, so the form only asks what the
 * problem is about and a description.
 */
function GetHelpButton({ booking }: { booking: StoredBooking }) {
  const { lang, t } = useLang();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("Booking");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ticketId, setTicketId] = useState("");

  if (ticketId) {
    return (
      <p className="shrink-0 text-sm font-medium text-maroon">
        <span aria-hidden="true">✓</span>{" "}
        {t(
          `Ticket ${ticketId} raised — our team will get back to you soon.`,
          `टिकट ${ticketId} बन गया — हमारी टीम जल्द आपसे संपर्क करेगी।`,
        )}
      </p>
    );
  }

  if (!open) {
    return (
      <Button
        variant="ghost"
        onClick={() => setOpen(true)}
        leftIcon={<Headset aria-hidden="true" className="h-4 w-4" />}
        className="shrink-0"
      >
        {t("Get help", "मदद चाहिए")}
      </Button>
    );
  }

  const submit = async () => {
    if (busy) return;
    if (!subject.trim() || !message.trim()) {
      setError(
        t(
          "Please add a subject and describe the issue.",
          "कृपया विषय लिखें और समस्या बताएं।",
        ),
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: booking.id,
          category,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { error?: string; ticket?: { id: string } }
        | null;
      if (!res.ok || !json?.ticket) {
        setError(
          json?.error ??
            t(
              "Couldn't send your request. Please try again.",
              "आपका अनुरोध नहीं भेजा जा सका। कृपया पुनः प्रयास करें।",
            ),
        );
        return;
      }
      setTicketId(json.ticket.id);
    } catch {
      setError(
        t(
          "Couldn't send your request. Please try again.",
          "आपका अनुरोध नहीं भेजा जा सका। कृपया पुनः प्रयास करें।",
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex shrink-0 flex-col items-start gap-1.5">
      <div className="flex w-full max-w-72 flex-wrap gap-2">
        {HELP_CATEGORIES.map((c) => (
          <Chip
            key={c.en}
            selected={category === c.en}
            onClick={() => setCategory(c.en)}
            className="shrink-0 whitespace-nowrap"
          >
            {lang === "hi" ? c.hi : c.label}
          </Chip>
        ))}
      </div>
      <Input
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        maxLength={120}
        placeholder={t("What's it about?", "किस बारे में है?")}
        aria-label={t("Subject", "विषय")}
        className="w-72"
      />
      <Textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={2}
        maxLength={2000}
        placeholder={t("Describe the issue…", "समस्या बताएं…")}
        aria-label={t("Message", "संदेश")}
        className="w-72"
      />
      <div className="flex flex-nowrap items-center gap-2.5">
        <Button variant="primary" onClick={submit} disabled={busy} className="shrink-0">
          {busy
            ? t("Sending…", "भेज रहे हैं…")
            : t("Ask for help", "मदद माँगें")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setOpen(false);
            setError("");
          }}
          disabled={busy}
          className="shrink-0"
        >
          {t("Not now", "अभी नहीं")}
        </Button>
      </div>
      {error && <p className="text-xs font-medium text-maroon">{error}</p>}
    </div>
  );
}

function BookingCard({
  booking,
  refund,
  onRefundRequested,
  onView,
  onReview,
}: {
  booking: StoredBooking;
  refund?: CustomerRefund;
  onRefundRequested: () => void;
  onView: () => void;
  onReview: () => void;
}) {
  const { t } = useLang();
  const unit = orderUnit(booking.occasion, bookingKind(booking));
  const balance = booking.amount - booking.paid;
  const cancelled = booking.status === "Cancelled";
  const progress =
    booking.amount > 0
      ? Math.min(100, Math.round((booking.paid / booking.amount) * 100))
      : 0;

  return (
    <Card as="li" className={"sm:p-6 " + (cancelled ? "opacity-75" : "")}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        {/* Details */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-display text-lg font-semibold text-ink">
              {t(booking.occasion, OCCASION_HI[booking.occasion] ?? booking.occasion)}
            </h3>
            <StatusBadge status={booking.status} />
            {vendorDeclinedOpen(booking) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-maroon px-3 py-1 text-xs font-semibold text-maroon">
                {t("Finding another caterer", "दूसरा कैटरर ढूँढ रहे हैं")}
              </span>
            )}
            {booking.referralCode && (
              <span className="inline-flex items-center gap-1 rounded-full bg-maroon px-3 py-1 text-xs font-semibold text-cream">
                <span aria-hidden="true">★</span>
                {booking.referrerName
                  ? t(`Referred by ${booking.referrerName}`, `रेफ़र: ${booking.referrerName}`)
                  : t("Referral", "रेफ़रल")}
              </span>
            )}
          </div>

          <p className="mt-1 text-xs font-medium uppercase tracking-wide text-ink-soft">
            {t("Booking ID", "बुकिंग आईडी")}: {booking.id}
          </p>
          {booking.paymentRef && (
            <p className="mt-1 text-xs font-medium uppercase tracking-wide text-ink-soft">
              {t("Payment ref", "पेमेंट रेफ़")}: {booking.paymentRef}
            </p>
          )}

          <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm text-ink-soft sm:grid-cols-2">
            <p className="flex items-center gap-1.5">
              <Calendar aria-hidden="true" className="h-4 w-4 shrink-0 text-maroon" />
              {booking.date}
            </p>
            <p className="flex items-center gap-1.5">
              <Users aria-hidden="true" className="h-4 w-4 shrink-0 text-maroon" />
              {booking.guests} {t(unit.count.en, unit.count.hi)}
            </p>
            <p className="flex items-center gap-1.5">
              <Pot aria-hidden="true" className="h-4 w-4 shrink-0 text-maroon" />
              {booking.vendor}
            </p>
            <p className="flex items-center gap-1.5">
              <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-maroon" />
              {booking.city}
            </p>
          </div>
        </div>

        {/* Payment summary */}
        <div className="lg:w-72 lg:shrink-0">
          <div className="rounded-xl border border-cream-3 bg-cream/40 p-4">
            {booking.guests > 0 && booking.amount > 0 && unit.perUnit ? (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-ink-soft">
                    {t(unit.per.en, unit.per.hi)}
                  </span>
                  <span className="font-display text-lg font-semibold text-maroon">
                    ≈ {money(perPlateCost(booking.amount, booking.guests))}
                    <span className="text-xs font-medium">
                      {" "}
                      / {t(unit.unit.en, unit.unit.hi)}
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between text-sm">
                  <span className="text-ink-soft">{t("Total", "कुल राशि")}</span>
                  <span className="font-medium text-ink">
                    {money(booking.amount)}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-soft">
                  {t("Total", "कुल राशि")}
                </span>
                <span className="font-display text-lg font-semibold text-ink">
                  {money(booking.amount)}
                </span>
              </div>
            )}
            <div className="mt-1.5 flex items-baseline justify-between text-sm">
              <span className="text-ink-soft">{t("Paid", "भुगतान")}</span>
              <span className="font-medium text-maroon">
                {money(booking.paid)}
              </span>
            </div>
            {/* A cancelled order owes nothing — refunds are tracked below. */}
            {!cancelled && (
              <div className="mt-1.5 flex items-baseline justify-between text-sm">
                <span className="text-ink-soft">{t("Balance", "बकाया")}</span>
                <span className="font-medium text-ink">
                  {money(balance)}
                </span>
              </div>
            )}

            {/* Paid / total progress bar */}
            <div
              className="mt-3 h-2 w-full overflow-hidden rounded-full bg-cream-2"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("Payment progress", "भुगतान प्रगति")}
            >
              <div
                className="h-full rounded-full bg-maroon transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-ink-soft">
              {t(`${progress}% paid`, `${progress}% भुगतान`)}
            </p>
          </div>
        </div>
      </div>

      {vendorDeclinedOpen(booking) && <VendorDeclinedNote />}

      {/* Instalment plan, for a Pending EMI order. */}
      {(booking.status === "Pending" || booking.status === "Confirmed") &&
        booking.emiPlan && (
        <EmiSchedule plan={booking.emiPlan} />
      )}

      {refund && <RefundStatusNote refund={refund} />}

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-cream-3 pt-4">
        {(booking.status === "Pending" || booking.status === "Confirmed") && (
          <PayBalanceButton booking={booking} />
        )}
        <Button variant="secondary" onClick={onView} className="shrink-0">
          {t("View Details", "विवरण देखें")}
        </Button>
        <DownloadMenu booking={booking} />
        {(booking.status === "Pending" || booking.status === "Confirmed") && (
          <CancelBookingButton booking={booking} />
        )}
        <GetHelpButton booking={booking} />

        {/* Status actions, right-aligned: review a completed order plus the
            Confirmed ⇄ Completed toggle. */}
        <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
          {booking.status === "Completed" &&
            (booking.review ? (
              <div className="flex shrink-0 items-center gap-2">
                <Stars
                  rating={booking.review.rating}
                  label={t(
                    `You rated ${booking.review.rating} out of 5 stars`,
                    `आपने 5 में से ${booking.review.rating} स्टार दिए`,
                  )}
                />
                <Button variant="ghost" onClick={onReview} className="shrink-0">
                  {t("Edit review", "समीक्षा संपादित करें")}
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                onClick={onReview}
                leftIcon={<span aria-hidden="true">★</span>}
                className="shrink-0"
              >
                {t("Rate your experience", "अपना अनुभव रेट करें")}
              </Button>
            ))}
          <CompleteToggle booking={booking} />
        </div>
      </div>

      {/* Refund request — its own row: the form needs full width on phones. */}
      {(booking.status === "Cancelled" || booking.status === "Completed") &&
        booking.paid > 0 &&
        (!refund || refund.status === "Declined") && (
          <div className="mt-3">
            <RequestRefundButton booking={booking} onRequested={onRefundRequested} />
          </div>
        )}
    </Card>
  );
}

/**
 * "Download" dropdown — offers this one order's branded PDF invoice and its
 * plain receipt. Closes on outside click or Escape.
 */
function DownloadMenu({
  booking,
  variant = "outline",
}: {
  booking: StoredBooking;
  variant?: "outline" | "solid";
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <Button
        variant={variant === "solid" ? "primary" : "secondary"}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        rightIcon={
          <span aria-hidden="true" className="text-xs">
            ▾
          </span>
        }
      >
        {t("Download", "डाउनलोड")}
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-card border border-cream-3 bg-white py-1 shadow-modal"
        >
          {/* Transaction ID — the reference for the online payment on this
              order, shown for quick copy. Absent on COD / unpaid orders. */}
          {booking.paymentRef && (
            <div className="border-b border-cream-3 px-4 py-2.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                {t("Payment ID", "पेमेंट आईडी")}
              </span>
              <span className="mt-0.5 block select-all break-all text-xs font-medium text-ink">
                {booking.paymentRef}
              </span>
            </div>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={choose(() => downloadInvoice(bookingInvoice(booking)))}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-ink transition hover:bg-cream/50"
          >
            <ClipboardCheck aria-hidden="true" className="h-5 w-5 shrink-0 text-maroon" />
            <span>
              <span className="block font-medium">
                {t("Tax Invoice (PDF)", "टैक्स इनवॉइस (PDF)")}
              </span>
              <span className="block text-xs text-ink-soft">
                {t("Itemised, branded invoice", "विस्तृत, ब्रांडेड इनवॉइस")}
              </span>
            </span>
          </button>
          {booking.receipt && (
            <button
              type="button"
              role="menuitem"
              onClick={choose(() => downloadReceipt(booking))}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-ink transition hover:bg-cream/50"
            >
              <Copy aria-hidden="true" className="h-5 w-5 shrink-0 text-maroon" />
              <span>
                <span className="block font-medium">
                  {t("Order Receipt (PDF)", "ऑर्डर रसीद (PDF)")}
                </span>
                <span className="block text-xs text-ink-soft">
                  {t("A simple text summary", "सीधा-सादा सारांश")}
                </span>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Full-screen booking details — a branded invoice preview plus actions:
 * download, share (a self-contained invoice link, openable on WhatsApp) and,
 * while the event is more than EDIT_LOCK_DAYS away, in-place editing.
 */
function BookingDetailsModal({
  booking,
  onClose,
}: {
  booking: StoredBooking;
  onClose: () => void;
}) {
  const { t, lang } = useLang();
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const { editable, reason } = editability(booking);
  const invoice = useMemo(() => bookingInvoice(booking), [booking]);

  // Close on Escape and lock background scroll while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const shareUrl = invoiceShareUrl(invoice);
  const unit = orderUnit(booking.occasion, bookingKind(booking));
  const balance =
    booking.status === "Cancelled" ? 0 : Math.max(0, booking.amount - booking.paid);
  const waMessage =
    `${t("Here's my Bhojpatra invoice", "यह मेरा भोजपत्र इनवॉइस है")} — ${booking.occasion} (${booking.id})\n` +
    `${t("Date", "तिथि")}: ${booking.date} · ${booking.guests} ${t(unit.count.en.toLowerCase(), unit.count.hi)}\n` +
    (booking.guests > 0 && unit.perUnit
      ? `${t(unit.per.en, unit.per.hi)}: ≈ ${money(perPlateCost(booking.amount, booking.guests))} · ${t("Total", "कुल")}: ${money(booking.amount)}`
      : `${t("Total", "कुल")}: ${money(booking.amount)}`) +
    (balance > 0 ? ` · ${t("Balance", "बकाया")}: ${money(balance)}` : "") +
    `\n${t("View & download", "देखें और डाउनलोड करें")}: ${shareUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the WhatsApp button still works */
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(0,0,0,0.55)] p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t("Booking details", "बुकिंग विवरण")}
      onClick={onClose}
    >
      <div
        className="relative my-4 w-full max-w-2xl rounded-card bg-white shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 rounded-t-card border-b border-cream-3 bg-white px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display truncate text-xl font-semibold text-ink">
                {t(
                  booking.occasion,
                  OCCASION_HI[booking.occasion] ?? booking.occasion,
                )}
              </h2>
              <StatusBadge status={booking.status} />
            </div>
            <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-ink-soft">
              {t("Booking ID", "बुकिंग आईडी")}: {booking.id}
            </p>
            {booking.paymentRef && (
              <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-ink-soft">
                {t("Payment ref", "पेमेंट रेफ़")}: {booking.paymentRef}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "बंद करें")}
            className="shrink-0 rounded-full border border-cream-3 px-3 py-1.5 text-sm font-semibold text-ink-soft transition hover:bg-cream-2"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-5 sm:px-7 sm:py-6">
          {editing ? (
            <EditBookingForm
              booking={booking}
              onDone={() => setEditing(false)}
            />
          ) : (
            <>
              <InvoicePreview data={invoice} />

              {booking.note && (
                <div className="mt-5 rounded-xl border border-cream-3 bg-cream/40 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-maroon">
                    {t("Special Requests", "विशेष अनुरोध")}
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-ink">
                    {booking.note}
                  </p>
                </div>
              )}

              {/* Editability note */}
              <p className="mt-4 text-xs text-ink-soft">
                {editable
                  ? t(
                      `You can edit this booking until ${EDIT_LOCK_DAYS} days before the event.`,
                      `आप इस बुकिंग को इवेंट से ${EDIT_LOCK_DAYS} दिन पहले तक संपादित कर सकते हैं।`,
                    )
                  : reason
                    ? lang === "hi"
                      ? reason.hi
                      : reason.en
                    : ""}
              </p>
            </>
          )}
        </div>

        {/* Footer actions */}
        {!editing && (
          <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-3 rounded-b-card border-t border-cream-3 bg-white px-5 py-4 sm:px-7">
            <DownloadMenu booking={booking} variant="solid" />
            <Button
              variant="secondary"
              href={waHref}
              target="_blank"
              rel="noreferrer"
              leftIcon={<WhatsApp aria-hidden="true" className="h-4 w-4" />}
              className="shrink-0"
            >
              {t("Share on WhatsApp", "व्हाट्सएप पर साझा करें")}
            </Button>
            <Button variant="secondary" onClick={copyLink} className="shrink-0">
              {copied ? t("Link copied ✓", "लिंक कॉपी ✓") : t("Copy link", "लिंक कॉपी करें")}
            </Button>
            <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
              {editable && (
                <Button variant="secondary" onClick={() => setEditing(true)} className="shrink-0">
                  {t("Edit Booking", "बुकिंग संपादित करें")}
                </Button>
              )}
              {(booking.status === "Pending" ||
                booking.status === "Confirmed") && (
                <PayBalanceButton booking={booking} />
              )}
              {(booking.status === "Pending" ||
                booking.status === "Confirmed") && (
                <CancelBookingButton booking={booking} />
              )}
              <CompleteToggle booking={booking} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * In-place editor for the logistics fields a customer can still change while
 * the event is more than EDIT_LOCK_DAYS away. Pricing isn't recomputed here —
 * changes to date / venue / guest count are confirmed (and re-quoted, if
 * needed) by the team, which the note makes explicit.
 */
function EditBookingForm({
  booking,
  onDone,
}: {
  booking: StoredBooking;
  onDone: () => void;
}) {
  const { t } = useLang();
  const [note, setNote] = useState(booking.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Only the special-requests note is the customer's to edit — the date,
  // guests, venue and menu were priced (and paid) as booked, so changing them
  // goes through our team (the server refuses them from here).
  const save = async () => {
    setSaving(true);
    setError("");
    const result = await patchMyBooking(booking.id, {
      note: note.trim() || undefined,
    });
    setSaving(false);
    if (!result.ok) {
      setError(
        result.error ??
          t(
            "Couldn't save your note. Please try again.",
            "आपका नोट सहेजा नहीं जा सका। कृपया पुनः प्रयास करें।",
          ),
      );
      return;
    }
    onDone();
  };

  const labelCls =
    "text-[11px] font-semibold uppercase tracking-wide text-maroon";

  return (
    <div>
      <p className={labelCls}>{t("Edit Booking", "बुकिंग संपादित करें")}</p>
      <span className="mt-1 block h-0.5 w-8 rounded bg-maroon" />

      <label className="mt-4 block">
        <span className={labelCls}>
          {t("Special Requests", "विशेष अनुरोध")}
        </span>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder={t(
            "Dietary notes, timing, decor preferences…",
            "आहार संबंधी नोट्स, समय, सजावट प्राथमिकताएँ…",
          )}
          className="mt-1 resize-none"
        />
      </label>

      <p className="mt-3 text-xs text-ink-soft">
        {t(
          "To change the date, venue, menu or guest count, use Get Help — our team will re-quote and update the booking for you.",
          "तिथि, वेन्यू, मेन्यू या मेहमान संख्या बदलने के लिए 'मदद लें' का उपयोग करें — हमारी टीम नया कोट देकर बुकिंग अपडेट करेगी।",
        )}
      </p>

      {error && <p className="mt-2 text-sm font-medium text-maroon">{error}</p>}

      <div className="mt-5 flex flex-wrap gap-3">
        <Button variant="primary" onClick={() => void save()} disabled={saving} className="shrink-0">
          {saving ? t("Saving…", "सहेज रहे हैं…") : t("Save Changes", "बदलाव सहेजें")}
        </Button>
        <Button variant="secondary" onClick={onDone} className="shrink-0">
          {t("Cancel", "रद्द करें")}
        </Button>
      </div>
    </div>
  );
}

/** Read-only 5-star row (matches the home-page testimonial stars). */
function Stars({ rating, label }: { rating: number; label: string }) {
  return (
    <span aria-label={label} className="flex items-center gap-0.5 text-gold">
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={i < rating ? "" : "opacity-25"}
        >
          ★
        </span>
      ))}
    </span>
  );
}

/** A vendor's in-progress rating within the review editor. */
type DraftRating = { rating: number; comment: string };

/**
 * "Rate your experience" — the customer rates each vendor on a completed booking
 * individually (a star row + optional note per vendor). Posts them as a batch to
 * /api/reviews (which publishes to the home-page testimonials feed and feeds the
 * per-vendor rating shown on vendor cards) and mirrors the ratings back onto the
 * stored booking, so the card reflects them and a second submission edits in
 * place.
 */
function ReviewModal({
  booking,
  onClose,
}: {
  booking: StoredBooking;
  onClose: () => void;
}) {
  const { t } = useLang();

  // The vendors on this order, each rated on its own. Prefill from any ratings
  // the customer already left (editing) so their earlier scores show.
  const vendors = useMemo(() => bookingVendors(booking), [booking]);
  const [name, setName] = useState("");
  const [drafts, setDrafts] = useState<Record<string, DraftRating>>(() => {
    const prev = new Map<string, BookingVendorReview>();
    (booking.reviews ?? []).forEach((r) =>
      prev.set(vendorKey({ id: r.vendorId, name: r.vendorName }), r),
    );
    const init: Record<string, DraftRating> = {};
    for (const v of vendors) {
      const p = prev.get(vendorKey(v));
      init[vendorKey(v)] = { rating: p?.rating ?? 0, comment: p?.comment ?? "" };
    }
    return init;
  });
  const [status, setStatus] = useState<"idle" | "submitting">("idle");
  const [error, setError] = useState("");

  const setRating = (key: string, rating: number) =>
    setDrafts((d) => ({ ...d, [key]: { ...d[key], rating } }));
  const setComment = (key: string, comment: string) =>
    setDrafts((d) => ({ ...d, [key]: { ...d[key], comment } }));

  // Close on Escape and lock background scroll while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const submit = async () => {
    if (status === "submitting") return;
    // Only vendors the customer actually gave a star to are submitted.
    const rated = vendors
      .map((v) => ({ v, draft: drafts[vendorKey(v)] }))
      .filter((x) => x.draft && x.draft.rating >= 1);
    if (rated.length === 0) {
      setError(
        t(
          "Please give at least one caterer a star rating.",
          "कृपया कम से कम एक कैटरर को स्टार रेटिंग दें।",
        ),
      );
      return;
    }
    setStatus("submitting");
    setError("");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: booking.id,
          name: name.trim(),
          occasion: booking.occasion,
          city: booking.city,
          reviews: rated.map((x) => ({
            vendorId: x.v.id,
            vendor: x.v.name,
            rating: x.draft.rating,
            comment: x.draft.comment.trim(),
          })),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setStatus("idle");
        setError(
          data?.error ??
            t(
              "Something went wrong. Please try again.",
              "कुछ गड़बड़ हो गई। कृपया पुनः प्रयास करें।",
            ),
        );
        return;
      }
      // Mirror onto the stored booking: the per-vendor ratings for editing, plus
      // a rounded-average summary for the card's star display.
      const createdAt = new Date().toISOString();
      const reviews: BookingVendorReview[] = rated.map((x) => ({
        vendorId: x.v.id,
        vendorName: x.v.name,
        rating: x.draft.rating,
        comment: x.draft.comment.trim(),
        createdAt,
      }));
      const avg = Math.round(
        reviews.reduce((s, r) => s + r.rating, 0) / reviews.length,
      );
      await patchMyBooking(booking.id, {
        reviews,
        review: {
          rating: avg,
          comment: reviews.find((r) => r.comment)?.comment ?? "",
          createdAt,
        },
      });
      onClose();
    } catch {
      setStatus("idle");
      setError(
        t("We couldn't connect — please try again.", "कनेक्ट नहीं हो पाया — कृपया फिर कोशिश करें।"),
      );
    }
  };

  const labelCls =
    "text-[11px] font-semibold uppercase tracking-wide text-maroon";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(0,0,0,0.55)] p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t("Rate your experience", "अपना अनुभव रेट करें")}
      onClick={onClose}
    >
      <div
        className="relative my-4 w-full max-w-lg rounded-card bg-white shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-cream-3 px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <h2 className="font-sans text-xl font-semibold text-ink">
              {t("Rate your experience", "अपना अनुभव रेट करें")}
            </h2>
            <p className="mt-0.5 truncate text-sm text-ink-soft">
              {vendors.length > 1
                ? t(
                    `Rate each of your ${vendors.length} caterers`,
                    `अपने ${vendors.length} कैटरर को रेट करें`,
                  )
                : `${booking.vendor} · ${booking.occasion}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "बंद करें")}
            className="shrink-0 rounded-full border border-cream-3 px-3 py-1.5 text-sm font-semibold text-ink-soft transition hover:bg-cream-2"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-5 sm:px-7 sm:py-6">
          {/* One rating block per vendor. */}
          <div className="flex flex-col gap-4">
            {vendors.map((v) => {
              const key = vendorKey(v);
              const draft = drafts[key] ?? { rating: 0, comment: "" };
              return (
                <div
                  key={key}
                  className="rounded-xl border border-cream-3 bg-cream-2/40 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-sans text-sm font-semibold text-ink">
                      {v.name}
                    </p>
                    <StarInput
                      value={draft.rating}
                      onChange={(n) => setRating(key, n)}
                      label={(n) =>
                        t(
                          `${n} out of 5 stars for ${v.name}`,
                          `${v.name} के लिए 5 में से ${n} स्टार`,
                        )
                      }
                    />
                  </div>
                  <Textarea
                    value={draft.comment}
                    onChange={(e) => setComment(key, e.target.value)}
                    rows={2}
                    maxLength={600}
                    placeholder={t(
                      "Add a note (optional)",
                      "एक नोट जोड़ें (वैकल्पिक)",
                    )}
                    className="mt-1 resize-none"
                  />
                </div>
              );
            })}
          </div>

          <label className="mt-5 block">
            <span className={labelCls}>{t("Your name", "आपका नाम")}</span>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("e.g. Priya S.", "उदा. प्रिया एस.")}
              className="mt-1"
            />
          </label>

          <p className="mt-2 text-xs text-ink-soft">
            {t(
              "Your reviews may appear publicly on our home page and on caterer pages.",
              "आपकी समीक्षाएँ हमारे होम पेज और कैटरर पेजों पर सार्वजनिक रूप से दिख सकती हैं।",
            )}
          </p>

          {error && (
            <p className="mt-3 text-sm font-medium text-maroon">{error}</p>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              variant="primary"
              onClick={submit}
              disabled={status === "submitting"}
              className="shrink-0"
            >
              {status === "submitting"
                ? t("Sending…", "भेजी जा रही है…")
                : t("Share your review", "अपनी समीक्षा भेजें")}
            </Button>
            <Button variant="secondary" onClick={onClose} className="shrink-0">
              {t("Cancel", "रद्द करें")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
