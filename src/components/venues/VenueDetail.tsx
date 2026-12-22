"use client";

/**
 * Venue detail + booking — the compact, app-style redesign from
 * `docs/handoff_venue` (Main.dc.html + Book.dc.html), rebuilt on the brand
 * tokens (four colours, Open Sans UI, Ananda Neptouch display name).
 *
 * One route, two screens sharing one state so "Edit" on the booking screen
 * returns with every space still ticked:
 *   1. Venue  — hero, quick facts, sticky section tabs, Swiggy-style space rows
 *               (ADD / ADDED ✓, a − n + stepper for rooms), cross-sell, about,
 *               reviews, talk-first, and a sticky "Book now" cart bar.
 *   2. Book   — Details (date, guests, occasion chips, name, +91 phone) and a
 *               Zomato-style bill → Pay & confirm (login gate, UPI / QR / pay
 *               later, order save) → Done. Mirrored in the URL as `?book=1` so
 *               the browser back button steps back to the venue screen.
 */

import { LineIcon } from "@/components/glyphs";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { useSessionStatus } from "@/lib/session";
import LoginGate from "@/components/auth/LoginGate";
import { occasions } from "@/lib/data";
import {
  cachedVenue,
  compactRupees,
  fetchVenueById,
  venueCityName,
  venueDescription,
  venueGuestRange,
  venueImages,
  venueSpaceOptions,
  venueQuote,
  venueTypeLabel,
  venueTypesLabel,
  spaceName,
  VENUE_GST_RATE,
  VENUE_ADVANCE_RATE,
  type BookableVenue,
  type VenueSpaceKey,
  type VenueSpaceOption,
} from "@/lib/venues";
import { WHATSAPP_NUMBER } from "@/lib/referral";
import { normalisePaymentSettings } from "@/lib/paymentSettingsClient";
import DatePicker from "@/components/DatePicker";
import { downloadInvoice, type InvoiceData } from "@/lib/invoice";
import {
  buildUpiUri,
  upiTxnRef,
  isValidTxnId,
  normalizeTxnId,
  DEFAULT_MERCHANT,
  type UpiPayeeConfig,
} from "@/lib/upi";
import {
  ORDER_PAYMENT_METHODS,
  ORDER_PAYMENT_LABELS,
  ORDER_PAYMENT_HINTS,
  isOnlineMethod,
  type OrderPaymentMethod,
} from "@/lib/orderPayment";
import { useVendorRatings, statFor } from "@/lib/vendorRatings";
import VenueReviews from "@/components/venues/VenueReviews";
import VenueDetailSkeleton from "@/components/venues/VenueDetailSkeleton";
import WhatsAppShareButton from "@/components/WhatsAppShareButton";
import { Button, Container, Input, cn } from "@/components/ui";
import { controlClass } from "@/components/ui/Input";
import WishlistButton from "@/components/ui/WishlistButton";
import { money } from "@/lib/money";
import { bookingRef } from "@/lib/bookingPricing";
import { getBookingSalt, rotateBookingSalt } from "@/lib/bookingSalt";
import { useBookingBarDock } from "@/lib/bookingBar";
import { useHideMobileFooter, useHideMobileTabBar } from "@/lib/mobileChrome";
import { RazorpayCheckoutError, startRazorpayCheckout } from "@/lib/razorpayCheckout";

type T = (en: string, hi: string) => string;

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** `YYYY-MM-DD` → "12 Dec 2026" (matches the My Bookings list style). */
function formatEventDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr || "—";
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
}

/** BHJ- booking id from this browser's booking salt + the venue, date, guests
 *  and spaces booked. The spaces are part of the seed so booking the hall and
 *  then the lawn for the same date lands as two orders, not one overwrite; the
 *  salt keeps two customers booking the same thing from sharing an id. */
function venueBookingId(
  salt: string,
  venueId: string,
  eventDate: string,
  guests: number,
  spaceIds: string[],
  roomCount: number,
): string {
  const seed = `${venueId}|${eventDate}|${guests}|${[...spaceIds].sort().join(",")}|${roomCount}`;
  return bookingRef(salt, seed);
}

/** Local calendar date → `YYYY-MM-DD` (never UTC — `toISOString` shifts days). */
function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function todayISO(): string {
  return isoOf(new Date());
}

/** One-line pitch per space kind, under its name in the space rows. */
const SPACE_BLURB: Record<VenueSpaceKey, { en: string; hi: string }> = {
  banquet: {
    en: "Indoor hall for weddings, receptions & parties",
    hi: "शादी, रिसेप्शन और पार्टियों के लिए इनडोर हॉल",
  },
  lawn: {
    en: "Open-air lawn for big gatherings & mandaps",
    hi: "बड़े आयोजनों और मंडप के लिए खुला लॉन",
  },
  terrace: {
    en: "Rooftop for sangeet, cocktails & sundowners",
    hi: "संगीत, कॉकटेल और शाम की पार्टी के लिए छत",
  },
  conference: {
    en: "AC hall for meetings, seminars & launches",
    hi: "मीटिंग, सेमिनार और लॉन्च के लिए एसी हॉल",
  },
  rooms: {
    en: "Stay for your family & outstation guests",
    hi: "परिवार और बाहर से आए मेहमानों के ठहरने के लिए",
  },
};

/** Short tile label per space kind ("Hall + 9 rooms"). */
const SPACE_SHORT: Record<VenueSpaceKey, { en: string; hi: string }> = {
  banquet: { en: "Hall", hi: "हॉल" },
  lawn: { en: "Lawn", hi: "लॉन" },
  terrace: { en: "Terrace", hi: "छत" },
  conference: { en: "Conf. hall", hi: "कॉन्फ़्रेंस हॉल" },
  rooms: { en: "Rooms", hi: "कमरे" },
};

/** Occasion chips on the booking screen → the catalogue occasion id. */
const OCCASION_CHIPS: { id: string; en: string; hi: string }[] = [
  { id: "wedding", en: "Wedding", hi: "शादी" },
  { id: "reception", en: "Reception", hi: "रिसेप्शन" },
  { id: "engagement", en: "Engagement", hi: "सगाई" },
  { id: "birthday", en: "Birthday", hi: "बर्थडे" },
  { id: "corporate", en: "Corporate", hi: "कॉर्पोरेट" },
  { id: "other", en: "Other", hi: "अन्य" },
];

/** What the venue suits, shown as chips under "About" (by venue type). */
function suitsFor(type: string, t: T): string[] {
  const base = [t("Weddings", "शादियाँ"), t("Receptions", "रिसेप्शन")];
  if (type === "Convention Center" || type === "Hotel Ballroom") {
    return [...base, t("Corporate", "कॉर्पोरेट"), t("Conferences", "सम्मेलन")];
  }
  if (type === "Open Lawn" || type === "Farmhouse") {
    return [...base, t("Mehndi & Haldi", "मेहंदी और हल्दी"), t("Family functions", "पारिवारिक आयोजन")];
  }
  return [...base, t("Family functions", "पारिवारिक आयोजन"), t("Corporate", "कॉर्पोरेट")];
}

type Screen = "venue" | "book";
type Step = "details" | "pay" | "done";

export default function VenueDetail({ id }: { id: string }) {
  const { t, lang } = useLang();
  // Paint from what we already hold — the venue the catalogue just listed, or
  // the static seed — so tapping a venue card renders the page immediately.
  // The fetch below still runs and refreshes it once the record lands.
  const [venue, setVenue] = useState<BookableVenue | null | undefined>(() =>
    cachedVenue(id),
  );

  useEffect(() => {
    let active = true;
    fetchVenueById(id).then((v) => {
      if (active) setVenue(v);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (venue === undefined) return <VenueDetailSkeleton />;

  if (venue === null) {
    return (
      <Container size="md" className="py-16 text-center">
        <h1 className="font-display text-2xl text-ink">
          {t("Venue not found", "वेन्यू नहीं मिला")}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {t(
            "This venue may have been removed. Browse all venues instead.",
            "यह वेन्यू हटाया जा चुका हो सकता है। सभी वेन्यू देखें।",
          )}
        </p>
        <Button href="/venues" variant="primary" size="lg" className="mt-6">
          {t("Back to Venues", "वेन्यू पर वापस")}
        </Button>
      </Container>
    );
  }

  return <VenueBooking venue={venue} t={t} lang={lang} />;
}

function VenueBooking({
  venue,
  t,
  lang,
}: {
  venue: BookableVenue;
  t: T;
  lang: "en" | "hi";
}) {
  const router = useRouter();
  // App-style screen: our own sticky bar owns the bottom edge on phones.
  useHideMobileTabBar();
  useHideMobileFooter();

  // Booking + payment require a signed-in guest. Tri-state: `undefined` while
  // loading, `null` signed out, object signed in — the Pay & Confirm step gates
  // on this so anonymous guests are asked to log in first.
  const sessionStatus = useSessionStatus();

  /* ── Screen (venue ⇄ book), mirrored in the URL as ?book=1 ─────────────── */
  const [screen, setScreen] = useState<Screen>("venue");
  const [step, setStep] = useState<Step>("details");

  const scrollTop = () => {
    window.scrollTo({ top: 0 });
    document.querySelector(".app-shell-main")?.scrollTo?.({ top: 0 });
  };

  useEffect(() => {
    const sync = () => {
      const wantsBook = new URLSearchParams(window.location.search).get("book") === "1";
      setScreen(wantsBook ? "book" : "venue");
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const openBook = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("book", "1");
    window.history.pushState(null, "", url);
    setScreen("book");
    scrollTop();
  };

  const backToVenue = () => {
    if (new URLSearchParams(window.location.search).get("book") === "1") {
      const url = new URL(window.location.href);
      url.searchParams.delete("book");
      window.history.replaceState(null, "", url);
    }
    setScreen("venue");
    if (step === "pay") setStep("details");
    scrollTop();
  };

  const leavePage = () => {
    // Came from inside the app → step back; deep link → the catalogue.
    const internal =
      typeof document !== "undefined" &&
      document.referrer.startsWith(window.location.origin);
    if (internal && window.history.length > 1) router.back();
    else router.push("/venues");
  };

  /* ── Event details ─────────────────────────────────────────────────────── */
  const [occasionId, setOccasionId] = useState("wedding");
  const [eventDate, setEventDate] = useState("");
  const guestRange = useMemo(() => venueGuestRange(venue.capacity), [venue.capacity]);
  // Start the guest count inside the venue's range.
  const [guests, setGuests] = useState(() =>
    guestRange ? Math.min(Math.max(100, guestRange[0]), guestRange[1]) : 100,
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [detailsError, setDetailsError] = useState("");

  /* ── Photos ────────────────────────────────────────────────────────────── */
  const photos = useMemo(() => venueImages(venue), [venue]);

  /* ── Spaces — a set of halls/lawns + a room count ──────────────────────── */
  const spaces = useMemo(() => venueSpaceOptions(venue), [venue]);
  const bookable = useMemo(() => spaces.filter((s) => !s.subject), [spaces]);
  const roomsSpace = spaces.find((s) => s.subject);
  const maxRooms = roomsSpace?.units ?? 0;
  const [pickedIds, setPickedIds] = useState<string[]>(() =>
    bookable[0] ? [bookable[0].id] : [],
  );
  const [roomCount, setRoomCount] = useState(0);
  const togglePicked = (id: string) =>
    setPickedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  const pickedSpaces = useMemo(
    () => bookable.filter((s) => pickedIds.includes(s.id)),
    [bookable, pickedIds],
  );
  /** "Banquet Hall + 2 rooms" — the cart bar / receipts line. */
  const spaceSummary = useMemo(() => {
    const parts = pickedSpaces.map((s) => spaceName(s, lang));
    if (roomCount > 0) {
      parts.push(
        lang === "hi"
          ? `${roomCount} कमरे`
          : `${roomCount} ${roomCount === 1 ? "room" : "rooms"}`,
      );
    }
    return parts.join(" + ");
  }, [pickedSpaces, roomCount, lang]);
  const hasSelection = pickedSpaces.length > 0 || roomCount > 0;

  // Dates this venue is already taken on — painted red in the calendar.
  const [bookedDates, setBookedDates] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    fetch(`/api/venues/availability?id=${encodeURIComponent(venue.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.dates)) setBookedDates(data.dates);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [venue.id]);

  /* ── Referral — only a real referral link (`?ref=`), never the venue's own
   *  owner (they'd be crediting themselves; the server links the owner to the
   *  order separately and drops their own code as a referral). ───────────── */
  const [referral, setReferral] = useState<{ code: string; name: string; type: string } | null>(null);
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase() ?? "";
    if (!raw || !/^[A-Z0-9_-]{1,40}$/.test(raw)) return;
    if (venue.ownerCode && raw === venue.ownerCode.trim().toUpperCase()) return;
    let active = true;
    fetch(`/api/partners?code=${encodeURIComponent(raw)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const p = data?.partner;
        if (active && p) setReferral({ code: raw, name: p.name ?? "", type: p.type ?? "" });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [venue.ownerCode]);

  /* ── Payment state ─────────────────────────────────────────────────────── */
  const [payMethod, setPayMethod] = useState<OrderPaymentMethod>("UPI");
  const [choice, setChoice] = useState<"advance" | "full">("advance");
  const [paidAmount, setPaidAmount] = useState(0);
  const [paidRef, setPaidRef] = useState("");
  const [txnId, setTxnId] = useState("");
  const [merchant, setMerchant] = useState<UpiPayeeConfig>(DEFAULT_MERCHANT);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  // Razorpay took the money but verification failed: the guest is told to
  // tap "Confirm booking" so the team matches it — the secondary action must
  // read exactly that then, not "pay later".
  const [awaitingMatch, setAwaitingMatch] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  // Razorpay gateway configured (publishable key on the payment settings) —
  // then "Pay Online" runs Razorpay Checkout and is the default method.
  const [gatewayOn, setGatewayOn] = useState(false);
  // A real, admin-saved UPI ID — never the DEFAULT_MERCHANT placeholder. The
  // manual UPI ID / QR options are offered only when there is one.
  const [manualOn, setManualOn] = useState(false);

  // Pull the live merchant VPA (admin-configurable); fall back to the default.
  useEffect(() => {
    let active = true;
    fetch("/api/admin/payment-settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((raw) => {
        if (!active || !raw) return;
        const cfg = normalisePaymentSettings(raw);
        const gateway = Boolean(cfg.razorpayKeyId);
        setGatewayOn(gateway);
        // Razorpay becomes the default, but the manual UPI ID / QR options
        // stay on offer beside it (owner's decision, 2026-12-08) — only
        // against a real saved UPI ID, never the placeholder.
        if (cfg.vpa) {
          setManualOn(true);
          setMerchant({ vpa: cfg.vpa, payeeName: cfg.payeeName, qrImage: cfg.qrImage });
          if (gateway) setPayMethod((m) => (m === "UPI" ? "Razorpay" : m));
        } else {
          setPayMethod((m) =>
            m === "UPI" || m === "QR" ? (gateway ? "Razorpay" : "Connect") : m,
          );
        }
      })
      .catch(() => {
        // Settings unreachable: no UPI ID to show, so book now / pay later.
        if (active) setPayMethod((m) => (m === "UPI" || m === "QR" ? "Connect" : m));
      });
    return () => {
      active = false;
    };
  }, []);

  /* ── Pricing ───────────────────────────────────────────────────────────── */
  const subtotal = venueQuote(spaces, pickedIds, roomCount);
  const gst = subtotal * VENUE_GST_RATE;
  const grandTotal = subtotal + gst;
  const total = Math.round(grandTotal);
  const advanceAmount = Math.max(1, Math.round(grandTotal * VENUE_ADVANCE_RATE));
  const amount = choice === "advance" ? advanceAmount : total;
  const startsAt = bookable.length
    ? Math.min(...bookable.map((s) => s.price))
    : venue.price;

  const ratings = useVendorRatings();
  const stat = statFor(ratings, venue);
  const shownRating = stat?.rating ?? venue.rating;
  const shownCount = stat?.count ?? venue.reviews;

  const [bookingSalt] = useState(getBookingSalt);
  const bookingId = useMemo(
    () => venueBookingId(bookingSalt, venue.id, eventDate, guests, pickedIds, roomCount),
    [bookingSalt, venue.id, eventDate, guests, pickedIds, roomCount],
  );

  const cityLabel = venueCityName(venue.city);
  const placeLine = [venue.location, cityLabel].filter(Boolean).join(", ");
  const occasionName =
    occasionId === "other"
      ? t("Other", "अन्य")
      : (occasions.find((o) => o.id === occasionId)?.name ??
        t("Venue Booking", "वेन्यू बुकिंग"));

  /* ── Invoice + receipt ─────────────────────────────────────────────────── */
  const buildInvoice = (paid: number): InvoiceData => ({
    id: bookingId,
    dateLabel: formatEventDate(todayISO()),
    occasion: occasionName,
    eventDate: eventDate ? formatEventDate(eventDate) : "—",
    city: cityLabel,
    venue: venue.name,
    guests,
    packageName: `${spaceSummary} — ${t("Venue Booking", "वेन्यू बुकिंग")}`,
    kind: "venue",
    lines: [
      ...pickedSpaces.map((s) => ({
        label: `${venue.name} — ${spaceName(s, lang)} ${t("booking fee", "बुकिंग शुल्क")}`,
        amount: s.price,
      })),
      ...(roomCount > 0 && roomsSpace
        ? [
            {
              label: `${spaceName(roomsSpace, lang)} × ${roomCount} @ ${money(roomsSpace.price)}`,
              amount: roomsSpace.price * roomCount,
            },
          ]
        : []),
    ],
    menu: [],
    subtotal,
    addOnsTotal: 0,
    discount: 0,
    gst,
    grandTotal,
    paid,
  });

  const buildReceipt = (paid: number): string => {
    const balance = Math.max(0, total - paid);
    return [
      "BHOJPATRA — VENUE BOOKING RECEIPT",
      `Booking ID: ${bookingId}`,
      "",
      `Venue:    ${venue.name} (${venue.type})`,
      `Spaces:   ${spaceSummary || "-"}`,
      `Location: ${placeLine}`,
      `Occasion: ${occasionName}`,
      `Date:     ${eventDate ? formatEventDate(eventDate) : "-"}`,
      `Guests:   ${guests}`,
      ...(roomCount > 0 && roomsSpace
        ? [`Rooms:    ${roomCount} × ${money(roomsSpace.price)}/room (subject to availability)`]
        : []),
      "",
      `Venue Fee:   ${money(subtotal)}`,
      `GST (18%):   ${money(gst)}`,
      `Grand Total: ${money(grandTotal)}`,
      `Paid:        ${money(paid)}`,
      `Balance Due: ${money(balance)}`,
    ].join("\n");
  };

  /* ── Payment ───────────────────────────────────────────────────────────── */
  const txnRef = upiTxnRef(bookingId, choice === "advance" ? "ADVANCE" : "FULL");
  const note = `Bhojpatra ${bookingId}`;
  const upiUri = buildUpiUri({
    vpa: merchant.vpa,
    payeeName: merchant.payeeName,
    amount,
    note,
    txnRef,
  });
  const qrSrc =
    `/api/payments/qr?pa=${encodeURIComponent(merchant.vpa)}` +
    `&pn=${encodeURIComponent(merchant.payeeName)}` +
    `&am=${amount}&tn=${encodeURIComponent(note)}&tr=${encodeURIComponent(txnRef)}`;

  const markPaid = async () => {
    if (!isValidTxnId(txnId)) {
      setPayError(
        t(
          "Add the payment ID from your UPI app so we can match your payment.",
          "अपने UPI ऐप से पेमेंट आईडी डालें ताकि हम आपका भुगतान मिला सकें।",
        ),
      );
      return;
    }
    const customerTxnId = normalizeTxnId(txnId);
    setPaying(true);
    setPayError("");
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          amount,
          method: payMethod === "QR" ? "qr" : "upi",
          vpa: merchant.vpa,
          txnRef,
          customerTxnId,
          customer: customerName.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setPayError(
          data?.error ??
            t("We couldn't save your payment — please try again.", "आपका भुगतान सेव नहीं हो पाया — कृपया फिर कोशिश करें।"),
        );
        return;
      }
      setPaidAmount(amount);
      setPaidRef(customerTxnId);
    } catch {
      setPayError(
        t("We couldn't save your payment — please try again.", "आपका भुगतान सेव नहीं हो पाया — कृपया फिर कोशिश करें।"),
      );
    } finally {
      setPaying(false);
    }
  };

  /** The booking as POSTed to `/api/bookings`. `pricing` is what the total
   *  was built from — the server re-prices it from the venue's own space
   *  prices and refuses a total that doesn't match. */
  const orderBody = (paid: number) => ({
    id: bookingId,
    customer: customerName.trim(),
    phone: customerPhone.trim(),
    occasion: occasionName,
    date: eventDate ? formatEventDate(eventDate) : "—",
    // Raw ISO date — the venue's availability calendar reads it back.
    eventDateISO: eventDate || undefined,
    guests,
    vendor: venue.name,
    venue: [venue.name, spaceSummary].filter(Boolean).join(" — "),
    vendors: [{ id: venue.id, name: venue.name }],
    kind: "venue",
    city: cityLabel,
    amount: total,
    paid,
    paymentMethod: payMethod,
    paymentRef: paidRef || undefined,
    status: "Confirmed",
    referralCode: referral?.code || undefined,
    referrerName: referral?.name || undefined,
    referrerType: referral?.type || undefined,
    receipt: buildReceipt(paid),
    invoice: buildInvoice(paid),
    pricing: { spaceIds: pickedSpaces.map((s) => s.id), roomCount },
  });

  /* ── Razorpay — pay the advance / full amount, then confirm right away ──
     The booking is saved first (Pending, server-priced, `intent: "pay"`) so
     the order route charges what the server says it owes — never a figure
     from the page; verify records it on the ledger under this booking id,
     and the confirm below reads `paid` back from that ledger server-side. */
  const payViaRazorpay = async () => {
    setPaying(true);
    setPayError("");
    try {
      const saved = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...orderBody(0), intent: "pay" }),
      });
      if (!saved.ok) {
        const data = (await saved.json().catch(() => null)) as { error?: string } | null;
        setPayError(
          data?.error ??
            t("Couldn't start the payment. Please try again.", "भुगतान शुरू नहीं हो सका। कृपया पुनः प्रयास करें।"),
        );
        return;
      }
      const result = await startRazorpayCheckout({
        bookingId,
        amount,
        purpose: choice === "full" ? "full" : "advance",
        note: `Bhojpatra ${bookingId} · ${venue.name}`,
        customerName: customerName.trim(),
        customerEmail: sessionStatus?.email ?? "",
        customerPhone: customerPhone.trim(),
      });
      setPaidAmount(result.amountPaid);
      setPaidRef(result.paymentId);
      setPaying(false);
      await handleConfirm(result.amountPaid);
    } catch (err) {
      if (err instanceof RazorpayCheckoutError && err.code === "dismissed") {
        setPayError(t("Payment cancelled — nothing was charged.", "भुगतान रद्द हुआ — कोई पैसा नहीं कटा।"));
      } else if (err instanceof RazorpayCheckoutError && err.code === "verify") {
        setAwaitingMatch(true);
        setPayError(
          t(
            `Your payment went through but we couldn't confirm it yet — please don't pay again. Tap Confirm booking; our team will match it. Booking ID: ${bookingId}${err.info.paymentId ? `, payment ref: ${err.info.paymentId}` : ""}.`,
            `आपका भुगतान हो गया है पर अभी पुष्टि नहीं हो सकी — कृपया दोबारा भुगतान न करें। बुकिंग पक्की करें दबाएँ; हमारी टीम मिलान करेगी। बुकिंग आईडी: ${bookingId}।`,
          ),
        );
      } else {
        setPayError(
          err instanceof Error && err.message
            ? `${t("Payment didn't go through", "भुगतान नहीं हो सका")}: ${err.message}`
            : t("Payment didn't go through. Please try again.", "भुगतान नहीं हो सका। कृपया पुनः प्रयास करें।"),
        );
      }
    } finally {
      setPaying(false);
    }
  };

  /* ── Confirm — save the booking so it shows in My Bookings + admin ─────── */
  const handleConfirm = async (paidOverride?: unknown) => {
    setConfirming(true);
    setPayError("");
    // Called straight after a Razorpay payment (state not re-rendered yet).
    const paid = typeof paidOverride === "number" ? paidOverride : paidAmount;
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderBody(paid)),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setPayError(
          data?.error ??
            t(
              "Couldn't confirm your booking. Please try again.",
              "आपकी बुकिंग कन्फर्म नहीं हो सकी। कृपया पुनः प्रयास करें।",
            ),
        );
        setConfirming(false);
        return;
      }
    } catch {
      setPayError(t("Network error. Please try again.", "नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।"));
      setConfirming(false);
      return;
    }
    setConfirming(false);
    setStep("done");
    rotateBookingSalt();
    scrollTop();
  };

  /* ── Details validation → Pay & confirm ────────────────────────────────── */
  const goToPay = () => {
    setDetailsError("");
    if (!hasSelection) {
      setDetailsError(t("Pick at least one space to book.", "बुक करने के लिए कम से कम एक स्थान चुनें।"));
      return;
    }
    if (!eventDate) {
      setDetailsError(t("Please pick an event date.", "कृपया इवेंट की तारीख़ चुनें।"));
      return;
    }
    if (!Number.isFinite(guests) || guests < 1) {
      setDetailsError(t("Please enter how many guests are coming.", "कृपया मेहमानों की संख्या दर्ज करें।"));
      return;
    }
    if (guestRange && (guests < guestRange[0] || guests > guestRange[1])) {
      setDetailsError(
        t(
          `This venue hosts ${guestRange[0]}–${guestRange[1]} guests.`,
          `यह वेन्यू ${guestRange[0]}–${guestRange[1]} मेहमानों के लिए है।`,
        ),
      );
      return;
    }
    if (!customerName.trim()) {
      setDetailsError(t("Please enter your name.", "कृपया अपना नाम दर्ज करें।"));
      return;
    }
    if (customerPhone.replace(/\D/g, "").length !== 10) {
      setDetailsError(
        t("Enter your 10-digit mobile number.", "अपना 10 अंकों का मोबाइल नंबर दर्ज करें।"),
      );
      return;
    }
    setStep("pay");
    scrollTop();
  };

  const cateringHref = (() => {
    const p = new URLSearchParams();
    p.set("venue", venue.id);
    if (venue.city) p.set("city", venue.city);
    if (occasionId && occasionId !== "other") p.set("occasion", occasionId);
    if (eventDate) p.set("date", eventDate);
    if (guests) p.set("guests", String(guests));
    return `/book?${p.toString()}`;
  })();

  if (screen === "book") {
    return (
      <BookScreen
        t={t}
        lang={lang}
        venue={venue}
        step={step}
        onBack={() => (step === "pay" ? (setStep("details"), scrollTop()) : backToVenue())}
        onEditSpaces={backToVenue}
        pickedSpaces={pickedSpaces}
        roomsSpace={roomsSpace}
        roomCount={roomCount}
        eventDate={eventDate}
        onEventDate={setEventDate}
        bookedDates={bookedDates}
        guests={guests}
        onGuests={setGuests}
        guestRange={guestRange}
        occasionId={occasionId}
        onOccasion={setOccasionId}
        customerName={customerName}
        onName={setCustomerName}
        customerPhone={customerPhone}
        onPhone={setCustomerPhone}
        detailsError={detailsError}
        subtotal={subtotal}
        gst={gst}
        total={total}
        advanceAmount={advanceAmount}
        onContinue={goToPay}
        payPanel={
          sessionStatus === undefined ? (
            <div className="min-h-[18rem]" />
          ) : sessionStatus === null ? (
            <LoginGate onBack={() => setStep("details")} />
          ) : (
            <PaymentPanel
              t={t}
              payMethod={payMethod}
              onPayMethod={setPayMethod}
              choice={choice}
              onChoice={setChoice}
              advanceAmount={advanceAmount}
              total={total}
              amount={amount}
              paidAmount={paidAmount}
              merchant={merchant}
              qrSrc={qrSrc}
              upiUri={upiUri}
              copied={copied}
              onCopied={() => setCopied(true)}
              txnId={txnId}
              onTxnId={setTxnId}
              paying={paying}
              onMarkPaid={markPaid}
              gatewayOn={gatewayOn}
              manualOn={manualOn}
              onPayOnline={() => void payViaRazorpay()}
              payError={payError}
              confirming={confirming}
              awaitingMatch={awaitingMatch}
              onConfirm={handleConfirm}
            />
          )
        }
        donePanel={
          <DonePanel
            t={t}
            bookingId={bookingId}
            venue={venue}
            spacesLabel={spaceSummary}
            eventDate={eventDate}
            guests={guests}
            cityLabel={cityLabel}
            grandTotal={grandTotal}
            paidAmount={paidAmount}
            onDownload={() => downloadInvoice(buildInvoice(paidAmount))}
          />
        }
      />
    );
  }

  return (
    <VenueScreen
      t={t}
      lang={lang}
      venue={venue}
      photos={photos}
      placeLine={placeLine}
      cityLabel={cityLabel}
      shownRating={shownRating}
      shownCount={shownCount}
      startsAt={startsAt}
      bookable={bookable}
      roomsSpace={roomsSpace}
      maxRooms={maxRooms}
      pickedIds={pickedIds}
      onToggle={togglePicked}
      roomCount={roomCount}
      onRoomCount={setRoomCount}
      spaceSummary={spaceSummary}
      hasSelection={hasSelection}
      subtotal={subtotal}
      total={total}
      advanceAmount={advanceAmount}
      cateringHref={cateringHref}
      onBack={leavePage}
      onBook={openBook}
    />
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Screen 1 — Venue detail
   ═══════════════════════════════════════════════════════════════════════════ */

function VenueScreen({
  t,
  lang,
  venue,
  photos,
  placeLine,
  cityLabel,
  shownRating,
  shownCount,
  startsAt,
  bookable,
  roomsSpace,
  maxRooms,
  pickedIds,
  onToggle,
  roomCount,
  onRoomCount,
  spaceSummary,
  hasSelection,
  subtotal,
  total,
  advanceAmount,
  cateringHref,
  onBack,
  onBook,
}: {
  t: T;
  lang: "en" | "hi";
  venue: BookableVenue;
  photos: string[];
  placeLine: string;
  cityLabel: string;
  shownRating: number;
  shownCount: number;
  startsAt: number;
  bookable: VenueSpaceOption[];
  roomsSpace?: VenueSpaceOption;
  maxRooms: number;
  pickedIds: string[];
  onToggle: (id: string) => void;
  roomCount: number;
  onRoomCount: (n: number) => void;
  spaceSummary: string;
  hasSelection: boolean;
  subtotal: number;
  total: number;
  advanceAmount: number;
  cateringHref: string;
  onBack: () => void;
  onBook: () => void;
}) {
  const dockRef = useBookingBarDock<HTMLDivElement>();
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryStart, setGalleryStart] = useState(0);
  const openGallery = (i: number) => {
    setGalleryStart(i);
    setGalleryOpen(true);
  };

  const guestsLabel = (venue.capacity || "").replace(/\s*guests?/i, "").trim() || "—";
  const spacesLabel = (() => {
    const kinds = [...new Set(bookable.map((s) => s.key))];
    const head =
      bookable.length === 1
        ? t(SPACE_SHORT[bookable[0].key].en, SPACE_SHORT[bookable[0].key].hi)
        : kinds.length === 1 && bookable.length > 1
          ? `${bookable.length} ${t(SPACE_SHORT[kinds[0]].en + "s", SPACE_SHORT[kinds[0]].hi)}`
          : t(`${bookable.length} spaces`, `${bookable.length} स्थान`);
    if (!maxRooms) return head;
    return `${head} + ${maxRooms} ${t("rooms", "कमरे")}`;
  })();

  const directionsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [venue.name, venue.location, cityLabel].filter(Boolean).join(", "),
  )}`;

  const [shared, setShared] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/venues/${venue.id}`;
    const text = t(`Check out ${venue.name} on Bhojpatra`, `भोजपत्र पर ${venue.name} देखें`);
    if (navigator.share) {
      try {
        await navigator.share({ title: venue.name, text, url });
        return;
      } catch {
        /* dismissed — fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared(true);
      window.setTimeout(() => setShared(false), 2000);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener,noreferrer");
    }
  };

  const bar = (
    <CartBar
      t={t}
      hasSelection={hasSelection}
      summary={spaceSummary}
      total={total}
      advanceAmount={advanceAmount}
      startsAt={startsAt}
      onBook={onBook}
    />
  );

  return (
    <section className="venue-compact mx-auto w-full max-w-6xl bg-cream/25 pb-4 lg:bg-transparent lg:px-8 lg:pb-14">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
        <div className="min-w-0">
          {/* ── Hero ──────────────────────────────────────────────────── */}
          <HeroGallery
            t={t}
            venue={venue}
            photos={photos}
            onOpen={openGallery}
            onBack={onBack}
            onShare={share}
            shared={shared}
            typeLabel={venueTypeLabel(venue.type, lang)}
            subtitle={placeLine}
          />

          {/* ── Info card (overlaps the hero) ─────────────────────────── */}
          <div className="relative -mt-[18px] rounded-t-[20px] bg-white px-4 pb-3.5 pt-4 lg:mt-0 lg:rounded-b-card lg:rounded-t-none lg:px-5 lg:pb-5 lg:pt-5 lg:shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display text-[22px] leading-tight text-ink lg:text-[30px]">
                  {venue.name}
                </h1>
                <p className="mt-1 text-[13px] text-ink">
                  {venueTypesLabel(venue, lang)} · {placeLine}
                </p>
              </div>
              <a
                href="#reviews"
                className="shrink-0 text-center"
                aria-label={
                  shownCount > 0
                    ? t(`Rated ${shownRating} out of 5`, `5 में से ${shownRating} रेटिंग`)
                    : t("New venue, no ratings yet", "नया वेन्यू, अभी रेटिंग नहीं")
                }
              >
                <span className="flex items-center gap-1 rounded-t-lg bg-maroon px-2 py-1 text-sm font-bold text-white">
                  {shownCount > 0 ? shownRating : "—"}
                  <StarGlyph className="h-[11px] w-[11px]" />
                </span>
                <span className="block rounded-b-lg border border-t-0 border-cream px-1 py-0.5 text-[10px] text-ink">
                  {shownCount > 0 ? t(`${shownCount} ratings`, `${shownCount} रेटिंग`) : t("New", "नया")}
                </span>
              </a>
            </div>

            {/* Quick facts */}
            <div className="mt-3.5 grid grid-cols-3 gap-2">
              <Fact label={t("Guests", "मेहमान")} value={guestsLabel} />
              <Fact label={t("Spaces", "स्थान")} value={spacesLabel} />
              <Fact label={t("Starts at", "शुरुआत")} value={compactRupees(startsAt)} />
            </div>

            {/* Offer ticket */}
            <div className="mt-3 flex items-center gap-2.5 rounded-control border border-dashed border-maroon bg-cream/30 px-3 py-2.5">
              <CalendarTickIcon className="h-[22px] w-[22px] shrink-0 text-maroon" />
              <p className="text-[12.5px] leading-snug text-ink">
                <b>{t("Lock your date with 10% advance", "10% एडवांस देकर तारीख़ पक्की करें")}</b>
                <br />
                {t("Popular dates fill fast · Fee +18% GST", "लोकप्रिय तारीख़ें जल्दी भरती हैं · शुल्क +18% जीएसटी")}
              </p>
            </div>
          </div>

          {/* ── Sticky section tabs ───────────────────────────────────── */}
          <SectionTabs t={t} />

          {/* ── Choose your spaces ────────────────────────────────────── */}
          <Panel id="spaces">
            <h2 className="font-sans text-base font-extrabold text-ink">
              {t("Choose your spaces", "अपने स्थान चुनें")}
            </h2>
            <p className="mb-1 mt-0.5 text-[12.5px] text-ink">
              {t("Pick one or more · subject to availability", "एक या अधिक चुनें · उपलब्धता के अनुसार")}
            </p>
            <ul>
              {bookable.map((s, i) => {
                const on = pickedIds.includes(s.id);
                return (
                  <li
                    key={s.id}
                    className={cn(
                      "flex gap-3 py-3",
                      (i < bookable.length - 1 || (roomsSpace && maxRooms > 0)) &&
                        "border-b border-dashed border-cream",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-bold text-ink">{spaceName(s, lang)}</p>
                      <p className="mt-0.5 text-sm font-semibold text-ink">{money(s.price)}</p>
                      <p className="mt-1 text-xs text-ink">
                        {t(SPACE_BLURB[s.key].en, SPACE_BLURB[s.key].hi)}
                      </p>
                    </div>
                    <div className="flex w-24 shrink-0 items-center justify-center">
                      <button
                        type="button"
                        onClick={() => onToggle(s.id)}
                        aria-pressed={on}
                        aria-label={
                          on
                            ? t(`Remove ${spaceName(s, lang)}`, `${spaceName(s, lang)} हटाएँ`)
                            : t(`Add ${spaceName(s, lang)}`, `${spaceName(s, lang)} जोड़ें`)
                        }
                        className={cn(
                          "focus-ring h-9 w-[92px] rounded-[9px] border text-[13px] font-extrabold shadow-soft transition-colors active:scale-95",
                          on
                            ? "border-maroon bg-maroon text-white"
                            : "border-cream bg-white text-maroon hover:bg-cream/30",
                        )}
                      >
                        {on ? t("ADDED ✓", "जोड़ा ✓") : t("ADD", "जोड़ें")}
                      </button>
                    </div>
                  </li>
                );
              })}
              {roomsSpace && maxRooms > 0 && (
                <li className="flex gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold text-ink">{spaceName(roomsSpace, lang)}</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink">
                      {money(roomsSpace.price)}{" "}
                      <span className="text-xs font-normal">{t("/ room", "/ कमरा")}</span>
                    </p>
                    <p className="mt-1 text-xs text-ink">
                      {t(
                        `${maxRooms} rooms available for your guests`,
                        `आपके मेहमानों के लिए ${maxRooms} कमरे उपलब्ध`,
                      )}
                    </p>
                  </div>
                  <div className="flex w-24 shrink-0 items-center justify-center">
                    <RoomStepper
                      t={t}
                      value={roomCount}
                      max={maxRooms}
                      onChange={onRoomCount}
                    />
                  </div>
                </li>
              )}
            </ul>
          </Panel>

          {/* ── Complete your event ───────────────────────────────────── */}
          <Panel>
            <h2 className="font-sans mb-2.5 text-base font-extrabold text-ink">
              {t("Complete your event", "अपना आयोजन पूरा करें")}
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <CrossSell
                href={cateringHref}
                icon={<CateringIcon className="h-6 w-6 text-maroon" />}
                title={t("Add catering", "कैटरिंग जोड़ें")}
                sub={t("Caterers who serve here", "यहाँ सेवा देने वाले कैटरर")}
              />
              <CrossSell
                href="/baina-box"
                icon={<GiftIcon className="h-6 w-6 text-maroon" />}
                title={t("Baina & gifts", "बैना और उपहार")}
                sub={t("Sweet boxes for guests", "मेहमानों के लिए मिठाई के डिब्बे")}
              />
            </div>
          </Panel>

          {/* ── About ─────────────────────────────────────────────────── */}
          <Panel id="about">
            <h2 className="font-sans mb-2 text-base font-extrabold text-ink">
              {t("About this venue", "इस वेन्यू के बारे में")}
            </h2>
            <p className="text-[13.5px] leading-relaxed text-ink">{venueDescription(venue, lang)}</p>
            {/* The owner's own words + facilities, when they gave them. */}
            {venue.description && (
              <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-ink">{venue.description}</p>
            )}
            {venue.amenities?.length ? (
              <>
                <h3 className="mt-3 text-[13px] font-bold text-ink">{t("Facilities", "सुविधाएँ")}</h3>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {venue.amenities.map((a) => (
                    <li key={a} className="rounded-full bg-cream/30 px-2.5 py-1 text-xs text-ink">
                      {a}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <ul className="mt-3 flex flex-wrap gap-2">
              {suitsFor(venue.type, t).map((c) => (
                <li key={c} className="rounded-full border border-cream px-2.5 py-1 text-xs text-ink">
                  {c}
                </li>
              ))}
            </ul>
            <a
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring mt-3.5 flex items-center gap-2 rounded-control bg-cream/30 px-3 py-3 text-[13px] text-ink"
            >
              <PinIcon className="h-[18px] w-[18px] shrink-0 text-maroon" />
              <span className="min-w-0 flex-1 truncate">{placeLine}</span>
              <span className="font-bold text-maroon">{t("Directions", "रास्ता")}</span>
            </a>
          </Panel>

          {/* ── Ratings & reviews ─────────────────────────────────────── */}
          <Panel id="reviews">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-sans text-base font-extrabold text-ink">
                {t("Ratings & reviews", "रेटिंग और समीक्षाएँ")}
              </h2>
              <span className="text-xs text-ink">{t("Verified bookings only", "केवल सत्यापित बुकिंग")}</span>
            </div>
            <VenueReviews venue={venue} compact />
          </Panel>

          {/* ── Rather talk first? ────────────────────────────────────── */}
          <Panel>
            <h2 className="font-sans mb-2.5 text-base font-extrabold text-ink">
              {t("Rather talk first?", "पहले बात करना चाहेंगे?")}
            </h2>
            <TalkFirst t={t} venue={venue} cityLabel={cityLabel} spaceSummary={spaceSummary} />
            <div className="mt-3 flex justify-center">
              <WhatsAppShareButton
                path={`/venues/${venue.id}`}
                variant="ghost"
                size="sm"
                label="Share this venue"
                labelHi="यह वेन्यू शेयर करें"
                message={`Check out ${venue.name}${cityLabel ? ` in ${cityLabel}` : ""} on Bhojpatra — a ${venue.type} for your celebration, booking from ${venue.priceFrom}.`}
                messageHi={`${venue.name}${cityLabel ? `, ${cityLabel}` : ""} को Bhojpatra पर देखें — आपके उत्सव के लिए ${venue.type}, बुकिंग ${venue.priceFrom} से।`}
              />
            </div>
          </Panel>
        </div>

        {/* ── Desktop: sticky booking summary ─────────────────────────── */}
        <aside className="hidden lg:sticky lg:top-28 lg:block">
          <div className="rounded-card bg-white p-5 shadow-card">
            <h2 className="font-sans text-base font-extrabold text-ink">{t("Your booking", "आपकी बुकिंग")}</h2>
            <p className="mt-1 text-[13px] text-ink">
              {hasSelection ? spaceSummary : t("Pick a space to continue", "जारी रखने के लिए स्थान चुनें")}
            </p>
            {hasSelection && (
              <dl className="mt-4 space-y-1.5 text-[13px] text-ink">
                <BillRow label={t("Spaces total", "स्थानों का कुल")} value={money(subtotal)} />
                <BillRow label={t("GST (18%)", "जीएसटी (18%)")} value={money(total - subtotal)} />
                <div className="my-2 border-t border-dashed border-cream" />
                <BillRow label={t("Grand total", "कुल राशि")} value={money(total)} strong />
              </dl>
            )}
            <div className="mt-4">{bar}</div>
          </div>
        </aside>
      </div>

      {/* ── Phone: sticky cart bar ─────────────────────────────────────── */}
      <div
        ref={dockRef}
        className="fixed inset-x-0 bottom-0 z-40 rounded-t-sheet bg-white px-3.5 pb-[calc(1rem+var(--safe-bottom))] pt-2.5 shadow-pop-up lg:hidden"
      >
        <div className="mx-auto max-w-2xl">{bar}</div>
      </div>

      {galleryOpen && (
        <Lightbox
          t={t}
          photos={photos}
          start={galleryStart}
          name={venue.name}
          onClose={() => setGalleryOpen(false)}
        />
      )}
    </section>
  );
}

function CartBar({
  t,
  hasSelection,
  summary,
  total,
  advanceAmount,
  startsAt,
  onBook,
}: {
  t: T;
  hasSelection: boolean;
  summary: string;
  total: number;
  advanceAmount: number;
  startsAt: number;
  onBook: () => void;
}) {
  return (
    <>
      <p className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold text-ink">
        <CheckIcon className="h-3.5 w-3.5 text-maroon" />
        {hasSelection
          ? t(
              `Pay only ${money(advanceAmount)} now to lock your date`,
              `तारीख़ पक्की करने के लिए अभी केवल ${money(advanceAmount)} दें`,
            )
          : t("Pay just 10% now to lock your date", "तारीख़ पक्की करने के लिए अभी केवल 10% दें")}
      </p>
      <button
        type="button"
        onClick={onBook}
        disabled={!hasSelection}
        className="focus-ring flex h-[52px] w-full items-center justify-between rounded-[12px] bg-maroon px-3.5 text-left text-white shadow-brand transition active:scale-[.99] disabled:opacity-60"
      >
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[11.5px]">
            {hasSelection ? summary : t("Pick a space to continue", "जारी रखने के लिए स्थान चुनें")}
          </span>
          <span className="text-base font-extrabold leading-tight">
            {hasSelection ? money(total) : `${t("from", "से")} ${compactRupees(startsAt)}`}{" "}
            {hasSelection && (
              <span className="text-[11px] font-medium">{t("incl. GST", "जीएसटी सहित")}</span>
            )}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[15px] font-extrabold">
          {t("Book now", "अभी बुक करें")}
          <ChevronRight className="h-4 w-4" />
        </span>
      </button>
    </>
  );
}

function HeroGallery({
  t,
  venue,
  photos,
  onOpen,
  onBack,
  onShare,
  shared,
  typeLabel,
  subtitle,
}: {
  t: T;
  venue: BookableVenue;
  photos: string[];
  onOpen: (i: number) => void;
  onBack: () => void;
  onShare: () => void;
  shared: boolean;
  typeLabel: string;
  subtitle: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const onScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  }, []);

  return (
    <div className="relative h-[250px] overflow-hidden bg-cream sm:h-[340px] lg:mt-2 lg:h-[420px] lg:rounded-t-hero">
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto"
      >
        {photos.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => onOpen(i)}
            aria-label={t(`Open photo ${i + 1} of ${photos.length}`, `फ़ोटो ${i + 1} / ${photos.length} खोलें`)}
            className="relative h-full w-full shrink-0 snap-start"
          >
            <Image
              src={src}
              alt={i === 0 ? `${venue.name} — ${subtitle}` : ""}
              fill
              priority={i === 0}
              sizes="(min-width: 1024px) 760px, 100vw"
              className="object-cover"
            />
          </button>
        ))}
      </div>
      {/* Top + bottom scrims so the white controls and chips always read. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.35)_0%,rgba(0,0,0,0)_35%,rgba(0,0,0,0)_65%,rgba(0,0,0,0.45)_100%)]"
      />

      <div className="absolute inset-x-3.5 top-[max(0.875rem,var(--safe-top))] flex justify-between">
        <RoundButton label={t("Back", "वापस")} onClick={onBack}>
          <ChevronLeft className="h-[18px] w-[18px]" />
        </RoundButton>
        <div className="flex gap-2">
          <RoundButton label={shared ? t("Link copied", "लिंक कॉपी हुआ") : t("Share", "शेयर करें")} onClick={onShare}>
            {shared ? <CheckIcon className="h-4 w-4 text-maroon" /> : <ShareIcon className="h-[17px] w-[17px]" />}
          </RoundButton>
          <WishlistButton
            kind="venue"
            id={venue.id}
            name={venue.name}
            href={`/venues/${venue.id}`}
            image={photos[0]}
            subtitle={subtitle}
            tone="photo"
            className="!h-9 !w-9"
          />
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-[30px] left-3.5 flex gap-1.5 lg:bottom-4">
        <span className="rounded-md bg-white px-2 py-1 text-[11px] font-bold uppercase tracking-[0.03em] text-maroon">
          {typeLabel}
        </span>
        <button
          type="button"
          onClick={() => onOpen(idx)}
          className="pointer-events-auto rounded-md bg-black/55 px-2 py-1 text-[11px] font-semibold text-white"
        >
          {idx + 1} / {photos.length} {t(photos.length === 1 ? "photo" : "photos", "फ़ोटो")}
        </button>
      </div>
    </div>
  );
}

function Lightbox({
  t,
  photos,
  start,
  name,
  onClose,
}: {
  t: T;
  photos: string[];
  start: number;
  name: string;
  onClose: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(start);

  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollTo({ left: start * el.clientWidth });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [start, onClose]);

  const go = (d: number) => {
    const el = trackRef.current;
    if (!el) return;
    const next = Math.min(photos.length - 1, Math.max(0, idx + d));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(`${name} photos`, `${name} की फ़ोटो`)}
      className="fixed inset-0 z-[70] flex flex-col bg-black"
    >
      <div className="flex items-center justify-between px-4 pb-2 pt-[max(1rem,var(--safe-top))] text-white">
        <span className="text-sm font-semibold">
          {idx + 1} / {photos.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Close photos", "फ़ोटो बंद करें")}
          className="focus-ring flex h-10 w-10 items-center justify-center rounded-full bg-white/15"
        >
          <span aria-hidden="true" className="text-xl leading-none">×</span>
        </button>
      </div>
      <div
        ref={trackRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
        className="no-scrollbar flex flex-1 snap-x snap-mandatory overflow-x-auto"
      >
        {photos.map((src, i) => (
          <div key={src} className="relative h-full w-full shrink-0 snap-start">
            <Image src={src} alt={t(`${name}, photo ${i + 1}`, `${name}, फ़ोटो ${i + 1}`)} fill sizes="100vw" className="object-contain" />
          </div>
        ))}
      </div>
      {photos.length > 1 && (
        <div className="flex justify-center gap-3 pb-[max(1rem,var(--safe-bottom))] pt-3">
          <button type="button" onClick={() => go(-1)} disabled={idx === 0} className="focus-ring flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white disabled:opacity-40" aria-label={t("Previous photo", "पिछली फ़ोटो")}>
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => go(1)} disabled={idx === photos.length - 1} className="focus-ring flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white disabled:opacity-40" aria-label={t("Next photo", "अगली फ़ोटो")}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}

/** Spaces / About / Reviews — anchor-scrolls, and tracks the section in view. */
function SectionTabs({ t }: { t: T }) {
  const tabs = [
    { id: "spaces", label: t("Spaces", "स्थान") },
    { id: "about", label: t("About", "जानकारी") },
    { id: "reviews", label: t("Reviews", "समीक्षाएँ") },
  ];
  const [active, setActive] = useState("spaces");

  useEffect(() => {
    const els = tabs
      .map((tab) => document.getElementById(tab.id))
      .filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <nav
      aria-label={t("Sections", "भाग")}
      className="venue-sticky-tabs flex border-y border-cream bg-white px-2 lg:mt-2 lg:rounded-card lg:border-0 lg:shadow-card"
    >
      {tabs.map((tab) => {
        const on = active === tab.id;
        return (
          <a
            key={tab.id}
            href={`#${tab.id}`}
            onClick={() => setActive(tab.id)}
            aria-current={on ? "true" : undefined}
            className={cn(
              "flex-1 border-b-[3px] pb-2.5 pt-3 text-center text-[13.5px] transition-colors",
              on ? "border-maroon font-bold text-maroon" : "border-transparent font-medium text-ink",
            )}
          >
            {tab.label}
          </a>
        );
      })}
    </nav>
  );
}

function Panel({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <section
      id={id}
      className="mt-2 scroll-mt-14 bg-white p-4 lg:mt-3 lg:scroll-mt-40 lg:rounded-card lg:p-5 lg:shadow-card"
    >
      {children}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-control bg-cream/30 px-2.5 py-2">
      <p className="text-[11px] text-ink">{label}</p>
      <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-tight text-ink">{value}</p>
    </div>
  );
}

function RoomStepper({
  t,
  value,
  max,
  onChange,
}: {
  t: T;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex h-9 w-[92px] items-center justify-between rounded-[9px] border border-cream bg-cream/30 shadow-soft">
      <button
        type="button"
        onClick={() => onChange(Math.max(0, value - 1))}
        disabled={value <= 0}
        aria-label={t("Remove a room", "एक कमरा हटाएँ")}
        className="focus-ring h-full w-[30px] text-lg font-bold text-maroon disabled:opacity-40"
      >
        −
      </button>
      <span className="text-sm font-extrabold tabular-nums text-maroon" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={t("Add a room", "एक कमरा जोड़ें")}
        className="focus-ring h-full w-[30px] text-lg font-bold text-maroon disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}

function CrossSell({
  href,
  icon,
  title,
  sub,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <a
      href={href}
      className="focus-ring flex flex-col gap-1.5 rounded-card border border-cream p-3 text-ink transition-colors hover:bg-cream/20"
    >
      {icon}
      <span className="text-[13.5px] font-bold">{title}</span>
      <span className="text-[11.5px]">{sub}</span>
    </a>
  );
}

/** WhatsApp / Call / Visit — straight hand-offs; no form needed on this screen. */
function TalkFirst({
  t,
  venue,
  cityLabel,
  spaceSummary,
}: {
  t: T;
  venue: BookableVenue;
  cityLabel: string;
  spaceSummary: string;
}) {
  const about = [`${venue.name}${cityLabel ? `, ${cityLabel}` : ""}`, spaceSummary]
    .filter(Boolean)
    .join(" · ");
  const wa = (msg: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  const tile =
    "focus-ring flex min-h-11 flex-col items-center justify-center gap-1 rounded-card border border-cream py-2.5 text-[12.5px] font-semibold text-ink transition-colors hover:bg-cream/20";
  return (
    <div className="grid grid-cols-3 gap-2.5">
      <a href={wa(`Hi Bhojpatra, I have a question about ${about}.`)} target="_blank" rel="noopener noreferrer" className={tile}>
        <ChatIcon className="h-5 w-5 text-maroon" />
        WhatsApp
      </a>
      <a href={`tel:+${WHATSAPP_NUMBER}`} className={tile}>
        <PhoneIcon className="h-5 w-5 text-maroon" />
        {t("Call", "कॉल")}
      </a>
      <a href={wa(`Hi Bhojpatra, I'd like to schedule a site visit to ${about}.`)} target="_blank" rel="noopener noreferrer" className={tile}>
        <VisitIcon className="h-5 w-5 text-maroon" />
        {t("Visit", "विज़िट")}
      </a>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Screen 2 — Book this venue
   ═══════════════════════════════════════════════════════════════════════════ */

function BookScreen({
  t,
  lang,
  venue,
  step,
  onBack,
  onEditSpaces,
  pickedSpaces,
  roomsSpace,
  roomCount,
  eventDate,
  onEventDate,
  bookedDates,
  guests,
  onGuests,
  guestRange,
  occasionId,
  onOccasion,
  customerName,
  onName,
  customerPhone,
  onPhone,
  detailsError,
  subtotal,
  gst,
  total,
  advanceAmount,
  onContinue,
  payPanel,
  donePanel,
}: {
  t: T;
  lang: "en" | "hi";
  venue: BookableVenue;
  step: Step;
  onBack: () => void;
  onEditSpaces: () => void;
  pickedSpaces: VenueSpaceOption[];
  roomsSpace?: VenueSpaceOption;
  roomCount: number;
  eventDate: string;
  onEventDate: (iso: string) => void;
  bookedDates: string[];
  guests: number;
  onGuests: (n: number) => void;
  guestRange: [number, number] | null;
  occasionId: string;
  onOccasion: (id: string) => void;
  customerName: string;
  onName: (s: string) => void;
  customerPhone: string;
  onPhone: (s: string) => void;
  detailsError: string;
  subtotal: number;
  gst: number;
  total: number;
  advanceAmount: number;
  onContinue: () => void;
  payPanel: ReactNode;
  donePanel: ReactNode;
}) {
  const dockRef = useBookingBarDock<HTMLDivElement>();
  const balance = Math.max(0, total - advanceAmount);
  const labelCls = "flex flex-col gap-1.5 text-xs font-semibold text-ink";
  const inputCls = "h-11 text-sm";

  if (step === "done") {
    return <div className="venue-compact mx-auto w-full max-w-xl px-4 py-6 lg:py-10">{donePanel}</div>;
  }

  const payBar = (
    <button
      type="button"
      onClick={onContinue}
      className="focus-ring flex h-[52px] w-full items-center justify-between rounded-[12px] bg-maroon px-4 text-left text-white shadow-brand transition active:scale-[.99]"
    >
      <span className="flex flex-col">
        <span className="text-base font-extrabold leading-tight">{money(advanceAmount)}</span>
        <span className="text-[11px]">
          {t(`Total ${money(total)} incl. GST`, `कुल ${money(total)} जीएसटी सहित`)}
        </span>
      </span>
      <span className="text-[15px] font-extrabold">{t("Pay & lock date", "भुगतान करें और तारीख़ पक्की करें")}</span>
    </button>
  );

  const bill = (
    <Panel>
      <h2 className="font-sans mb-2.5 text-[15px] font-extrabold text-ink">{t("Bill details", "बिल विवरण")}</h2>
      <dl className="space-y-1.5 text-[13px] text-ink">
        <BillRow label={t("Spaces total", "स्थानों का कुल")} value={money(subtotal)} />
        <BillRow label={t("GST (18%)", "जीएसटी (18%)")} value={money(gst)} />
      </dl>
      <div className="my-2.5 border-t border-dashed border-cream" />
      <dl className="text-ink">
        <BillRow label={t("Grand total", "कुल राशि")} value={money(total)} strong />
      </dl>
      <div className="mt-2.5 flex justify-between rounded-control bg-cream/40 px-3 py-2.5 text-[12.5px] text-ink">
        <span>
          <b>{t("Pay now", "अभी दें")}</b> · {t("10% to lock the date", "तारीख़ पक्की करने के लिए 10%")}
        </span>
        <b className="text-maroon">{money(advanceAmount)}</b>
      </div>
      <div className="mt-2 flex justify-between text-xs text-ink">
        <span>{t("Balance before the event", "इवेंट से पहले शेष")}</span>
        <span>{money(balance)}</span>
      </div>
    </Panel>
  );

  return (
    <section className="venue-compact mx-auto w-full max-w-6xl bg-cream/25 pb-4 lg:bg-transparent lg:px-8 lg:pb-14 lg:pt-2">
      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-cream bg-white px-3.5 pb-3 pt-[max(0.875rem,var(--safe-top))] lg:rounded-t-card lg:pt-3.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={step === "pay" ? t("Back to details", "विवरण पर वापस") : t("Back to venue", "वेन्यू पर वापस")}
          className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream/40 text-ink"
        >
          <ChevronLeft className="h-[18px] w-[18px]" />
        </button>
        <div className="min-w-0">
          <h1 className="font-sans text-[15px] font-extrabold text-ink">{t("Book this venue", "यह वेन्यू बुक करें")}</h1>
          <p className="truncate text-xs text-ink">
            {venue.name}
            {venue.location ? ` · ${venue.location}` : ""}
          </p>
        </div>
      </div>

      {/* Stepper */}
      <ol className="flex items-center gap-2 bg-white px-4 pb-3.5 pt-2.5 text-xs font-bold">
        <StepDot n={1} on label={t("Details", "विवरण")} />
        <li aria-hidden="true" className={cn("h-0.5 flex-1 rounded", step === "pay" ? "bg-maroon" : "bg-cream")} />
        <StepDot n={2} on={step === "pay"} label={t("Pay & confirm", "भुगतान और पुष्टि")} />
      </ol>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-6">
        <div className="min-w-0">
          {/* Your spaces */}
          <Panel>
            <div className="flex items-center justify-between">
              <h2 className="font-sans text-[15px] font-extrabold text-ink">{t("Your spaces", "आपके स्थान")}</h2>
              <button type="button" onClick={onEditSpaces} className="focus-ring text-[12.5px] font-bold text-maroon">
                {t("Edit", "बदलें")}
              </button>
            </div>
            <dl className="mt-2.5 space-y-1.5 text-[13.5px] text-ink">
              {pickedSpaces.map((s) => (
                <BillRow key={s.id} label={spaceName(s, lang)} value={money(s.price)} />
              ))}
              {roomsSpace && roomCount > 0 && (
                <BillRow
                  label={`${spaceName(roomsSpace, lang)} × ${roomCount}`}
                  value={money(roomsSpace.price * roomCount)}
                />
              )}
            </dl>
          </Panel>

          {step === "details" ? (
            <Panel>
              <div className="flex flex-col gap-3">
                <h2 className="font-sans text-[15px] font-extrabold text-ink">{t("Event details", "इवेंट का विवरण")}</h2>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className={labelCls}>
                    <span>{t("Event date", "इवेंट की तारीख़")}</span>
                    {/* Calendar, not a bare box — this venue's taken dates are red. */}
                    <div className={cn(controlClass, "relative px-0 py-0")}>
                      <DatePicker
                        valueIso={eventDate}
                        bookedDates={bookedDates}
                        minDaysAhead={1}
                        buttonClassName="h-11 px-3 pr-9 text-sm font-normal"
                        iconClassName="right-3"
                        placeholder={t("Pick a date", "तारीख़ चुनें")}
                        ariaLabel={t("Event date", "इवेंट की तारीख़")}
                        onChange={(d) => onEventDate(isoOf(d))}
                      />
                    </div>
                  </div>
                  <label className={labelCls}>
                    {t("Guests", "मेहमान")}
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={guestRange?.[0] ?? 1}
                      max={guestRange?.[1]}
                      value={Number.isFinite(guests) ? guests : ""}
                      onChange={(e) => onGuests(e.target.value === "" ? NaN : Math.round(Number(e.target.value)))}
                      className={inputCls}
                    />
                  </label>
                </div>
                {bookedDates.length > 0 && (
                  <p className="-mt-1 text-xs text-ink">
                    {t(
                      "Dates in red are already booked at this venue.",
                      "लाल तारीख़ें इस वेन्यू पर पहले से बुक हैं।",
                    )}
                  </p>
                )}
                {guestRange && (
                  <p className="-mt-1 text-xs text-ink">
                    {t(
                      `Hosts ${guestRange[0]}–${guestRange[1]} guests`,
                      `${guestRange[0]}–${guestRange[1]} मेहमानों की क्षमता`,
                    )}
                  </p>
                )}

                <div>
                  <p className="mb-1.5 text-xs font-semibold text-ink">{t("Occasion", "अवसर")}</p>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("Occasion", "अवसर")}>
                    {OCCASION_CHIPS.map((o) => {
                      const on = occasionId === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => onOccasion(o.id)}
                          className={cn(
                            "focus-ring h-[34px] rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors",
                            on ? "border-maroon bg-cream/40 text-maroon" : "border-cream bg-white text-ink",
                          )}
                        >
                          {t(o.en, o.hi)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className={labelCls}>
                  {t("Full name", "पूरा नाम")}
                  <Input
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => onName(e.target.value)}
                    placeholder={t("Your name", "आपका नाम")}
                    className={inputCls}
                  />
                </label>
                <label className={labelCls}>
                  {t("Phone", "फ़ोन")}
                  <span className="flex h-11 overflow-hidden rounded-control border border-cream-3 bg-cream/40 transition-colors focus-within:border-maroon focus-within:bg-white focus-within:ring-2 focus-within:ring-maroon/25">
                    <span className="flex items-center border-r border-cream-3 px-3 text-sm font-semibold">+91</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      value={customerPhone}
                      onChange={(e) => onPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder={t("10-digit mobile", "10 अंकों का मोबाइल")}
                      className="min-w-0 flex-1 bg-transparent px-3 text-sm font-normal text-ink outline-none"
                    />
                  </span>
                </label>

                {detailsError && (
                  <p role="alert" className="text-sm font-semibold text-maroon">
                    {detailsError}
                  </p>
                )}
              </div>
            </Panel>
          ) : (
            <Panel>
              <h2 className="font-sans mb-1 text-[15px] font-extrabold text-ink">{t("Pay & confirm", "भुगतान और पुष्टि")}</h2>
              {payPanel}
            </Panel>
          )}

          <div className="lg:hidden">{bill}</div>

          <p className="mt-2 flex gap-2 px-4 pt-1 text-[11.5px] leading-snug text-ink lg:px-1">
            <ShieldIcon className="mt-px h-4 w-4 shrink-0 text-maroon" />
            {t(
              "Advance is adjusted in your final bill. Dates are confirmed once the venue accepts.",
              "एडवांस आपके अंतिम बिल में समायोजित होता है। वेन्यू के स्वीकार करते ही तारीख़ पक्की होती है।",
            )}
          </p>
        </div>

        {/* Desktop: bill + pay button stay in view */}
        <aside className="hidden lg:sticky lg:top-28 lg:block">
          {bill}
          {step === "details" && <div className="mt-3">{payBar}</div>}
        </aside>
      </div>

      {/* Phone: sticky pay bar (details step only — payment has its own buttons) */}
      {step === "details" && (
        <div
          ref={dockRef}
          className="fixed inset-x-0 bottom-0 z-40 rounded-t-sheet bg-white px-3.5 pb-[calc(1rem+var(--safe-bottom))] pt-3 shadow-pop-up lg:hidden"
        >
          <div className="mx-auto max-w-2xl">{payBar}</div>
        </div>
      )}
    </section>
  );
}

function StepDot({ n, on, label }: { n: number; on: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span
        className={cn(
          "inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px]",
          on ? "bg-maroon text-white" : "bg-cream text-ink",
        )}
      >
        {n}
      </span>
      <span className="text-ink" aria-current={on ? "step" : undefined}>
        {label}
      </span>
    </li>
  );
}

function BillRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", strong && "text-[14.5px] font-extrabold")}>
      <dt className="min-w-0">{label}</dt>
      <dd className={cn("shrink-0", !strong && "font-semibold")}>{value}</dd>
    </div>
  );
}

/** Step 2 — payment method, UPI / QR proof, then confirm (logic unchanged). */
function PaymentPanel({
  t,
  payMethod,
  onPayMethod,
  choice,
  onChoice,
  advanceAmount,
  total,
  amount,
  paidAmount,
  merchant,
  qrSrc,
  upiUri,
  copied,
  onCopied,
  txnId,
  onTxnId,
  paying,
  onMarkPaid,
  gatewayOn,
  manualOn,
  onPayOnline,
  payError,
  confirming,
  awaitingMatch,
  onConfirm,
}: {
  t: T;
  payMethod: OrderPaymentMethod;
  onPayMethod: (m: OrderPaymentMethod) => void;
  choice: "advance" | "full";
  onChoice: (c: "advance" | "full") => void;
  advanceAmount: number;
  total: number;
  amount: number;
  paidAmount: number;
  merchant: UpiPayeeConfig;
  qrSrc: string;
  upiUri: string;
  copied: boolean;
  onCopied: () => void;
  txnId: string;
  onTxnId: (s: string) => void;
  paying: boolean;
  onMarkPaid: () => void;
  gatewayOn: boolean;
  manualOn: boolean;
  onPayOnline: () => void;
  payError: string;
  confirming: boolean;
  awaitingMatch: boolean;
  onConfirm: () => void;
}) {
  const online = isOnlineMethod(payMethod);
  const option = (active: boolean) =>
    cn(
      "flex rounded-card border px-4 py-3 text-left transition-colors",
      active ? "border-maroon bg-cream/30 ring-2 ring-maroon" : "border-cream bg-white hover:bg-cream/20",
    );

  return (
    <div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {ORDER_PAYMENT_METHODS.filter(
          (m) => (gatewayOn || m !== "Razorpay") && (manualOn || (m !== "UPI" && m !== "QR")),
        ).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={payMethod === m}
            onClick={() => onPayMethod(m)}
            className={cn(option(payMethod === m), "flex-col")}
          >
            <span className="text-sm font-semibold text-ink">
              {t(ORDER_PAYMENT_LABELS[m].en, ORDER_PAYMENT_LABELS[m].hi)}
            </span>
            <span className="mt-0.5 text-xs text-ink">
              {t(ORDER_PAYMENT_HINTS[m].en, ORDER_PAYMENT_HINTS[m].hi)}
            </span>
          </button>
        ))}
      </div>

      {paidAmount > 0 ? (
        <div className="mt-4 rounded-card border border-maroon bg-white p-4">
          <p className="text-sm font-bold text-maroon">
            ✓ {t("Payment received", "भुगतान प्राप्त हुआ")}: {money(paidAmount)}
          </p>
          {total - paidAmount > 0 && (
            <p className="mt-1 text-xs text-ink">
              {t("Balance due:", "शेष राशि:")} {money(total - paidAmount)}{" "}
              {t("— collected before the event.", "— इवेंट से पहले ली जाएगी।")}
            </p>
          )}
        </div>
      ) : online ? (
        <>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {(
              [
                ["advance", t("Pay 10% advance", "10% एडवांस दें"), advanceAmount],
                ["full", t("Pay in full", "पूरा भुगतान"), total],
              ] as const
            ).map(([id, label, amt]) => (
              <button
                key={id}
                type="button"
                aria-pressed={choice === id}
                onClick={() => onChoice(id)}
                className={cn(option(choice === id), "items-center justify-between gap-2")}
              >
                <span className="text-sm font-semibold text-ink">{label}</span>
                <span className="text-sm font-bold text-maroon">{money(amt)}</span>
              </button>
            ))}
          </div>

          {payMethod === "Razorpay" ? (
            <div className="mt-4">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={onPayOnline}
                loading={paying}
                disabled={paying}
              >
                {paying ? t("Opening payment…", "भुगतान खुल रहा है…") : `${t("Pay", "भुगतान करें")} ${money(amount)} ${t("online", "ऑनलाइन")}`}
              </Button>
              <p className="mt-2 text-center text-xs text-ink">
                {t(
                  "UPI, cards & netbanking · secured by Razorpay. Your booking is confirmed as soon as the payment goes through.",
                  "UPI, कार्ड और नेटबैंकिंग · Razorpay द्वारा सुरक्षित। भुगतान होते ही आपकी बुकिंग पक्की हो जाएगी।",
                )}
              </p>
            </div>
          ) : payMethod === "QR" ? (
            <div className="mt-4 flex flex-col items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={merchant.qrImage || qrSrc}
                alt={t("UPI payment QR", "UPI भुगतान QR")}
                width={176}
                height={176}
                className="h-44 w-44 rounded-control border border-cream bg-white object-contain p-2"
              />
              {merchant.qrImage && (
                <p className="text-xs text-ink">
                  {t(`Enter ${money(amount)} in your UPI app.`, `अपने UPI ऐप में ${money(amount)} दर्ज करें।`)}
                </p>
              )}
              <p className="text-sm font-semibold text-ink">{merchant.vpa}</p>
              <Button href={upiUri} variant="secondary" size="sm" className="sm:hidden">
                {t("Open UPI app", "UPI ऐप खोलें")}
              </Button>
            </div>
          ) : (
            <div className="mt-4">
              <p className="text-sm text-ink">{t("Pay to this UPI ID", "इस UPI आईडी पर भुगतान करें")}</p>
              <div className="no-scrollbar mt-2 flex flex-nowrap items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible">
                <span className="shrink-0 whitespace-nowrap rounded-control border border-cream bg-cream/30 px-4 py-2 text-sm font-semibold text-ink">
                  {merchant.vpa}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    navigator.clipboard?.writeText(merchant.vpa).then(onCopied, () => {});
                  }}
                >
                  {copied ? t("Copied", "कॉपी हो गया") : t("Copy", "कॉपी")}
                </Button>
                <Button href={upiUri} variant="primary" size="sm" className="shrink-0">
                  {t("Open UPI app", "UPI ऐप खोलें")}
                </Button>
              </div>
            </div>
          )}

          {payMethod !== "Razorpay" && (
          <>
          <div className="mt-4">
            <label htmlFor="venue-upi-txn-id" className="text-sm font-semibold text-ink">
              {t("UPI payment ID", "UPI पेमेंट आईडी")}
            </label>
            <Input
              id="venue-upi-txn-id"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={txnId}
              onChange={(e) => onTxnId(e.target.value)}
              placeholder={t("12-digit UPI reference / UTR", "12-अंकों का UPI रेफ़रेंस / UTR")}
              className="mt-1.5"
            />
            <p className="mt-1.5 text-xs text-ink">
              {t(
                "After paying, enter the reference number your UPI app shows so we can match your payment.",
                "भुगतान के बाद अपने UPI ऐप में दिखने वाला रेफ़रेंस नंबर दर्ज करें ताकि हम आपका भुगतान मिला सकें।",
              )}
            </p>
          </div>

          <Button
            variant="primary"
            fullWidth
            onClick={onMarkPaid}
            loading={paying}
            disabled={paying || !isValidTxnId(txnId)}
            className="mt-4"
          >
            {paying ? t("Saving…", "सेव हो रहा है…") : `${t("I've paid", "मैंने भुगतान कर दिया")} ${money(amount)}`}
          </Button>
          <p className="mt-2 text-xs text-ink">
            {t("Rather pay later? Choose “Bhojpatra connects you” above.", "बाद में भुगतान करना है? ऊपर “भोजपत्र आपसे संपर्क करेगा” चुनें।")}
          </p>
          </>
          )}
        </>
      ) : (
        <div className="mt-4 rounded-card border border-cream bg-cream/30 p-4 text-sm text-ink">
          {t(
            "No payment now — confirm and our team will call you to arrange the most convenient way to pay.",
            "अभी कोई भुगतान नहीं — पुष्टि करें और हमारी टीम भुगतान का सुविधाजनक तरीका तय करने के लिए कॉल करेगी।",
          )}
        </div>
      )}

      {payError && (
        <p role="alert" className="mt-3 text-sm font-semibold text-maroon">
          {payError}
        </p>
      )}

      {/* "Confirm booking" saves the order with whatever is paid so far. With
          an online method picked and nothing paid yet it sat under "Pay ₹X
          online" as an ambiguous second CTA that really booked WITHOUT paying
          — recorded as an unpaid Razorpay/UPI order. Like CheckoutPanel, it
          now shows only for the pay-later method ("Bhojpatra connects you",
          the pay-later route right above), once a payment is recorded, or
          after a Razorpay verify failure, whose error tells the guest to tap
          it so the team can match the payment. */}
      {(!online || paidAmount > 0 || awaitingMatch) && (
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={onConfirm}
          loading={confirming}
          disabled={confirming}
          className="mt-4"
        >
          {confirming ? t("Confirming…", "पुष्टि हो रही है…") : t("Confirm booking", "बुकिंग पक्की करें")}
        </Button>
      )}
    </div>
  );
}

function DonePanel({
  t,
  bookingId,
  venue,
  spacesLabel,
  eventDate,
  guests,
  cityLabel,
  grandTotal,
  paidAmount,
  onDownload,
}: {
  t: T;
  bookingId: string;
  venue: BookableVenue;
  /** Everything booked, in one line — "Banquet Hall + 2 rooms". */
  spacesLabel: string;
  eventDate: string;
  guests: number;
  cityLabel: string;
  grandTotal: number;
  paidAmount: number;
  onDownload: () => void;
}) {
  const balance = Math.max(0, Math.round(grandTotal) - paidAmount);
  const rows: [string, string][] = [
    [t("Venue", "वेन्यू"), venue.name],
    [t("Spaces", "स्थान"), spacesLabel || "—"],
    [t("Date", "तारीख़"), eventDate ? formatEventDate(eventDate) : "—"],
    [t("Guests", "मेहमान"), String(guests)],
    [t("City", "शहर"), cityLabel],
    [t("Total", "कुल"), money(grandTotal)],
    ...(paidAmount > 0 ? [[t("Paid", "भुगतान"), money(paidAmount)] as [string, string]] : []),
    ...(balance > 0 ? [[t("Balance", "शेष"), money(balance)] as [string, string]] : []),
  ];
  return (
    <div className="rounded-card border border-maroon bg-white p-6 shadow-card">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream text-3xl text-maroon" aria-hidden="true">
        <LineIcon name="check" className="h-[1em] w-[1em]" />
      </span>
      <h2 className="mt-4 font-display text-2xl text-ink">{t("Venue booked!", "वेन्यू बुक हो गया!")}</h2>
      <p className="mt-1 text-sm text-ink">
        {t("Booking reference", "बुकिंग संदर्भ")}: <span className="font-semibold text-maroon">{bookingId}</span>
      </p>
      <dl className="mt-5 space-y-2 rounded-card border border-cream bg-cream/20 p-4 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-ink">{k}</dt>
            <dd className="max-w-[60%] text-right font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-ink">
        {t(
          "Your date is confirmed once the venue accepts — we'll call you on the number you gave.",
          "वेन्यू के स्वीकार करते ही आपकी तारीख़ पक्की होगी — हम आपके दिए नंबर पर कॉल करेंगे।",
        )}
      </p>
      <div className="mt-5 flex flex-col gap-3">
        <Button variant="primary" size="lg" fullWidth onClick={onDownload} leftIcon={<LineIcon name="download" className="h-4 w-4" />}>
          {t("Download invoice", "इनवॉइस डाउनलोड करें")}
        </Button>
        <Button href="/bookings" variant="secondary" size="lg" fullWidth>
          {t("View in My Bookings", "मेरी बुकिंग में देखें")}
        </Button>
      </div>
      <p className="mt-5 text-center text-xs text-ink">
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

/* ── Small pieces + icons ─────────────────────────────────────────────────── */

function RoundButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="focus-ring flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-ink shadow-sm transition active:scale-90"
    >
      {children}
    </button>
  );
}

type IconProps = { className?: string };
const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function ChevronLeft({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} strokeWidth={2.2} aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}
function ChevronRight({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} strokeWidth={2.4} aria-hidden="true">
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}
function ShareIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden="true">
      <path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7" />
      <path d="M16 6l-4-4-4 4" />
      <path d="M12 2v14" />
    </svg>
  );
}
function StarGlyph({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
    </svg>
  );
}
function CalendarTickIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M8 2v4M16 2v4M3 10h18" />
      <path d="M9 15l2 2 4-4" />
    </svg>
  );
}
function CheckIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} strokeWidth={2.4} aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}
function CateringIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} strokeWidth={1.8} aria-hidden="true">
      <path d="M3 11h18M5 11a7 7 0 0114 0M12 4V3M4 15h16l-1 4H5z" />
    </svg>
  );
}
function GiftIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} strokeWidth={1.8} aria-hidden="true">
      <rect x="3" y="8" width="18" height="13" rx="1" />
      <path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1" />
    </svg>
  );
}
function PinIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}
function ChatIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden="true">
      <path d="M21 12a8 8 0 01-11.8 7L4 20l1.1-4.6A8 8 0 1121 12z" />
    </svg>
  );
}
function PhoneIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden="true">
      <path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7l.5 3a2 2 0 01-.6 1.8L7.7 9.8a16 16 0 006 6l1.3-1.3a2 2 0 011.8-.6l3 .5a2 2 0 011.7 2z" />
    </svg>
  );
}
function VisitIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden="true">
      <path d="M3 21h18M5 21V8l7-5 7 5v13M10 21v-6h4v6" />
    </svg>
  );
}
function ShieldIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}
