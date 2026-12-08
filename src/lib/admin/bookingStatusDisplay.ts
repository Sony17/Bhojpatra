/**
 * How a booking's state reads in Admin → Bookings.
 *
 * Two independent axes live on an order, and the admin needs both:
 *   • `status` — the booking/payment lifecycle (Pending = advance not in yet,
 *     Confirmed = advance received, Completed, Cancelled). An open checkout
 *     (`awaitingPayment`) is stored as Pending before any money moves.
 *   • the vendor's answer — accept is FLAG-ONLY (`vendorAcknowledged` /
 *     `vendorDeclined`), it never changes `status`. So an accepted order still
 *     reads "Pending" on status while the vendor portal shows it accepted; the
 *     admin sees that through {@link vendorResponseOf}.
 *
 * KPI buckets ({@link bookingBucket}) are mutually exclusive and cover every
 * row, so the tiles always add up to the total.
 *
 * Pure / client-safe; unit-tested in `bookingStatusDisplay.test.ts`.
 */

export interface BookingStateInput {
  status: string;
  amount?: number;
  paid?: number;
  awaitingPayment?: boolean;
  vendorAcknowledged?: boolean;
  vendorDeclined?: boolean;
}

export type VendorResponse = "accepted" | "declined" | "awaiting";

/** The vendor's answer, or null where it no longer matters (closed orders,
 *  and open checkouts the vendor hasn't been sent yet). A decline wins over an
 *  earlier accept. */
export function vendorResponseOf(b: BookingStateInput): VendorResponse | null {
  if (b.vendorDeclined) return b.status === "Cancelled" ? null : "declined";
  if (b.vendorAcknowledged) return "accepted";
  if (b.status === "Completed" || b.status === "Cancelled") return null;
  if (b.awaitingPayment) return null;
  return "awaiting";
}

export const VENDOR_RESPONSE_LABEL: Record<VendorResponse, string> = {
  accepted: "Vendor accepted",
  declined: "Vendor declined",
  awaiting: "Awaiting vendor",
};

export type PaymentState = "checkout-open" | "unpaid" | "part-paid" | "paid" | "refund-due";

/** Where the money is, independent of status. */
export function paymentStateOf(b: BookingStateInput): PaymentState {
  const amount = Math.max(0, Number(b.amount) || 0);
  const paid = Math.max(0, Number(b.paid) || 0);
  if (b.awaitingPayment && paid === 0) return "checkout-open";
  if (b.status === "Cancelled" && paid > 0) return "refund-due";
  if (paid <= 0) return "unpaid";
  if (amount > 0 && paid >= amount) return "paid";
  return "part-paid";
}

export const PAYMENT_STATE_LABEL: Record<PaymentState, string> = {
  "checkout-open": "Checkout open",
  unpaid: "Unpaid",
  "part-paid": "Advance paid",
  paid: "Paid in full",
  "refund-due": "Paid · cancelled",
};

/** One KPI bucket per row — mutually exclusive, together exhaustive. */
export type BookingBucket =
  | "checkoutOpen"
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled";

export function bookingBucket(b: BookingStateInput): BookingBucket {
  switch (b.status) {
    case "Confirmed":
      return "confirmed";
    case "Completed":
      return "completed";
    case "Cancelled":
      return "cancelled";
    default:
      // Pending (and any unknown legacy value — never silently dropped).
      return b.awaitingPayment ? "checkoutOpen" : "pending";
  }
}

export interface BookingKpis extends Record<BookingBucket, number> {
  total: number;
  /** Of the pending ones, how many the vendor has already accepted. */
  pendingVendorAccepted: number;
  /** Open (pending / confirmed) bookings the vendor declined — need action. */
  vendorDeclined: number;
  /** Sum of every row's amount (the existing "Gross Value" tile). */
  grossValue: number;
}

export function bookingKpis(rows: readonly BookingStateInput[]): BookingKpis {
  const k: BookingKpis = {
    total: rows.length,
    checkoutOpen: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    pendingVendorAccepted: 0,
    vendorDeclined: 0,
    grossValue: 0,
  };
  for (const b of rows) {
    const bucket = bookingBucket(b);
    k[bucket] += 1;
    const response = vendorResponseOf(b);
    if (bucket === "pending" && response === "accepted") k.pendingVendorAccepted += 1;
    if (response === "declined") k.vendorDeclined += 1;
    k.grossValue += Number(b.amount) || 0;
  }
  return k;
}
