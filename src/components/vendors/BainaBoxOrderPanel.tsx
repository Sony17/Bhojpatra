"use client";

import { LineIcon } from "@/components/glyphs";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { photoNeedsUnoptimized } from "@/lib/photoLinks";
import Link from "next/link";
import DatePicker from "@/components/DatePicker";
import LoginGate from "@/components/auth/LoginGate";
import { useLang } from "@/lib/i18n";
import { useSessionStatus } from "@/lib/session";
import { Button, Input, QuantitySelector } from "@/components/ui";
import { DEFAULT_VENDOR_LEAD_DAYS } from "@/lib/data";
import type { BainaOrderVendor } from "@/lib/bainaBoxData";
import { BAINA_MIN_BOXES, bookingRef } from "@/lib/bookingPricing";
import SellerDetailsCard from "@/components/booking/shared/SellerDetails";
import { getBookingSalt, rotateBookingSalt } from "@/lib/bookingSalt";
import { RazorpayCheckoutError, startRazorpayCheckout } from "@/lib/razorpayCheckout";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** `YYYY-MM-DD` → "05 Sep 2026" (same display shape the booking wizard uses). */
function formatEventDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr || "—";
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
}

/** The city part of a "Locality, City" location string (for the order record). */
function cityOf(location: string): string {
  const parts = location.split(",").map((s) => s.trim()).filter(Boolean);
  return parts[parts.length - 1] || location;
}

/** `BHJ-B` reference from this browser's booking salt + the order's content —
 *  doubling as an idempotency key (a double-tap or retry upserts the same
 *  record) while staying unique across customers. */
function orderRef(seed: string): string {
  return bookingRef(getBookingSalt(), seed, "BHJ-B");
}

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

/** How an ordered line reads in the summary and on the receipt. A vendor sells
 *  the same box in several sizes, so the size has to ride along with the name —
 *  except when it adds nothing ("Kaju Katli (Box)"). */
function lineLabel(l: { name: string; unit: string }): string {
  return l.unit.trim().toLowerCase() === "box" ? l.name : `${l.name} · ${l.unit}`;
}

/**
 * The Baina Box order flow — pick boxes with a quantity stepper, choose a
 * delivery date and confirm. Unlike the feast wizard (per-plate catering with a
 * guest minimum), boxes are ordered per box at the card price, with a
 * minimum of BAINA_MIN_BOXES boxes across the basket (server enforces it too). Confirmed orders post to
 * /api/bookings ("Bhojpatra connects you" — nothing collected online; our team
 * calls to arrange payment & delivery), so they land in My Bookings, the admin
 * console and the confirmation emails like any other booking.
 *
 * Any live vendor who published a box menu in their dashboard sells through
 * this panel, rendered on their own profile page.
 */
export default function BainaBoxOrderPanel({
  data,
  heading,
  allHref,
  compact = false,
  groupSizes = false,
}: {
  data: BainaOrderVendor;
  /** Section heading over the box grid. Defaults to "Order Sweets & Boxes". */
  heading?: string;
  /** When set, a "View All →" link beside the heading (the curated storefronts
   *  point it at the Baina Box marketplace; a live vendor has nowhere to go). */
  allHref?: string;
  /** Standalone listing page (/vendors/:id/baina): no profile-section
   *  divider / big top gap above the grid. */
  compact?: boolean;
  /** With `compact`: one card per box with its sizes as pills (the caterer
   *  storefront's Baina tab), instead of one card per size. Every size is
   *  still its own order line. */
  groupSizes?: boolean;
}) {
  const { t } = useLang();
  // null = signed out, undefined = still resolving — the tri-state keeps the
  // login gate from flashing for an already signed-in customer.
  const session = useSessionStatus();

  const [qty, setQty] = useState<Record<string, number>>({});
  const [dateIso, setDateIso] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  // Contact fields start blank and adopt the session's details unless the
  // customer already typed something (edits always win over prefill).
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean; phone?: boolean }>({});
  const effName = touched.name ? name : name || session?.name || "";
  const effEmail = touched.email ? email : email || session?.email || "";
  // The phone on file: the account's own, else the one on their latest
  // booking (same source the stall wizard reads back).
  const [lastBookingPhone, setLastBookingPhone] = useState("");
  const signedIn = Boolean(session);
  const accountPhone = session?.phone ?? "";
  useEffect(() => {
    if (!signedIn || accountPhone) return;
    let active = true;
    fetch("/api/bookings/mine")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { orders?: { phone?: string }[] } | null) => {
        const p = (data?.orders ?? []).find((o) => o.phone?.trim())?.phone?.trim();
        if (active && p) setLastBookingPhone(p);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [signedIn, accountPhone]);
  const effPhone = touched.phone ? phone : phone || accountPhone || lastBookingPhone;

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<{ id: string; amount: number; paid: number } | null>(
    null,
  );
  // Razorpay is offered only when the gateway is configured (the publishable
  // key id is on the public payment settings); otherwise pay-later only.
  const [gatewayOn, setGatewayOn] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/admin/payment-settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: { razorpayKeyId?: string } | null) => {
        if (live && cfg?.razorpayKeyId) setGatewayOn(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const lines = useMemo(
    () =>
      data.products
        .map((p) => ({ ...p, qty: qty[p.id] ?? 0 }))
        .filter((p) => p.qty > 0),
    [data.products, qty],
  );
  const totalBoxes = lines.reduce((n, l) => n + l.qty, 0);
  const totalAmount = lines.reduce((n, l) => n + l.qty * l.price, 0);

  /** Orders start at BAINA_MIN_BOXES, so the stepper does too: the first
   *  "+" on a box tops the basket straight up to the minimum, and a "−" that
   *  would take the basket under it removes that box instead of creeping
   *  down one at a time. */
  const setCount = (id: string, next: number) =>
    setQty((m) => {
      const prev = m[id] ?? 0;
      const others = Object.entries(m).reduce(
        (n, [k, v]) => (k === id ? n : n + (v || 0)),
        0,
      );
      let n = next;
      if (prev === 0 && n > 0) n = Math.max(n, BAINA_MIN_BOXES - others);
      else if (n < prev && others + n < BAINA_MIN_BOXES) n = 0;
      return { ...m, [id]: n };
    });

  // groupSizes: products are `b<box>-<size>` lines; fold each box's sizes
  // into one card. Labels like "1 kg box box" (custom sizes) read "1 kg", and
  // a size the vendor listed twice shows once.
  const [pickedSize, setPickedSize] = useState<Record<string, string>>({});
  const sizeGroups = useMemo(() => {
    const out: { key: string; items: BainaOrderVendor["products"]; labels: string[] }[] = [];
    for (const prod of data.products) {
      const key = prod.id.split("-")[0];
      const label = prod.unit.replace(/(\s*box)+$/i, "").trim() || prod.unit;
      let g = out.find((x) => x.key === key);
      if (!g) out.push((g = { key, items: [], labels: [] }));
      if (g.labels.includes(label)) continue;
      g.items.push(prod);
      g.labels.push(label);
    }
    return out;
  }, [data.products]);

  /** `online` pays the full total through Razorpay before the order is
   *  placed; `later` is the pay-later "Bhojpatra connects you" order. */
  const handleConfirm = async (mode: "online" | "later" = "later") => {
    setError("");
    if (totalBoxes === 0) {
      setError(t("Add at least one box above.", "ऊपर कम से कम एक डिब्बा जोड़ें।"));
      return;
    }
    if (totalBoxes < BAINA_MIN_BOXES) {
      setError(
        t(
          `Baina Box orders start at ${BAINA_MIN_BOXES} boxes — add ${BAINA_MIN_BOXES - totalBoxes} more.`,
          `बैना बॉक्स ऑर्डर कम से कम ${BAINA_MIN_BOXES} डिब्बों का है — ${BAINA_MIN_BOXES - totalBoxes} और जोड़ें।`,
        ),
      );
      return;
    }
    if (!dateIso) {
      setError(t("Pick a delivery date.", "डिलीवरी की तारीख़ चुनें।"));
      return;
    }
    if (!effName.trim()) {
      setError(t("Please enter your name.", "कृपया अपना नाम दर्ज करें।"));
      return;
    }
    if (effPhone.replace(/\D/g, "").length < 10) {
      setError(
        t("That phone number doesn't look quite right — please check it.", "यह फ़ोन नंबर सही नहीं लग रहा — कृपया जाँच लें।"),
      );
      return;
    }
    if (!isValidEmail(effEmail)) {
      setError(
        t("That email doesn't look quite right — please check it.", "यह ईमेल सही नहीं लग रहा — कृपया जाँच लें।"),
      );
      return;
    }

    const id = orderRef(
      [data.vendorId, dateIso, ...lines.map((l) => `${l.id}x${l.qty}`)].join("|"),
    );
    const receipt = [
      "BHOJPATRA — BAINA BOX ORDER",
      `Booking ID: ${id}`,
      `Brand: ${data.name} (${data.location})`,
      `Delivery date: ${formatEventDate(dateIso)}`,
      ...(address.trim() ? [`Deliver to: ${address.trim()}`] : []),
      "",
      ...lines.map(
        (l) =>
          `${lineLabel(l)} — ${l.qty} × ₹${l.price.toLocaleString("en-IN")} = ₹${(
            l.qty * l.price
          ).toLocaleString("en-IN")}`,
      ),
      "",
      `Total (${totalBoxes} ${totalBoxes === 1 ? "box" : "boxes"}): ₹${totalAmount.toLocaleString("en-IN")}`,
      mode === "online"
        ? "Payment: paid online in full (Razorpay)."
        : "Payment: Bhojpatra connects you — our team calls to arrange payment & delivery.",
    ].join("\n");

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          customer: effName.trim(),
          phone: effPhone.trim(),
          email: effEmail.trim(),
          occasion: "Baina Box",
          date: formatEventDate(dateIso),
          eventDateISO: dateIso,
          packageId: "custom",
          // Box count stands in for guests on a per-box order — the receipt
          // and amount carry the real story.
          guests: totalBoxes,
          vendor: data.name,
          city: cityOf(data.location),
          venue: address.trim() || undefined,
          amount: totalAmount,
          paymentMethod: mode === "online" ? "Razorpay" : "Connect",
          // Online: store the order Pending BEFORE money moves, so the
          // payment always lands on an order that exists (server re-prices
          // it from bainaLines first).
          ...(mode === "online" ? { intent: "pay" } : {}),
          bainaLines: lines.map((l) => ({ id: l.id, qty: l.qty })),
          vendors: [{ id: data.vendorId, name: data.name }],
          receipt,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(
          body?.error ??
            t(
              "Couldn't place your order. Please try again.",
              "आपका ऑर्डर नहीं हो सका। कृपया पुनः प्रयास करें।",
            ),
        );
        return;
      }
      if (mode === "online") {
        try {
          const result = await startRazorpayCheckout({
            bookingId: id,
            amount: totalAmount,
            purpose: "full",
            note: `Bhojpatra ${id} · Baina Box`,
            customerName: effName.trim(),
            customerEmail: effEmail.trim(),
            customerPhone: effPhone.trim(),
          });
          setPlaced({ id, amount: totalAmount, paid: result.amountPaid });
          rotateBookingSalt();
        } catch (err) {
          if (err instanceof RazorpayCheckoutError && err.code === "dismissed") {
            setError(
              t(
                "Payment cancelled — nothing was charged. Tap Pay to try again.",
                "भुगतान रद्द हुआ — कोई पैसा नहीं कटा। फिर से कोशिश करने के लिए भुगतान दबाएँ।",
              ),
            );
          } else if (err instanceof RazorpayCheckoutError && err.code === "verify") {
            setError(
              t(
                `Your payment went through but we couldn't confirm it yet — please don't pay again. Our team will confirm it shortly. Booking ID: ${id}${err.info.paymentId ? `, payment ref: ${err.info.paymentId}` : ""}.`,
                `आपका भुगतान हो गया है पर अभी पुष्टि नहीं हो सकी — कृपया दोबारा भुगतान न करें। हमारी टीम जल्द पुष्टि करेगी। बुकिंग आईडी: ${id}।`,
              ),
            );
          } else {
            setError(
              err instanceof Error && err.message
                ? `${t("Payment didn't go through", "भुगतान नहीं हो सका")}: ${err.message}`
                : t("Payment didn't go through. Please try again.", "भुगतान नहीं हो सका। कृपया पुनः प्रयास करें।"),
            );
          }
        }
        return;
      }
      setPlaced({ id, amount: totalAmount, paid: 0 });
      rotateBookingSalt();
    } catch {
      setError(
        t(
          "Network error. Please check your connection and try again.",
          "नेटवर्क त्रुटि। कृपया अपना कनेक्शन जाँचें और पुनः प्रयास करें।",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Confirmed — replace the panel with the order summary ─────────── */
  if (placed) {
    return (
      <div className={compact ? "mt-5" : "mt-12 border-t border-cream-3 pt-8"} id="baina-order">
        <div className="mx-auto max-w-lg rounded-card border border-maroon/15 bg-cream/40 p-6 text-center sm:p-8">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-maroon text-2xl text-cream">
            ✓
          </span>
          <h2 className="mt-4 font-display text-2xl font-bold text-maroon">
            {t("Order placed!", "ऑर्डर हो गया!")}
          </h2>
          <p className="mt-2 text-sm text-ink-soft">
            {placed.paid > 0
              ? t(
                  `Paid ₹${placed.paid.toLocaleString("en-IN")} online. Your Baina Box order with ${data.name} is confirmed — our team will call you to arrange delivery.`,
                  `₹${placed.paid.toLocaleString("en-IN")} का ऑनलाइन भुगतान हो गया। ${data.name} के साथ आपका बैना बॉक्स ऑर्डर कन्फर्म है — डिलीवरी के लिए हमारी टीम कॉल करेगी।`,
                )
              : t(
                  `Your Baina Box order with ${data.name} is placed. Our team will call you to arrange payment & delivery.`,
                  `${data.name} के साथ आपका बैना बॉक्स ऑर्डर हो गया है। भुगतान और डिलीवरी के लिए हमारी टीम आपको कॉल करेगी।`,
                )}
          </p>
          <p className="mt-4 text-sm text-ink">
            <span className="font-semibold">{t("Booking ID", "बुकिंग आईडी")}:</span>{" "}
            {placed.id}
            <span className="mx-2 text-ink-soft">·</span>
            <span className="font-semibold">₹{placed.amount.toLocaleString("en-IN")}</span>
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button href="/bookings">{t("View My Bookings", "मेरी बुकिंग देखें")}</Button>
            <Button
              variant="secondary"
              onClick={() => {
                setPlaced(null);
                setQty({});
              }}
            >
              {t("Order more boxes", "और डिब्बे ऑर्डर करें")}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* ── Boxes & sweets grid — pick quantities ─────────────────────── */}
      <div className={compact ? "mt-5" : "mt-12 border-t border-cream-3 pt-8"}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-maroon sm:text-2xl">
            {heading ?? t("Order Sweets & Boxes", "मिठाई और डिब्बे ऑर्डर करें")}
          </h2>
          {allHref && (
            <Link
              href={allHref}
              className="text-xs font-semibold text-maroon transition hover:underline sm:text-sm"
            >
              {t("View All →", "सभी देखें →")}
            </Link>
          )}
        </div>

        <div
          role="note"
          className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-card bg-maroon px-4 py-3 text-sm text-white"
        >
          <strong className="font-bold">
            {t(
              `Minimum order: ${BAINA_MIN_BOXES} boxes`,
              `न्यूनतम ऑर्डर: ${BAINA_MIN_BOXES} डिब्बे`,
            )}
          </strong>
          <span className="text-cream">
            {t(
              `Mix any boxes and sizes. Tap + and we start you at ${BAINA_MIN_BOXES}.`,
              `कोई भी डिब्बे और साइज़ मिलाएँ। + दबाते ही ${BAINA_MIN_BOXES} से शुरू होगा।`,
            )}
          </span>
        </div>

        <div
          className={
            compact
              ? "mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4"
              : "mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"
          }
        >
          {compact && groupSizes ? sizeGroups.map((g) => {
            const prod = g.items.find((p) => p.id === pickedSize[g.key]) ?? g.items[0];
            const count = qty[prod.id] ?? 0;
            const anyInOrder = g.items.some((p) => (qty[p.id] ?? 0) > 0);
            return (
              <div
                key={g.key}
                className={`flex gap-3 rounded-2xl border bg-white p-2.5 transition ${
                  anyInOrder ? "border-maroon" : "border-cream-3"
                }`}
              >
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-cream/40 sm:h-28 sm:w-28">
                  {prod.image ? (
                    <Image
                      src={prod.image}
                      alt={prod.name}
                      unoptimized={photoNeedsUnoptimized(prod.image)}
                      fill
                      sizes="112px"
                      className="object-cover"
                    />
                  ) : (
                    <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-2xl text-maroon"><LineIcon name="gift" className="h-[1em] w-[1em]" /></span>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <h3 className="line-clamp-2 text-sm font-bold capitalize leading-snug text-ink">
                    {prod.name.toLowerCase()}
                  </h3>
                  {prod.desc && (
                    <p className="mt-0.5 line-clamp-2 text-xs capitalize leading-snug text-ink-soft">
                      {prod.desc.toLowerCase()}
                    </p>
                  )}
                  {g.items.length > 1 && (
                    <div role="radiogroup" aria-label={t("Box size", "बॉक्स साइज़")} className="mt-2 flex flex-wrap gap-1.5">
                      {g.items.map((p, i) => {
                        const on = p.id === prod.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => setPickedSize((m) => ({ ...m, [g.key]: p.id }))}
                            className={`h-7 rounded-full border px-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon ${
                              on ? "border-maroon bg-cream text-maroon" : "border-cream-3 bg-white text-ink hover:border-maroon"
                            }`}
                          >
                            {g.labels[i]}
                            {(qty[p.id] ?? 0) > 0 && <span className="ml-1 text-maroon">×{qty[p.id]}</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <p className="min-w-0 leading-tight">
                      <span className="text-base font-bold text-ink">₹{prod.price.toLocaleString("en-IN")}</span>
                      {g.items.length === 1 && (
                        <span className="block truncate text-xs text-ink-soft">{g.labels[0]}</span>
                      )}
                    </p>
                    {count === 0 ? (
                      <button
                        type="button"
                        onClick={() => setCount(prod.id, 1)}
                        className="h-9 shrink-0 rounded-lg border border-maroon bg-white px-4 text-sm font-extrabold text-maroon transition-colors hover:bg-cream active:bg-maroon active:text-white"
                      >
                        {t("ADD", "जोड़ें")}
                      </button>
                    ) : (
                      <QuantitySelector
                        value={count}
                        onChange={(n) => setCount(prod.id, n)}
                        min={0}
                        max={200}
                        size="sm"
                        label={`${prod.name} ${g.labels[g.items.indexOf(prod)]}`}
                        className="shrink-0"
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          }) : data.products.map((prod) => {
            const count = qty[prod.id] ?? 0;
            if (compact) {
              // Standalone listing (/vendors/:id/baina): horizontal row —
              // photo left; name, contents, then price + Add on one line.
              return (
                <div
                  key={prod.id}
                  className={`flex gap-3 rounded-2xl border bg-white p-2.5 transition ${
                    count > 0 ? "border-maroon" : "border-cream"
                  }`}
                >
                  <div className="relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-xl bg-cream/40 sm:h-28 sm:w-28">
                    {prod.image ? (
                      <Image
                        src={prod.image}
                        alt={prod.name}
                        unoptimized={photoNeedsUnoptimized(prod.image)}
                        fill
                        sizes="112px"
                        className="object-cover"
                      />
                    ) : (
                      <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-2xl text-maroon"><LineIcon name="gift" className="h-[1em] w-[1em]" /></span>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <h3 className="line-clamp-2 font-sans text-[13px] font-bold capitalize leading-snug text-ink sm:text-sm">
                      {prod.name.toLowerCase()}
                    </h3>
                    {prod.desc && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] capitalize leading-snug text-ink/70">
                        {prod.desc.toLowerCase()}
                      </p>
                    )}
                    <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
                      <p className="min-w-0 leading-tight">
                        <span className="text-[15px] font-bold text-maroon">₹{prod.price.toLocaleString("en-IN")}</span>
                        <span className="block truncate text-[10.5px] text-ink/70">{prod.unit}</span>
                      </p>
                      {count === 0 ? (
                        <button
                          type="button"
                          onClick={() => setCount(prod.id, 1)}
                          className="h-8 shrink-0 rounded-lg border border-maroon bg-white px-4 text-xs font-bold text-maroon transition-colors active:bg-maroon active:text-white"
                        >
                          {t("ADD", "जोड़ें")}
                        </button>
                      ) : (
                        <QuantitySelector
                          value={count}
                          onChange={(n) => setCount(prod.id, n)}
                          min={0}
                          max={200}
                          size="sm"
                          label={prod.name}
                          className="shrink-0"
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            }
            return (
              <div
                key={prod.id}
                className={`group flex overflow-hidden rounded-card border bg-white p-3 shadow-sm transition hover:shadow-card ${
                  compact ? "flex-row gap-3" : "flex-col"
                } ${
                  count > 0 ? "border-maroon/40" : "border-cream-3 hover:border-maroon/20"
                }`}
              >
                <div
                  className={`relative overflow-hidden rounded-lg bg-cream ${
                    compact ? "aspect-square w-28 shrink-0 self-start sm:w-32" : "aspect-[4/3] w-full"
                  }`}
                >
                  {prod.image ? (
                    <Image
                      src={prod.image}
                      alt={prod.name}
                      unoptimized={photoNeedsUnoptimized(prod.image)}
                      fill
                      sizes={compact ? "128px" : "(min-width: 640px) 250px, 180px"}
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    // A vendor-published box with no photo — keep the tile's
                    // shape rather than collapsing the grid row.
                    <span
                      aria-hidden="true"
                      className="flex h-full w-full items-center justify-center text-2xl text-maroon/40"
                    >
                      <LineIcon name="gift" className="h-[1em] w-[1em]" />
                    </span>
                  )}
                </div>
                <div className={`flex min-w-0 flex-1 flex-col justify-between ${compact ? "" : "mt-3"}`}>
                  <div>
                    <h3 className="font-sans text-sm font-bold text-ink">
                      {prod.name}
                    </h3>
                    {prod.desc && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-soft">
                        {prod.desc}
                      </p>
                    )}
                    <p className="mt-1 font-display text-base font-bold text-maroon">
                      ₹{prod.price.toLocaleString("en-IN")}{" "}
                      <span className="text-xs font-normal text-ink-soft">
                        / {prod.unit}
                      </span>
                    </p>
                  </div>
                  {count === 0 ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setCount(prod.id, 1)}
                      className={`border-maroon/20 text-maroon hover:bg-maroon hover:text-white ${compact ? "mt-2 w-full sm:w-auto sm:self-start sm:px-6" : "mt-3 w-full"}`}
                    >
                      {t("Add Box", "डिब्बा जोड़ें")}
                    </Button>
                  ) : (
                    <QuantitySelector
                      value={count}
                      onChange={(n) => setCount(prod.id, n)}
                      min={0}
                      max={200}
                      size="sm"
                      label={prod.name}
                      className={compact ? "mt-2 self-start" : "mt-3 self-center"}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Order summary & confirm ───────────────────────────────────── */}
      <div className="mt-8" id="baina-order">
        {totalBoxes === 0 ? (
          <p className="rounded-card border border-cream-3 bg-cream/30 px-4 py-3 text-center text-sm text-ink-soft">
            {t(
              `Add boxes above to start your order (minimum ${BAINA_MIN_BOXES} boxes).`,
              `ऑर्डर शुरू करने के लिए ऊपर डिब्बे जोड़ें (कम से कम ${BAINA_MIN_BOXES} डिब्बे)।`,
            )}
          </p>
        ) : (
          <div className="overflow-hidden rounded-card border border-maroon/15 bg-white shadow-card">
            <div className="border-b border-cream-3 bg-cream/40 px-5 py-4">
              <h3 className="font-display text-lg font-bold text-maroon">
                {t("Your Baina Order", "आपका बैना ऑर्डर")}
              </h3>
            </div>

            <div className="px-5 py-4">
              <ul className="divide-y divide-cream-2 text-sm">
                {lines.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 truncate text-ink">
                      {lineLabel(l)}{" "}
                      <span className="text-ink-soft">× {l.qty}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-ink">
                      ₹{(l.qty * l.price).toLocaleString("en-IN")}
                    </span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-3 py-3">
                  <span className="font-semibold text-ink">
                    {t("Total", "कुल")}{" "}
                    <span className="font-normal text-ink-soft">
                      · {totalBoxes} {totalBoxes === 1 ? t("box", "डिब्बा") : t("boxes", "डिब्बे")}
                    </span>
                  </span>
                  <span className="font-display text-xl font-bold text-maroon">
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </span>
                </li>
              </ul>
              {totalBoxes < BAINA_MIN_BOXES && (
                <p className="mt-1 text-sm text-maroon">
                  {t(
                    `Minimum order is ${BAINA_MIN_BOXES} boxes — add ${BAINA_MIN_BOXES - totalBoxes} more.`,
                    `न्यूनतम ऑर्डर ${BAINA_MIN_BOXES} डिब्बे — ${BAINA_MIN_BOXES - totalBoxes} और जोड़ें।`,
                  )}
                </p>
              )}

              {session === null ? (
                // Signed out — the same inline gate the booking wizard uses;
                // once the login lands, `useSessionStatus` re-renders and the
                // order form (with the boxes untouched) appears in its place.
                <div className="mt-4">
                  <LoginGate />
                </div>
              ) : (
                <div className="mt-2 grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm text-ink-soft" htmlFor="baina-date">
                      {t("Delivery date", "डिलीवरी की तारीख़")}
                    </label>
                    <div
                      id="baina-date"
                      className="rounded-2xl border border-cream bg-white shadow-soft"
                    >
                      <DatePicker
                        placeholder={t("Pick a date", "तारीख़ चुनें")}
                        ariaLabel={t("Delivery date", "डिलीवरी की तारीख़")}
                        minDaysAhead={DEFAULT_VENDOR_LEAD_DAYS}
                        valueIso={dateIso}
                        onChange={(d) =>
                          setDateIso(
                            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm text-ink-soft" htmlFor="baina-name">
                      {t("Full name", "पूरा नाम")}
                    </label>
                    <Input
                      id="baina-name"
                      value={effName}
                      onChange={(e) => {
                        setTouched((s) => ({ ...s, name: true }));
                        setName(e.target.value);
                      }}
                      placeholder={t("e.g. Ankit Sharma", "जैसे अंकित शर्मा")}
                      autoComplete="name"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm text-ink-soft" htmlFor="baina-phone">
                      {t("Phone number", "फ़ोन नंबर")}
                    </label>
                    <Input
                      id="baina-phone"
                      type="tel"
                      value={effPhone}
                      onChange={(e) => {
                        setTouched((s) => ({ ...s, phone: true }));
                        setPhone(e.target.value);
                      }}
                      placeholder={t("10-digit mobile", "10 अंकों का मोबाइल")}
                      autoComplete="tel"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm text-ink-soft" htmlFor="baina-email">
                      {t("Email", "ईमेल")}
                    </label>
                    <Input
                      id="baina-email"
                      type="email"
                      value={effEmail}
                      onChange={(e) => {
                        setTouched((s) => ({ ...s, email: true }));
                        setEmail(e.target.value);
                      }}
                      placeholder="you@example.com"
                      autoComplete="email"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label className="text-sm text-ink-soft" htmlFor="baina-address">
                      {t("Delivery address (optional)", "डिलीवरी पता (वैकल्पिक)")}
                    </label>
                    <Input
                      id="baina-address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={t(
                        "e.g. 12 Hazratganj, Lucknow",
                        "जैसे 12 हज़रतगंज, लखनऊ",
                      )}
                      autoComplete="street-address"
                    />
                  </div>

                  {error && (
                    <p className="rounded-control border border-maroon bg-maroon/10 px-3 py-2 text-sm font-medium text-maroon sm:col-span-2">
                      {error}
                    </p>
                  )}

                  <div className="sm:col-span-2">
                    {gatewayOn ? (
                      <>
                        <Button
                          size="lg"
                          fullWidth
                          loading={submitting}
                          onClick={() => void handleConfirm("online")}
                        >
                          {submitting
                            ? t("Opening payment…", "भुगतान खुल रहा है…")
                            : `${t("Pay", "भुगतान करें")} ₹${totalAmount.toLocaleString("en-IN")} ${t("online", "ऑनलाइन")}`}
                        </Button>
                        <p className="mt-2 text-center text-xs text-ink-soft">
                          {t(
                            "UPI, cards & netbanking · secured by Razorpay",
                            "UPI, कार्ड और नेटबैंकिंग · Razorpay द्वारा सुरक्षित",
                          )}
                        </p>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleConfirm("later")}
                          className="mt-3 w-full text-center text-sm font-semibold text-maroon underline underline-offset-2 disabled:opacity-50"
                        >
                          {t(
                            "Or pay later — our team calls you",
                            "या बाद में भुगतान करें — हमारी टीम कॉल करेगी",
                          )}
                        </button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="lg"
                          fullWidth
                          loading={submitting}
                          onClick={() => void handleConfirm("later")}
                        >
                          {submitting
                            ? t("Placing order…", "ऑर्डर हो रहा है…")
                            : `${t("Confirm Order", "ऑर्डर कन्फर्म करें")} · ₹${totalAmount.toLocaleString("en-IN")}`}
                        </Button>
                        <p className="mt-2 text-center text-xs text-ink-soft">
                          {t(
                            "Nothing to pay online — our team calls to arrange payment & delivery.",
                            "अभी कोई ऑनलाइन भुगतान नहीं — भुगतान और डिलीवरी के लिए हमारी टीम कॉल करेगी।",
                          )}
                        </p>
                      </>
                    )}
                    <SellerDetailsCard
                      t={t}
                      sellers={data.seller ? [data.seller] : []}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
