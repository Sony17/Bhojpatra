"use client";

/* ─── Book a vendor's service on its own ────────────────────────────────
 * `/book/service?vendor=<id>` — a vendor's own Event Essentials (crew, setup,
 * décor, tent & rentals…) booked without a stall or feast beside it. Three
 * short screens built from the same shared booking parts as the stall and
 * feast wizards:
 *
 *   1. Your event — the shared EventBar (occasion, date on the vendor's own
 *      calendar and notice, session, city, guests) + the venue address.
 *   2. Review — the per-guest price for the guest band, × guests, ONE GST
 *      line at the vendor's rate, the total and the 10% advance.
 *   3. Pay — the shared CheckoutPanel (contact, venue, PaymentBox with
 *      Razorpay + UPI ID / QR + pay-later), then StepDone.
 *
 * Priced only on a guest band the vendor priced (`quoteService`); a
 * head-count with no band falls back to the enquiry ("Ask a question"). The
 * server re-prices the very same way (`POST /api/bookings`, kind "service").
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { useSessionStatus, refreshSession } from "@/lib/session";
import { isValidEmail } from "@/lib/validate";
import { BackLink, Button, Card, Field, Input, useErrorDialog, useToast } from "@/components/ui";
import LoginGate from "@/components/auth/LoginGate";
import EventBar, { type EventField } from "@/components/booking/shared/EventBar";
import CheckoutPanel from "@/components/booking/shared/CheckoutPanel";
import StepDone from "@/components/booking/shared/StepDone";
import {
  unavailableText,
  useVendorAvailability,
} from "@/components/booking/VendorAvailability";
import {
  availabilityFor,
  takenMeals,
  unavailableDates,
} from "@/lib/vendorAvailability";
import {
  quoteService,
  serviceBandFor,
  serviceGuestBounds,
  SERVICE_ORDER_KIND,
  type ServiceVendorBrief,
} from "@/lib/orderPricing";
import { tierRangeLabel } from "@/lib/servicePricing";
import { VENDOR_ESSENTIAL_SERVICE_ID } from "@/lib/vendorListingRules";
import { serviceEnquiryHref } from "@/lib/vendorStorefront";
import { serviceOrderName } from "@/lib/orderUnit";
import {
  ADVANCE_RATE,
  MAX_GUESTS,
  bookingRef,
  daysUntil,
  formatEventDate,
  gstLabel,
  isoAfterDays,
} from "@/lib/bookingPricing";
import { bookingSaltFor, getBookingSalt, rotateBookingSalt } from "@/lib/bookingSalt";
import { cities, servingTimeLabel } from "@/lib/data";
import { useLocations, OTHER_LOCATION_ID } from "@/lib/locations";
import { useOccasions, OTHER_OCCASION_ID, type OccasionOption } from "@/lib/occasions";
import { inr, money } from "@/lib/money";
import { ORDER_PAYMENT_LABELS, type OrderPaymentMethod } from "@/lib/orderPayment";
import { downloadInvoice, type InvoiceData } from "@/lib/invoice";
import {
  availabilityLoadFailureSpec,
  bookingFailureSpec,
  networkFailure,
  statusCheckFailureSpec,
  type FailureInfo,
} from "@/lib/failureDialogs";
import type { ErrorDialogSpec } from "@/components/ui/ErrorDialog";
import type { SellerDetails } from "@/lib/sellerDetails";

type City = (typeof cities)[number];
type Step = "details" | "review" | "pay";

const WHATSAPP = "919918359017";
const TOAST_MS = 3000;

export default function ServiceBookingWizard({
  vendorId,
  vendor,
  seller,
  initialCity = "",
  initialLoc = "",
  initialOccasion = "",
  initialDate = "",
  initialGuests,
}: {
  vendorId: string;
  /** The vendor as the server prices them; null when they aren't public. */
  vendor: ServiceVendorBrief | null;
  seller?: SellerDetails;
  initialCity?: string;
  initialLoc?: string;
  /** Carried in from a booking bar (`?occasion=&date=&guests=`). */
  initialOccasion?: string;
  initialDate?: string;
  initialGuests?: number;
}) {
  const { t, lang } = useLang();
  const { toast } = useToast();
  const { showError } = useErrorDialog();
  const sessionStatus = useSessionStatus();
  const occasionList = useOccasions();
  const locations = useLocations();

  const table = useMemo(() => vendor?.table ?? [], [vendor]);
  const bounds = serviceGuestBounds(table);
  const paxMin = Math.max(bounds?.[0] ?? 1, vendor?.minPax ?? 0);
  const paxMax = bounds?.[1] ?? MAX_GUESTS;

  const [step, setStep] = useState<Step>("details");
  const [occasionId, setOccasionId] = useState(initialOccasion);
  const [customOccasion, setCustomOccasion] = useState("");
  const [eventDate, setEventDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : "");
  const [mealTime, setMealTime] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [guests, setGuests] = useState(() =>
    Math.min(paxMax, Math.max(paxMin, Math.round(initialGuests ?? 100) || 100)),
  );
  const [cityId, setCityId] = useState(() => {
    if (initialCity && cities.some((c) => c.id === initialCity)) return initialCity;
    const byName = cities.find((c) => c.name.toLowerCase() === (initialLoc || vendor?.city || "").toLowerCase());
    if (byName) return byName.id;
    return initialLoc ? OTHER_LOCATION_ID : "";
  });
  const [customCity, setCustomCity] = useState(() =>
    initialLoc && !cities.some((c) => c.name.toLowerCase() === initialLoc.toLowerCase()) ? initialLoc : "",
  );
  const [venue, setVenue] = useState("");
  const [briefFocus, setBriefFocus] = useState<{ field: EventField; nonce: number } | null>(null);

  // Contact: what the guest typed, else what we already hold (the account's
  // name / email, the last booking's phone) — derived, never copied in.
  const [nameInput, setCustomerName] = useState<string | null>(null);
  const [phoneInput, setCustomerPhone] = useState<string | null>(null);
  const [emailInput, setCustomerEmail] = useState<string | null>(null);
  const [lastBookingPhone, setLastBookingPhone] = useState("");
  const customerName = nameInput ?? sessionStatus?.name ?? "";
  const customerEmail = emailInput ?? sessionStatus?.email ?? "";
  const customerPhone = phoneInput ?? lastBookingPhone;
  const [payMethod, setPayMethod] = useState<OrderPaymentMethod>("UPI");
  const [emiCount, setEmiCount] = useState(1);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentVerifying, setPaymentVerifying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [orderStatus, setOrderStatus] = useState<"Pending" | "Confirmed">("Pending");
  const [statusAttention, setStatusAttention] = useState<ErrorDialogSpec | undefined>();

  // One booking id per visit, tied to the signed-in account (lib/bookingSalt)
  // and frozen the moment the order is sent — a payment is bound to it.
  const owner = sessionStatus?.email ?? "";
  const liveSalt = useMemo(() => (owner ? bookingSaltFor(owner) : getBookingSalt()), [owner]);
  const [frozenSalt, setFrozenSalt] = useState<string | null>(null);
  const bookingSalt = frozenSalt ?? liveSalt;
  const bookingId = bookingRef(bookingSalt, `service:${vendor?.id ?? vendorId}`);

  useEffect(() => {
    if (!sessionStatus) return;
    let active = true;
    fetch("/api/bookings/mine")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { orders?: { phone?: string }[] } | null) => {
        const phone = (data?.orders ?? []).find((o) => o.phone?.trim())?.phone?.trim();
        if (active && phone) setLastBookingPhone(phone);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [sessionStatus]);
  const knownContact = useMemo(
    () => ({ name: sessionStatus?.name ?? "", email: sessionStatus?.email ?? "", phone: lastBookingPhone }),
    [sessionStatus, lastBookingPhone],
  );

  const resolveOccasion = (id: string): OccasionOption | undefined => {
    if (!id) return undefined;
    if (id === OTHER_OCCASION_ID) {
      const name = customOccasion.trim();
      return name ? { id, name, nameHi: name } : undefined;
    }
    return occasionList.find((o) => o.id === id);
  };
  const resolveCity = (id: string): City | undefined => {
    if (!id) return undefined;
    if (id === OTHER_LOCATION_ID) {
      const name = customCity.trim();
      return name ? { id, name, nameHi: name } : undefined;
    }
    return locations.find((c) => c.id === id) ?? cities.find((c) => c.id === id);
  };

  /* ─── Price ──────────────────────────────────────────────────────────── */
  const quote = vendor ? quoteService({ table, guests, gstRate: vendor.gstRate }) : null;
  const band = serviceBandFor(table, guests);
  const grandTotal = quote ? Math.round(quote.grandTotal) : 0;
  const advance = Math.round(grandTotal * ADVANCE_RATE);
  const serviceName = vendor ? serviceOrderName(vendor.business) : "";

  /* ─── Calendar + notice ──────────────────────────────────────────────── */
  const [availabilityNonce, setAvailabilityNonce] = useState(0);
  const { av, failed: avFailed, retry: retryAv } = useVendorAvailability(
    vendor?.id,
    availabilityNonce,
    bookingId,
  );
  useEffect(() => {
    if (!avFailed || !vendor) return;
    showError(availabilityLoadFailureSpec({ t, retry: () => retryAv() }));
  }, [avFailed, vendor, retryAv, showError, t]);
  const offDates = useMemo(() => av?.blocked ?? [], [av]);
  const bookedDates = useMemo(
    () => unavailableDates(av).filter((d) => !offDates.includes(d)),
    [av, offDates],
  );
  const slotReason = availabilityFor(av, eventDate, mealTime);
  const availabilityWarning =
    slotReason && vendor
      ? unavailableText(t, slotReason, vendor.business, eventDate, slotReason === "slot" ? takenMeals(av, eventDate) : [])
      : "";
  const noticeDays = vendor?.noticeDays ?? 0;
  const daysToEvent = daysUntil(eventDate);
  const leadWarning =
    vendor && daysToEvent !== null && daysToEvent < noticeDays
      ? t(
          `${vendor.business} needs ${noticeDays} ${noticeDays === 1 ? "day's" : "days'"} notice. Pick a date on or after ${formatEventDate(isoAfterDays(noticeDays))}.`,
          `${vendor.business} को ${noticeDays} दिन पहले बताना ज़रूरी है। ${formatEventDate(isoAfterDays(noticeDays))} या उसके बाद की तारीख़ चुनें।`,
        )
      : "";

  /* ─── What still stops the order ─────────────────────────────────────── */
  const occasionMissing =
    !occasionId || (occasionId === OTHER_OCCASION_ID && !customOccasion.trim());
  const cityMissing = !cityId || (cityId === OTHER_LOCATION_ID && !customCity.trim());
  const detailsProblem = (): { field?: EventField; message: string } | null => {
    if (occasionMissing) return { field: "occasion", message: t("Please pick the occasion.", "कृपया अवसर चुनें।") };
    if (!eventDate) return { field: "date", message: t("Please pick the event date.", "कृपया इवेंट की तारीख़ चुनें।") };
    if (leadWarning) return { field: "date", message: leadWarning };
    if (availabilityWarning) return { field: "date", message: availabilityWarning };
    if (cityMissing) return { field: "city", message: t("Please pick the city.", "कृपया शहर चुनें।") };
    if (!quote)
      return {
        field: "guests",
        message: t(
          `${vendor?.business ?? "This vendor"} hasn't priced this service for ${inr.format(guests)} guests.`,
          `${vendor?.business ?? "इस वेंडर"} ने ${inr.format(guests)} मेहमानों के लिए इस सेवा की कीमत तय नहीं की है।`,
        ),
      };
    if (!venue.trim())
      return { message: t("Please add the venue address.", "कृपया वेन्यू का पता जोड़ें।") };
    return null;
  };
  const orderProblem = (): string => {
    const d = detailsProblem();
    if (d) return d.message;
    if (!customerName.trim()) return t("Please enter your name.", "कृपया अपना नाम दर्ज करें।");
    if (customerPhone.replace(/\D/g, "").length < 10)
      return t("Please enter a valid phone number.", "कृपया सही फ़ोन नंबर दर्ज करें।");
    if (!isValidEmail(customerEmail))
      return t("Please enter a valid email address.", "कृपया सही ईमेल पता दर्ज करें।");
    return "";
  };

  const goStep = (next: Step) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const focusBrief = useCallback((field: EventField) => {
    setBriefFocus((prev) => ({ field, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  /* ─── Receipt / invoice / WhatsApp ───────────────────────────────────── */
  const occName = resolveOccasion(occasionId)?.name ?? "Event";
  const cityName = resolveCity(cityId)?.name ?? "—";
  const serving = servingTimeLabel(mealTime, eventTime);
  const buildInvoice = (paid: number = paidAmount): InvoiceData => ({
    id: bookingId,
    dateLabel: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
    customerName: customerName.trim() || undefined,
    customerPhone: customerPhone.trim() || undefined,
    customerEmail: customerEmail.trim() || undefined,
    occasion: occName,
    eventDate: eventDate ? formatEventDate(eventDate) : "-",
    servingTime: serving || undefined,
    city: cityName,
    venue: venue.trim() || "-",
    guests,
    packageName: serviceName,
    kind: SERVICE_ORDER_KIND,
    lines: quote
      ? [{ label: `${serviceName} (${money(quote.perGuest)}/guest × ${guests})`, amount: quote.serviceTotal }]
      : [],
    menu: vendor?.includes.length ? [{ heading: "Includes", items: vendor.includes.join(", ") }] : [],
    subtotal: quote?.serviceTotal ?? 0,
    addOnsTotal: 0,
    discount: 0,
    gst: quote?.gst ?? 0,
    gstLabel: gstLabel(vendor?.gstRate ?? 18),
    grandTotal,
    paid,
  });
  const summaryText = (): string =>
    `Bhojpatra Service Booking (${bookingId})\n` +
    (customerName.trim() ? `Name: ${customerName.trim()}\n` : "") +
    (customerPhone.trim() ? `Phone: ${customerPhone.trim()}\n` : "") +
    `Service: ${serviceName}\n` +
    `Occasion: ${occName}\n` +
    `Date: ${eventDate ? formatEventDate(eventDate) : "-"}\n` +
    (serving ? `Session: ${serving}\n` : "") +
    `City: ${cityName}\n` +
    `Venue: ${venue.trim() || "-"}\n` +
    `Guests: ${guests}\n` +
    (quote ? `\nPer guest: ${money(quote.perGuest)} × ${guests} guests = ${money(quote.serviceTotal)}\n` : "") +
    (quote ? `${gstLabel(quote.gstRate)}: ${money(quote.gst)}\n` : "") +
    `Grand Total: ${money(grandTotal)}\n` +
    (paidAmount > 0
      ? `Paid: ${money(paidAmount)}\nBalance Due: ${money(Math.max(0, grandTotal - paidAmount))}`
      : `Advance to confirm (10%): ${money(advance)}`) +
    `\nPayment: ${ORDER_PAYMENT_LABELS[payMethod].en}`;
  const whatsappHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(summaryText())}`;
  const enquiryHref = vendor
    ? serviceEnquiryHref(vendor.id, vendor.business)
    : serviceEnquiryHref(vendorId);

  /* ─── Submit ─────────────────────────────────────────────────────────── */
  const placeOrder = async (
    intent: "pay" | "place",
  ): Promise<{ ok: true; status: "Pending" | "Confirmed" } | { ok: false; error: string; info: FailureInfo }> => {
    if (!vendor) return { ok: false, error: "", info: { status: 400 } };
    setFrozenSalt(bookingSalt);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: bookingId,
          intent,
          kind: SERVICE_ORDER_KIND,
          customer: customerName.trim(),
          phone: customerPhone.trim(),
          email: customerEmail.trim(),
          occasion: occName,
          date: formatEventDate(eventDate),
          eventDateISO: eventDate,
          ...(mealTime ? { mealTime } : {}),
          ...(eventTime ? { eventTime } : {}),
          guests,
          vendor: vendor.business,
          city: cityName,
          venue: venue.trim() || undefined,
          amount: grandTotal,
          paymentMethod: payMethod,
          ...(emiCount > 1 ? { emiCount } : {}),
          vendors: [{ id: vendor.id, name: vendor.business }],
          receipt: summaryText(),
          invoice: buildInvoice(0),
          // What the total was built from — the server re-prices it.
          pricing: { vendorId: vendor.id, serviceId: VENDOR_ESSENTIAL_SERVICE_ID },
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        code?: string;
        order?: { status?: string };
      } | null;
      if (!res.ok) {
        if (data?.code === "SLOT_TAKEN") setAvailabilityNonce((n) => n + 1);
        return {
          ok: false,
          error: data?.error ?? t("Couldn't place your booking. Please try again.", "आपकी बुकिंग नहीं हो सकी। कृपया पुनः प्रयास करें।"),
          info: { status: res.status, code: data?.code, message: data?.error },
        };
      }
      return { ok: true, status: data?.order?.status === "Confirmed" ? "Confirmed" : "Pending" };
    } catch {
      return {
        ok: false,
        error: t("Network error. Please check your connection and try again.", "नेटवर्क त्रुटि। कृपया अपना कनेक्शन जाँचें और पुनः प्रयास करें।"),
        info: networkFailure,
      };
    }
  };

  const reportFailure = (info: FailureInfo, intent: "pay" | "place") =>
    showError(
      bookingFailureSpec({
        t,
        info,
        bookingId,
        intent,
        paid: paidAmount > 0 ? { amount: paidAmount, ref: paymentRef || bookingId } : null,
        retry: intent === "place" ? () => void handleConfirm() : undefined,
        editField: (field) => {
          goStep("details");
          focusBrief(field);
        },
        reload: () => window.location.reload(),
        startNew: () => {
          rotateBookingSalt();
          window.location.reload();
        },
        relogin: () => void refreshSession(),
      }),
    );

  const finishOrder = (status: "Pending" | "Confirmed") => {
    setOrderStatus(status);
    setConfirmed(true);
    setConfirming(false);
    rotateBookingSalt();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Right before money is taken: store the order (server-priced, Pending).
  const beforePay = async (): Promise<boolean> => {
    setConfirmError("");
    const problem = orderProblem();
    if (problem) {
      setConfirmError(problem);
      reportFailure({ status: 400, message: problem }, "pay");
      return false;
    }
    const result = await placeOrder("pay");
    if (!result.ok) {
      setConfirmError(result.error);
      reportFailure(result.info, "pay");
      return false;
    }
    return true;
  };

  const afterPaid = async (amount: number, ref: string, verified = true) => {
    setPaymentRef(ref);
    if (verified) setPaidAmount(amount);
    else setPaymentVerifying(true);
    setConfirming(true);
    let status: "Pending" | "Confirmed" = "Pending";
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json().catch(() => null)) as { order?: { status?: string; paid?: number } } | null;
      if (data?.order?.status === "Confirmed") status = "Confirmed";
      if (typeof data?.order?.paid === "number" && data.order.paid > 0) setPaidAmount(data.order.paid);
    } catch {
      setStatusAttention(statusCheckFailureSpec({ t, bookingId, paid: amount, ref, verified }));
    }
    finishOrder(status);
  };

  // Pay-later (Connect), or a retry once a payment is in.
  async function handleConfirm() {
    toast(t("Confirming booking…", "बुकिंग की पुष्टि हो रही है…"), { durationMs: TOAST_MS });
    setConfirmError("");
    const problem = orderProblem();
    if (problem) {
      setConfirmError(problem);
      reportFailure({ status: 400, message: problem }, "place");
      return;
    }
    setConfirming(true);
    const result = await placeOrder("place");
    if (!result.ok) {
      setConfirmError(result.error);
      setConfirming(false);
      reportFailure(result.info, "place");
      return;
    }
    finishOrder(result.status);
  }

  /* ─── Render ─────────────────────────────────────────────────────────── */
  if (!vendor || table.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10">
        <Card padding="lg" className="text-center">
          <h1 className="font-display text-3xl leading-tight text-ink">
            {t("This service can't be booked online", "यह सेवा ऑनलाइन बुक नहीं हो सकती")}
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            {vendor
              ? t(
                  `${vendor.business} quotes this service on request. Send them a question and our team will get you a price.`,
                  `${vendor.business} इस सेवा की कीमत अनुरोध पर बताते हैं। सवाल भेजें, हमारी टीम आपको कीमत बताएगी।`,
                )
              : t("We couldn't find this vendor's service.", "हमें इस वेंडर की सेवा नहीं मिली।")}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button href={enquiryHref}>{t("Ask a question", "सवाल पूछें")}</Button>
            <Button href={vendor ? `/vendors/${vendor.id}` : "/vendors"} variant="secondary">
              {t("Back to vendor", "वेंडर पर वापस")}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (confirmed) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <StepDone
          t={t}
          bookingId={bookingId}
          occasion={resolveOccasion(occasionId)}
          eventDate={eventDate ? formatEventDate(eventDate) : ""}
          city={resolveCity(cityId)}
          venue={venue}
          guests={guests}
          grandTotal={grandTotal}
          paidAmount={paidAmount}
          paymentRef={paymentRef}
          referrerName=""
          onDownload={() => downloadInvoice(buildInvoice())}
          whatsappHref={whatsappHref}
          status={orderStatus}
          verifying={paymentVerifying}
          attention={statusAttention}
        />
      </div>
    );
  }

  const stepIndex = step === "details" ? 1 : step === "review" ? 2 : 3;
  const problem = detailsProblem();

  // The per-guest rate leads; the total is the secondary line.
  const priceLead = quote ? (
    <p className="text-ink">
      <span className="text-2xl font-bold text-maroon">{money(quote.perGuest)}</span>
      <span className="text-sm text-ink-soft"> / {t("guest", "मेहमान")}</span>
      <span className="block text-xs text-ink-soft">
        {t(
          `${inr.format(guests)} guests · ${money(grandTotal)} total incl. ${gstLabel(quote.gstRate)}`,
          `${inr.format(guests)} मेहमान · कुल ${money(grandTotal)} (${gstLabel(quote.gstRate, t)} सहित)`,
        )}
      </span>
    </p>
  ) : null;

  const header = (
    <Card padding="sm" className="flex items-start gap-3">
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-cream-2">
        {vendor.image ? (
          <Image src={vendor.image} alt="" fill sizes="64px" unoptimized className="object-cover" />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink/60">
          {t("Book this service", "यह सेवा बुक करें")} · {t(`Step ${stepIndex} of 3`, `चरण ${stepIndex} / 3`)}
        </p>
        <h1 className="font-display text-2xl leading-tight text-ink sm:text-3xl">{serviceName}</h1>
        <p className="text-xs text-ink-soft">
          {t(`By ${vendor.business}`, `${vendor.business} द्वारा`)}
          {vendor.city ? ` · ${vendor.city}` : ""}
        </p>
        {vendor.includes.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {vendor.includes.slice(0, 8).map((it) => (
              <li key={it} className="rounded-full bg-cream-2 px-2.5 py-0.5 text-xs text-ink">
                <span aria-hidden="true" className="font-bold text-maroon">✓ </span>
                {it}
              </li>
            ))}
          </ul>
        )}
        <Link
          href={enquiryHref}
          className="mt-2 inline-block text-xs font-semibold text-maroon underline-offset-2 hover:underline"
        >
          {t("Ask a question instead", "इसके बजाय सवाल पूछें")}
        </Link>
      </div>
    </Card>
  );

  const bandTable = (
    <Card padding="sm">
      <h2 className="text-sm font-semibold text-ink">{t("Price per guest", "प्रति मेहमान कीमत")}</h2>
      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {table.map((b) => {
          const on = band === b;
          return (
            <li
              key={`${b.minGuests}-${b.maxGuests ?? "up"}`}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm ${
                on ? "border-maroon bg-cream/40 font-semibold" : "border-cream-3"
              }`}
            >
              <span className="text-ink">
                {tierRangeLabel(b)} {t("guests", "मेहमान")}
              </span>
              <span className="text-maroon">
                {money(b.price)} / {t("guest", "मेहमान")}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-ink-soft">
        {vendor.gstRate > 0
          ? t(`${gstLabel(vendor.gstRate)} is added on the whole bill.`, `पूरे बिल पर ${gstLabel(vendor.gstRate, t)} जुड़ता है।`)
          : t("No GST on this vendor's bill.", "इस वेंडर के बिल पर जीएसटी नहीं।")}
        {vendor.minPax
          ? " " + t(`Minimum ${vendor.minPax} guests.`, `न्यूनतम ${vendor.minPax} मेहमान।`)
          : ""}
      </p>
    </Card>
  );

  const breakdown = quote ? (
    <Card padding="sm">
      <h2 className="text-sm font-semibold text-ink">{t("Your price", "आपकी कीमत")}</h2>
      <div className="mt-2">{priceLead}</div>
      <dl className="mt-3 space-y-1.5 border-t border-cream-3 pt-3 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">
            {t(
              `${money(quote.perGuest)} × ${inr.format(guests)} guests (${tierRangeLabel(quote.band)} band)`,
              `${money(quote.perGuest)} × ${inr.format(guests)} मेहमान (${tierRangeLabel(quote.band)} बैंड)`,
            )}
          </dt>
          <dd className="font-semibold text-ink">{money(quote.serviceTotal)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">{gstLabel(quote.gstRate, t)}</dt>
          <dd className="font-semibold text-ink">{money(quote.gst)}</dd>
        </div>
        <div className="flex justify-between gap-3 border-t border-cream-3 pt-1.5">
          <dt className="font-semibold text-ink">{t("Total", "कुल")}</dt>
          <dd className="font-bold text-ink">{money(grandTotal)}</dd>
        </div>
        <div className="flex justify-between gap-3 text-maroon">
          <dt className="font-semibold">{t("Pay now to confirm (10% advance)", "पुष्टि के लिए अभी दें (10% एडवांस)")}</dt>
          <dd className="font-bold">{money(advance)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-ink-soft">
        {t(
          "The balance is settled before the event. Or choose “Bhojpatra connects you” at payment and our team will call you.",
          "बाकी राशि इवेंट से पहले दें। या भुगतान पर “भोजपत्र आपसे संपर्क करेगा” चुनें, हमारी टीम आपको कॉल करेगी।",
        )}
      </p>
    </Card>
  ) : null;

  const eventSummary = (
    <Card padding="sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">{t("Your event", "आपका इवेंट")}</h2>
        <button
          type="button"
          onClick={() => goStep("details")}
          className="text-xs font-semibold text-maroon underline-offset-2 hover:underline"
        >
          {t("Edit", "बदलें")}
        </button>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
        {(
          [
            [t("Occasion", "अवसर"), lang === "hi" ? (resolveOccasion(occasionId)?.nameHi ?? occName) : occName],
            [t("Date", "तारीख"), eventDate ? formatEventDate(eventDate) : "—"],
            [t("Session", "सत्र"), serving || t("Any time", "कोई भी समय")],
            [t("Guests", "मेहमान"), inr.format(guests)],
            [t("City", "शहर"), cityName],
            [t("Venue", "वेन्यू"), venue.trim() || "—"],
          ] as [string, string][]
        ).map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] text-ink-soft">{k}</dt>
            <dd className="truncate text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-4 sm:px-6">
      {step === "details" ? (
        <BackLink href={`/vendors/${vendor.id}`} label={t(`Back to ${vendor.business}`, `${vendor.business} पर वापस`)} className="mb-2" />
      ) : (
        <BackLink
          onClick={() => goStep(step === "pay" ? "review" : "details")}
          label={step === "pay" ? t("Back to review", "समीक्षा पर वापस") : t("Back to your event", "इवेंट पर वापस")}
          className="mb-2"
        />
      )}
      {header}

      {step === "details" && (
        <>
          <EventBar
            lang={lang}
            t={t}
            occasionId={occasionId}
            setOccasionId={setOccasionId}
            customOccasion={customOccasion}
            setCustomOccasion={setCustomOccasion}
            occasionList={occasionList}
            eventDate={eventDate}
            setEventDate={setEventDate}
            mealTime={mealTime}
            setMealTime={setMealTime}
            eventTime={eventTime}
            setEventTime={setEventTime}
            foodPreference=""
            setFoodPreference={() => {}}
            nonVegGuests={null}
            setNonVegMix={() => {}}
            cityId={cityId}
            setCityId={setCityId}
            customCity={customCity}
            setCustomCity={setCustomCity}
            locations={locations}
            guests={guests}
            setGuests={setGuests}
            paxMin={paxMin}
            paxMax={paxMax}
            leadWarning={leadWarning}
            bookedDates={bookedDates}
            offDates={offDates}
            takenMeals={eventDate ? takenMeals(av, eventDate) : []}
            availabilityWarning={availabilityWarning}
            showFood={false}
            mealLabel={t("Session", "सत्र")}
            chipSummary
            focusRequest={briefFocus}
          />

          <Card padding="sm" className="mt-3">
            <Field
              label={t("Venue address", "वेन्यू का पता")}
              required
              hint={t(
                "Where the crew should set up — hall / lawn name and area.",
                "टीम कहाँ सेटअप करे — हॉल / लॉन का नाम और इलाका।",
              )}
            >
              <Input
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder={t("e.g. Grand Palace Lawn, Gomti Nagar", "उदा. ग्रैंड पैलेस लॉन, गोमती नगर")}
                autoComplete="street-address"
              />
            </Field>
          </Card>

          <div className="mt-3">{bandTable}</div>

          {!quote ? (
            <Card padding="sm" className="mt-3 border-maroon">
              <p className="text-sm font-semibold text-maroon">
                {t(
                  `${vendor.business} hasn't priced this service for ${inr.format(guests)} guests.`,
                  `${vendor.business} ने ${inr.format(guests)} मेहमानों के लिए इस सेवा की कीमत तय नहीं की है।`,
                )}
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                {t(
                  "Change the guest count to one of the bands above, or ask them for a quote.",
                  "मेहमानों की संख्या ऊपर दिए किसी बैंड में बदलें, या उनसे कीमत पूछें।",
                )}
              </p>
              <Button href={enquiryHref} variant="secondary" size="sm" className="mt-3">
                {t("Ask a question", "सवाल पूछें")}
              </Button>
            </Card>
          ) : (
            <Card padding="sm" className="mt-3 flex flex-wrap items-center justify-between gap-3">
              {priceLead}
              <div className="flex flex-col items-end gap-1">
                <Button
                  size="lg"
                  onClick={() => {
                    const p = detailsProblem();
                    if (p) {
                      if (p.field) focusBrief(p.field);
                      toast(p.message, { durationMs: TOAST_MS });
                      return;
                    }
                    goStep("review");
                  }}
                >
                  {t("Review booking", "बुकिंग देखें")} →
                </Button>
                {problem && <p className="max-w-xs text-right text-xs text-maroon">{problem.message}</p>}
              </div>
            </Card>
          )}
        </>
      )}

      {step === "review" && (
        <div className="mt-3 grid gap-3">
          {eventSummary}
          {breakdown}
          {problem && (
            <p role="alert" className="text-sm font-medium text-maroon">
              {problem.message}
            </p>
          )}
          <Button
            size="lg"
            fullWidth
            disabled={Boolean(problem)}
            onClick={() => {
              // Signed out, "pay" shows the login gate — no payment toast over it.
              if (sessionStatus) {
                toast(t("Proceeding to payment…", "भुगतान की ओर बढ़ रहे हैं…"), { durationMs: TOAST_MS });
              }
              goStep("pay");
            }}
          >
            {t("Proceed to payment", "भुगतान के लिए आगे बढ़ें")} →
          </Button>
          <Link
            href={enquiryHref}
            className="text-center text-sm font-semibold text-maroon underline-offset-2 hover:underline"
          >
            {t("Have a question first? Ask the vendor", "पहले कोई सवाल है? वेंडर से पूछें")}
          </Link>
        </div>
      )}

      {step === "pay" && sessionStatus === null && (
        <div className="mt-3">
          <LoginGate onBack={() => goStep("review")} />
        </div>
      )}
      {step === "pay" && sessionStatus === undefined && (
        <p className="mt-3 text-sm text-ink-soft">{t("Loading…", "लोड हो रहा है…")}</p>
      )}
      {step === "pay" && sessionStatus && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleConfirm();
          }}
        >
          <CheckoutPanel
            manualWithGateway
            t={t}
            venue={venue}
            setVenue={setVenue}
            venueFee={0}
            guests={guests}
            eventDate={eventDate}
            couponInput=""
            setCouponInput={() => {}}
            applyCoupon={() => {}}
            applyCouponCode={() => {}}
            removeCoupon={() => {}}
            preDiscount={0}
            appliedCoupon={null}
            couponError=""
            couponDiscount={0}
            referralCode=""
            setReferralCode={() => {}}
            referrerName=""
            selfReferral={false}
            referralDiscount={0}
            referralPercent={0}
            customerName={customerName}
            setCustomerName={setCustomerName}
            customerPhone={customerPhone}
            setCustomerPhone={setCustomerPhone}
            customerEmail={customerEmail}
            setCustomerEmail={setCustomerEmail}
            knownContact={knownContact}
            bookingId={bookingId}
            grandTotal={grandTotal}
            paidAmount={paidAmount}
            payMethod={payMethod}
            setPayMethod={setPayMethod}
            emiCount={emiCount}
            setEmiCount={setEmiCount}
            onPaid={(amount, ref, verified) => void afterPaid(amount, ref, verified)}
            onBeforePay={beforePay}
            couponList={[]}
            confirming={confirming}
            confirmError={confirmError}
            whatsappHref={whatsappHref}
            blocker={orderProblem()}
            stage="pay"
            paySummary={
              <Card padding="sm" className="flex h-full flex-col justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                    {t("Booking", "बुकिंग")}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">{serviceName}</p>
                  <p className="text-xs text-ink-soft">
                    {eventDate ? formatEventDate(eventDate) : ""} · {inr.format(guests)} {t("guests", "मेहमान")}
                  </p>
                </div>
                {quote && (
                  <p className="mt-2 text-ink">
                    <span className="text-lg font-bold text-maroon">{money(quote.perGuest)}</span>
                    <span className="text-xs text-ink-soft"> / {t("guest", "मेहमान")}</span>
                    <span className="block text-xs text-ink-soft">
                      {t(`Total ${money(grandTotal)}`, `कुल ${money(grandTotal)}`)}
                    </span>
                  </p>
                )}
              </Card>
            }
            sellers={seller ? [seller] : []}
          />
        </form>
      )}
    </div>
  );
}
