// Lightweight, dependency-free alert emails via Resend's REST API.
//
// Every customer-facing submission (booking, payment, lead, vendor application,
// partner signup, venue listing) sends a summary to the owners. Sending is
// best-effort and lazy in the same spirit as the Neon client (see store.ts): if
// `RESEND_API_KEY` is unset or the request fails, we log and move on so a mail
// hiccup never breaks the write that just succeeded.

import type { StoredOrder } from "@/app/api/bookings/route";
import { maskAccountNumber } from "@/lib/payoutAccount";
import type { StoredPayment } from "@/app/api/payments/route";
import type { Lead } from "@/app/api/leads/route";
import type { PartnerRecord } from "@/app/api/partners/route";
import type { VendorApplicationRecord } from "@/lib/vendorApplications";
import type { VenueRecord } from "@/lib/venues";
import type { EnquiryRecord } from "@/lib/enquiries";
import {
  BUDGET_BANDS,
  CALL_TIMES,
  FOOD_PREFS,
  MEAL_TIMES,
  SERVICE_STYLES,
  choiceLabel,
} from "@/lib/specialEnquiry";
import type { SupportTicketRecord } from "@/lib/supportTickets";
import type { StoredRefund } from "@/lib/refunds";

export interface AlertField {
  label: string;
  value: string;
}

export interface AlertLink {
  label: string;
  url: string;
}

/** A titled sub-table rendered after the main field list (e.g. the menu). */
export interface AlertGroup {
  title: string;
  rows: AlertField[];
}

/** A file attached to the email. `content` is the base64-encoded bytes. */
export interface EmailAttachment {
  filename: string;
  content: string;
}

const DEFAULT_TO = "ankit23690@gmail.com,sohni2012@gmail.com";
const DEFAULT_FROM = "Bhojpatra <onboarding@resend.dev>";

/**
 * Owner-alert on/off switch, one flag per event. Flip any to `false` to silence
 * that alert — the underlying submission still succeeds and persists, it just
 * won't email the owners. `order` (new booking) and `payment` are the core
 * "main" events; the rest are secondary and safe to turn off.
 */
export const ALERT_ENABLED = {
  order: true, //             new booking / order        (main)
  payment: true, //           payment received           (main)
  lead: true, //              lead / callback request
  enquiry: true, //           contact-form enquiry
  supportTicket: true, //     support ticket raised from My Bookings
  vendorApplication: true, // vendor KYC application
  partner: true, //           referral partner signup
  venue: true, //             venue listing
  refund: true, //            refund requested by a customer
} as const;

/** Comma-separated recipients from ALERT_EMAIL_TO, defaulting to both owners. */
function recipients(): string[] {
  return (process.env.ALERT_EMAIL_TO ?? DEFAULT_TO)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Absolute origin for links in emails, or "" when it can't be determined. */
export function siteBaseUrl(): string {
  const explicit = process.env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return "";
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const inr = (n: number): string => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Render fields as `<tr>` rows for a 2-column label/value table. Labels sit at
 *  the top so a value that wraps to several lines (e.g. a course's dishes) stays
 *  aligned with its heading. */
function fieldRows(fields: AlertField[]): string {
  return fields
    .map(
      (f) =>
        `<tr><td style="padding:4px 16px 4px 0;color:#000;font-weight:bold;white-space:nowrap;vertical-align:top">${esc(
          f.label,
        )}</td><td style="padding:4px 0;color:#000">${esc(f.value)}</td></tr>`,
    )
    .join("");
}

/** Whether outbound mail is configured at all. A global fact about the
 *  deployment — it says nothing about any particular account, so callers can
 *  surface it to users without leaking whether an email is registered. */
export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

/**
 * Send a formatted email via Resend. Best-effort — never throws, so callers
 * can `await` it right after persisting without risking the request.
 * Defaults to the owner alert list; pass `to` for customer confirmations.
 *
 * Returns `true` only when Resend accepted the message. Callers that merely
 * notify the owners can keep ignoring it; anything where the email *is* the
 * feature (password reset) must check it, or a misconfigured deploy fails
 * completely silently.
 */
export async function sendAlert(opts: {
  subject: string;
  heading: string;
  fields: AlertField[];
  /** Optional lead paragraph rendered between the heading and the field table. */
  intro?: string;
  link?: AlertLink | null;
  /** Override recipients (e.g. the booking customer). Defaults to ALERT_EMAIL_TO. */
  to?: string | string[];
  /** Titled sub-tables rendered after the main fields (e.g. the chosen menu). */
  groups?: AlertGroup[];
  /** Files to attach, e.g. the invoice PDF. `content` is base64-encoded bytes. */
  attachments?: EmailAttachment[];
}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`Alert email skipped (RESEND_API_KEY unset): ${opts.subject}`);
    return false;
  }

  const to = opts.to
    ? (Array.isArray(opts.to) ? opts.to : [opts.to])
        .map((s) => s.trim())
        .filter(Boolean)
    : recipients();
  if (!to.length) {
    console.info(`Alert email skipped (no recipients): ${opts.subject}`);
    return false;
  }
  const from = process.env.ALERT_EMAIL_FROM ?? DEFAULT_FROM;

  const textLines = [opts.heading];
  if (opts.intro) textLines.push("", opts.intro);
  if (opts.fields.length) textLines.push("", ...opts.fields.map((f) => `${f.label}: ${f.value}`));
  for (const g of opts.groups ?? []) {
    if (g.rows.length) {
      textLines.push("", g.title, ...g.rows.map((f) => `${f.label}: ${f.value}`));
    }
  }
  if (opts.link) textLines.push("", `${opts.link.label}: ${opts.link.url}`);
  const text = textLines.join("\n");

  const rows = fieldRows(opts.fields);
  const groupsHtml = (opts.groups ?? [])
    .filter((g) => g.rows.length)
    .map(
      (g) =>
        `<h3 style="color:#B92025;font-size:15px;margin:24px 0 8px">${esc(
          g.title,
        )}</h3><table style="border-collapse:collapse;font-size:14px">${fieldRows(
          g.rows,
        )}</table>`,
    )
    .join("");
  const linkHtml = opts.link
    ? `<p style="margin:24px 0 0"><a href="${esc(
        opts.link.url,
      )}" style="display:inline-block;background:#B92025;color:#FFFFFF;text-decoration:none;padding:10px 20px;border-radius:6px">${esc(
        opts.link.label,
      )}</a></p>`
    : "";
  const introHtml = opts.intro
    ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#000000">${esc(
        opts.intro,
      )}</p>`
    : "";
  const tableHtml = opts.fields.length
    ? `<table style="border-collapse:collapse;font-size:14px">${rows}</table>`
    : "";
  const html = `<div style="font-family:'Open Sans',Arial,sans-serif;color:#000000;max-width:560px">
    <h2 style="color:#B92025;margin:0 0 16px">${esc(opts.heading)}</h2>
    ${introHtml}
    ${tableHtml}
    ${groupsHtml}
    ${linkHtml}
  </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to,
        subject: opts.subject,
        text,
        html,
        ...(opts.attachments?.length ? { attachments: opts.attachments } : {}),
      }),
    });
    if (!res.ok) {
      console.error(
        `Resend send failed (${res.status}): ${await res.text().catch(() => "")}`,
      );
      return false;
    }
    return true;
  } catch (err) {
    console.error("Resend request errored", err);
    return false;
  }
}

/* ── Per-event formatters ────────────────────────────────────────────────── */
// Each builds the summary rows for one kind of submission and hands off to
// sendAlert, so the route handlers stay a single call.

function orderSummaryFields(order: StoredOrder): AlertField[] {
  return [
    { label: "Booking", value: order.id },
    { label: "Occasion", value: order.occasion },
    { label: "Date", value: order.date || "—" },
    { label: "Guests", value: String(order.guests) },
    { label: "City", value: order.city },
    ...(order.venue ? [{ label: "Venue", value: order.venue }] : []),
    { label: "Vendors", value: order.vendor || "—" },
    { label: "Total", value: inr(order.amount) },
    { label: "Paid", value: inr(order.paid) },
    { label: "Payment", value: order.paymentMethod },
    { label: "Status", value: order.status },
  ];
}

export async function sendOrderAlert(
  order: StoredOrder,
  invoiceUrl: string | null,
): Promise<void> {
  if (!ALERT_ENABLED.order) return;
  await sendAlert({
    subject: `New Bhojpatra order — ${order.id}`,
    heading: `New order ${order.id}`,
    fields: [
      { label: "Customer", value: order.customer },
      { label: "Phone", value: order.phone || "—" },
      { label: "Email", value: order.email || "—" },
      ...orderSummaryFields(order).filter((f) => f.label !== "Booking"),
      ...(order.referrerName
        ? [{ label: "Referred by", value: order.referrerName }]
        : []),
    ],
    link: invoiceUrl ? { label: "View full order & invoice", url: invoiceUrl } : null,
  });
}

/** Email to the customer when an order is placed, and again when it becomes
 *  Confirmed. The wording follows the order's real status: only a Confirmed
 *  order (advance received) is ever called "confirmed" — a Pending one says
 *  it's received and what happens next. Returns whether Resend accepted it. */
export async function sendBookingConfirmation(
  order: StoredOrder,
  customerEmail: string,
  invoiceUrl: string | null,
): Promise<boolean> {
  const email = customerEmail.trim().toLowerCase();
  if (!email) return false;

  const base = siteBaseUrl();
  const confirmed = order.status === "Confirmed";
  const intro = confirmed
    ? undefined
    : order.paymentMethod === "Connect"
      ? "Thanks for booking with Bhojpatra. Your order is Pending — our team will call you shortly to arrange the advance payment, which confirms your date."
      : "Thanks for booking with Bhojpatra. Your order is Pending while we verify your payment — we'll email you again as soon as it's confirmed.";
  return sendAlert({
    to: email,
    subject: confirmed
      ? `Your Bhojpatra booking is confirmed — ${order.id}`
      : `We've received your Bhojpatra booking — ${order.id}`,
    heading: confirmed
      ? `Booking confirmed — ${order.id}`
      : `Booking received — ${order.id}`,
    ...(intro ? { intro } : {}),
    fields: [
      { label: "Name", value: order.customer },
      ...orderSummaryFields(order).filter((f) => f.label !== "Booking"),
    ],
    link:
      invoiceUrl
        ? { label: "View invoice", url: invoiceUrl }
        : base
          ? { label: "View my bookings", url: `${base}/bookings` }
          : null,
  });
}

/** Tell a vendor a new order has come in for them (Vendor Portal → Orders). */
export async function sendVendorNewOrderEmail(
  order: StoredOrder,
  vendorEmail: string,
  vendorName: string,
): Promise<boolean> {
  const to = vendorEmail.trim().toLowerCase();
  if (!to) return false;
  const base = siteBaseUrl();
  return sendAlert({
    to,
    subject: `New booking request — ${order.id}`,
    heading: `New booking for ${vendorName}`,
    intro:
      "A customer has booked you on Bhojpatra. Please review the order in your Vendor Portal and accept or decline it.",
    fields: [
      { label: "Customer", value: order.customer },
      { label: "Occasion", value: order.occasion },
      { label: "Date", value: order.date || "—" },
      ...(order.mealTime ? [{ label: "Serving", value: order.mealTime }] : []),
      { label: "Guests", value: String(order.guests) },
      { label: "City", value: order.city },
      ...(order.venue ? [{ label: "Venue", value: order.venue }] : []),
      { label: "Payment", value: order.status === "Confirmed" ? "Advance received" : "Awaiting advance" },
    ],
    link: base ? { label: "Open Vendor Portal", url: `${base}/vendor/dashboard` } : null,
  });
}

/** Tell the customer their vendor declined the order, and that the Bhojpatra
 *  team will follow up (reassign or refund). */
export async function sendVendorDeclinedToCustomer(
  order: StoredOrder,
  customerEmail: string,
  vendorName: string,
  reason: string,
): Promise<boolean> {
  const to = customerEmail.trim().toLowerCase();
  if (!to) return false;
  const base = siteBaseUrl();
  return sendAlert({
    to,
    subject: `Update on your Bhojpatra booking — ${order.id}`,
    heading: `${vendorName} can't take your booking`,
    intro:
      "We're sorry — the vendor has declined this booking. Our team will contact you to arrange another vendor or refund anything you've paid.",
    fields: [
      { label: "Booking", value: order.id },
      { label: "Date", value: order.date || "—" },
      { label: "Guests", value: String(order.guests) },
      { label: "Reason", value: reason || "—" },
      { label: "Paid so far", value: inr(order.paid) },
    ],
    link: base ? { label: "View my bookings", url: `${base}/bookings` } : null,
  });
}

/** Owner alert: a vendor declined an order — admin follows up (cancel +
 *  refund from the booking / refund consoles). */
export async function sendVendorDeclinedAlert(
  order: StoredOrder,
  vendorName: string,
  reason: string,
): Promise<boolean> {
  if (!ALERT_ENABLED.order) return false;
  const base = siteBaseUrl();
  return sendAlert({
    subject: `Vendor declined — ${order.id}`,
    heading: `${vendorName} declined ${order.id}`,
    fields: [
      { label: "Customer", value: order.customer },
      { label: "Phone", value: order.phone || "—" },
      { label: "Email", value: order.email || "—" },
      { label: "Reason", value: reason || "—" },
      ...orderSummaryFields(order).filter((f) => f.label !== "Booking"),
    ],
    link: base ? { label: "Open Bookings", url: `${base}/admin/bookings` } : null,
  });
}

export async function sendPaymentAlert(payment: StoredPayment): Promise<void> {
  if (!ALERT_ENABLED.payment) return;
  // A manual UPI/QR transfer is only the customer's word until the team
  // matches it against the bank statement (Payments → Verify).
  const unverified = payment.status === "Pending";
  await sendAlert({
    subject: unverified
      ? `Payment to verify — ${payment.bookingId}`
      : `Payment received — ${payment.bookingId}`,
    heading: unverified
      ? `Verify payment for ${payment.bookingId}`
      : `Payment received for ${payment.bookingId}`,
    fields: [
      { label: "Booking", value: payment.bookingId },
      { label: "Customer", value: payment.customer },
      { label: "Amount", value: inr(payment.amount) },
      { label: "Method", value: payment.method },
      { label: "Type", value: payment.type },
      { label: "Txn ref", value: payment.txnRef },
      ...(payment.customerTxnId
        ? [{ label: "Customer UTR", value: payment.customerTxnId }]
        : []),
      ...(unverified ? [{ label: "Status", value: "Unverified" }] : []),
    ],
  });
}

/** Where a refund's money goes, for the emails below. */
function refundPayoutLine(refund: StoredRefund): string {
  const original = "Back to the card / UPI / bank you paid with";
  const p = refund.payoutTo;
  const manual = p
    ? p.upiId
      ? `UPI ${p.upiId}`
      : `${p.holderName} · A/c ${maskAccountNumber(p.accountNumber ?? "")}`
    : refund.method === "Razorpay"
      ? ""
      : "To be confirmed with you";
  if (!manual) return original;
  // Split refunds: part goes back via Razorpay, the rest to the given account.
  return refund.method === "Razorpay" || refund.gatewayRefunds?.length
    ? `${original}, rest to ${manual}`
    : manual;
}

/** Owner alert: a customer asked for a refund. */
export async function sendRefundRequestAlert(refund: StoredRefund): Promise<void> {
  if (!ALERT_ENABLED.refund) return;
  const base = siteBaseUrl();
  await sendAlert({
    subject: `Refund requested — ${refund.bookingId}`,
    heading: `Refund requested for ${refund.bookingId}`,
    fields: [
      { label: "Refund", value: refund.id },
      { label: "Customer", value: refund.customer },
      { label: "Amount", value: inr(refund.amount) },
      { label: "Paid via", value: refund.method },
      { label: "Send to", value: refundPayoutLine(refund) },
      { label: "Reason", value: refund.reason },
    ],
    link: base ? { label: "Open Refunds", url: `${base}/admin/finance?tab=refunds` } : null,
  });
}

/** Owner alert: Razorpay reported a refund failed and the request reopened. */
export async function sendRefundFailedAlert(refund: StoredRefund): Promise<void> {
  if (!ALERT_ENABLED.refund) return;
  const base = siteBaseUrl();
  await sendAlert({
    subject: `Refund failed — ${refund.bookingId}`,
    heading: `Razorpay couldn't complete refund ${refund.id}`,
    intro: "The request is back to Approved. Retry it, or pay the customer by hand and record the UTR.",
    fields: [
      { label: "Booking", value: refund.bookingId },
      { label: "Customer", value: refund.customer },
      { label: "Amount", value: inr(refund.amount) },
      { label: "Detail", value: refund.gatewayFailure ?? "—" },
    ],
    link: base ? { label: "Open Refunds", url: `${base}/admin/finance?tab=refunds` } : null,
  });
}

/** Tell the customer where their refund stands. Sent when it's raised,
 *  approved, paid out or declined. */
export async function sendRefundUpdateToCustomer(
  refund: StoredRefund,
): Promise<boolean> {
  const to = refund.email?.trim().toLowerCase();
  if (!to) return false;
  const base = siteBaseUrl();
  const copy: Record<StoredRefund["status"], { heading: string; intro: string }> = {
    Requested: {
      heading: "We've received your refund request",
      intro: "Our team will review it and update you here and on My Bookings.",
    },
    Approved: {
      heading: "Your refund is approved",
      intro: "We'll send the money shortly. You'll get another email once it's on its way.",
    },
    Processed: {
      heading: "Your refund has been sent",
      intro: refund.gatewayRefunds?.length
        ? "Razorpay usually credits it back to your original payment method within 5–7 working days."
        : "The money has been sent. Use the reference below if you need to check with your bank.",
    },
    Declined: {
      heading: "Update on your refund request",
      intro:
        "We couldn't approve this refund. If you think this is a mistake, reply to this email or use Get help on My Bookings.",
    },
  };
  const { heading, intro } = copy[refund.status];
  const ref = [refund.gatewayRefunds?.map((l) => l.id).join(", "), refund.payoutRef && `UTR ${refund.payoutRef}`]
    .filter(Boolean)
    .join(" · ");
  return sendAlert({
    to,
    subject: `${heading} — ${refund.bookingId}`,
    heading,
    intro,
    fields: [
      { label: "Booking", value: refund.bookingId },
      { label: "Refund", value: refund.id },
      { label: "Amount", value: inr(refund.amount) },
      ...(refund.status === "Declined"
        ? []
        : [{ label: "Sent to", value: refundPayoutLine(refund) }]),
      ...(refund.status === "Processed" && ref ? [{ label: "Reference", value: ref }] : []),
    ],
    link: base ? { label: "View my bookings", url: `${base}/bookings` } : null,
  });
}

export async function sendLeadAlert(lead: Lead): Promise<void> {
  if (!ALERT_ENABLED.lead) return;
  const isCallback = lead.source === "support-callback";
  const isVenue = lead.source === "venue-enquiry";
  const isFeast = lead.source === "feast-2027-interest";
  // These key on a `cb:` / `venue:` / `feast:` +phone sentinel rather than a
  // real address, so none of them shows an "Email" row (a feast lead's real
  // email, when given, rides in its note).
  const phoneKeyed = isCallback || isVenue || isFeast;
  await sendAlert({
    subject: isCallback
      ? `Callback requested — +91 ${lead.phone}`
      : isVenue
        ? `Venue enquiry (${lead.topic || "follow-up"}) — +91 ${lead.phone}`
        : isFeast
          ? `Feast 2027 interest — +91 ${lead.phone}`
          : `New lead — ${lead.email || lead.phone}`,
    heading: isCallback
      ? "Callback requested (call within 10 mins)"
      : isVenue
        ? "Venue enquiry — customer wants to be contacted"
        : isFeast
          ? "Feast 2027 waitlist — new interest registered"
          : "New lead / enquiry",
    fields: [
      ...(phoneKeyed ? [] : [{ label: "Email", value: lead.email || "—" }]),
      { label: "Phone", value: lead.phone || "—" },
      { label: "Source", value: lead.source },
      ...(lead.topic ? [{ label: "Topic", value: lead.topic }] : []),
      ...(lead.note ? [{ label: "Details", value: lead.note }] : []),
    ],
    link: siteBaseUrl() ? { label: "Open Leads", url: `${siteBaseUrl()}/admin/inbox` } : null,
  });
}

export async function sendEnquiryAlert(record: EnquiryRecord): Promise<void> {
  if (!ALERT_ENABLED.enquiry) return;
  const base = siteBaseUrl();
  const isFeast = record.source === "feast-package-interest";
  const isSpecial = record.source === "custom-package";
  await sendAlert({
    subject: isFeast
      ? `Feast package interest — ${record.packageName ?? record.subject} — ${record.name}`
      : isSpecial
        ? `Bhojpatra Special request — ${record.occasion ?? "event"}${record.guests ? `, ${record.guests} guests` : ""} — ${record.name}`
        : `New enquiry — ${record.subject} — ${record.name}`,
    heading: isFeast
      ? `Feast 2027 package interest (${record.id})`
      : isSpecial
        ? `Bhojpatra Special request (${record.id})`
        : `New contact enquiry (${record.id})`,
    fields: [
      { label: "Name", value: record.name },
      ...(record.email
        ? [{ label: "Email", value: record.email }]
        : [{ label: "Email", value: "—" }]),
      { label: "Phone", value: record.phone ? `+91 ${record.phone}` : "—" },
      { label: "Source", value: record.source },
      ...(isFeast
        ? [
            { label: "Package", value: record.packageName ?? record.packageId ?? "—" },
            { label: "City", value: record.city ?? "—" },
            { label: "Occasion", value: record.occasion ?? "—" },
            { label: "Event date", value: record.eventDate ?? "—" },
            { label: "Guests", value: record.guests != null ? String(record.guests) : "—" },
            ...(record.venue ? [{ label: "Venue", value: record.venue }] : []),
          ]
        : isSpecial
          ? [
              { label: "Occasion", value: record.occasion ?? "—" },
              {
                label: "Event date",
                value: record.eventDate ?? (record.dateFlexible ? "Not fixed yet" : "—"),
              },
              { label: "Meal", value: choiceLabel(MEAL_TIMES, record.mealTime) || "—" },
              { label: "City", value: record.city ?? "—" },
              ...(record.venue ? [{ label: "Venue / area", value: record.venue }] : []),
              { label: "Guests", value: record.guests != null ? String(record.guests) : "—" },
              { label: "Food", value: choiceLabel(FOOD_PREFS, record.foodPreference) || "—" },
              { label: "Budget / plate", value: choiceLabel(BUDGET_BANDS, record.budgetPerPlate) || "—" },
              ...(record.serviceStyles?.length
                ? [{ label: "Service style", value: record.serviceStyles.map((s) => choiceLabel(SERVICE_STYLES, s)).join(", ") }]
                : []),
              ...(record.callTime
                ? [{ label: "Best time to call", value: choiceLabel(CALL_TIMES, record.callTime) }]
                : []),
              { label: "Notes", value: record.message },
              ...(record.documentUrl && base
                ? [{ label: "Custom menu PDF", value: `${base}${record.documentUrl}` }]
                : []),
            ]
          : [
              { label: "Subject", value: record.subject },
              { label: "Message", value: record.message },
            ]),
    ],
    link: base ? { label: "Open Enquiries", url: `${base}/admin/inbox?tab=enquiries` } : null,
  });
}

export async function sendSupportTicketAlert(
  record: SupportTicketRecord,
): Promise<void> {
  if (!ALERT_ENABLED.supportTicket) return;
  const base = siteBaseUrl();
  await sendAlert({
    subject: `Support ticket — ${record.subject} — ${record.customer}`,
    heading: `New support ticket (${record.id} · ${record.priority})`,
    fields: [
      { label: "Customer", value: record.customer },
      { label: "Email", value: record.email },
      { label: "Category", value: record.category },
      ...(record.bookingId
        ? [{ label: "Booking", value: record.bookingId }]
        : []),
      { label: "Subject", value: record.subject },
      { label: "Message", value: record.message },
    ],
    link: base ? { label: "Open Support", url: `${base}/admin/inbox?tab=support` } : null,
  });
}

export async function sendVendorApplicationAlert(
  record: VendorApplicationRecord,
): Promise<void> {
  if (!ALERT_ENABLED.vendorApplication) return;
  // A live (Verified) vendor whose changed KYC documents await a re-check.
  const reReview =
    record.status === "Verified" && record.documents.some((d) => d.status === "Pending");
  const changed = record.documents.filter((d) => d.status === "Pending").map((d) => d.kind);
  const base = siteBaseUrl();
  // Fast-track sign-ups without an account are reviewed in their own tab.
  const reviewPath =
    record.fastTrack && !record.ownerUserId
      ? "/admin/approvals?tab=fasttrack"
      : `/admin/approvals?app=${encodeURIComponent(record.id)}`;
  await sendAlert({
    subject: reReview
      ? `KYC changed — re-review ${record.business}`
      : `New vendor application — ${record.business}`,
    heading: reReview
      ? `Live vendor changed KYC: ${changed.join(", ")} (${record.id})`
      : `New vendor application (${record.id})`,
    fields: [
      { label: "Business", value: record.business },
      { label: "Owner", value: record.owner },
      { label: "Email", value: record.email },
      { label: "Phone", value: record.phone },
      { label: "City", value: record.city || "—" },
      // Fast track (no-login form, /vendor/fast-track): their answers.
      ...(record.fastTrack
        ? [
            { label: "Source", value: "Fast-track form (no account yet)" },
            { label: "Offers", value: record.speciality || "—" },
            { label: "Locality", value: record.fastTrack.locality },
            {
              label: "Starting price",
              value: `₹${record.fastTrack.startingPrice.toLocaleString("en-IN")} ${record.fastTrack.priceUnit}`,
            },
            { label: "Largest event", value: record.maxGuests ? `${record.maxGuests} guests` : "—" },
            { label: "Link", value: record.fastTrack.socialLink || "—" },
            { label: "Heard about us", value: record.fastTrack.heardFrom || "—" },
            { label: "Vendor's note", value: record.fastTrack.notes || "—" },
            { label: "Files", value: String(record.attachments?.length ?? 0) },
            {
              label: "Setup call",
              value: record.setupCall ? `${record.setupCall.date} ${record.setupCall.slot} (IST)` : "Not booked",
            },
          ]
        : []),
      { label: "Cuisines", value: record.cuisines.join(", ") || "—" },
      { label: "GST", value: record.gstNumber || "—" },
      // Aadhaar is deliberately left out of email — review it in the console.
      { label: "PAN", value: record.panNumber || "—" },
      { label: "FSSAI", value: record.fssaiNumber || "—" },
      // Account number masked — the full one is in the console only.
      {
        label: "Payout account",
        value:
          [
            record.payoutAccount?.accountNumber &&
              maskAccountNumber(record.payoutAccount.accountNumber),
            record.payoutAccount?.ifsc,
            record.payoutAccount?.upiId && "UPI",
            record.upiQrDocId && "UPI QR",
          ]
            .filter(Boolean)
            .join(" · ") || "—",
      },
    ],
    link: base ? { label: "Open application", url: `${base}${reviewPath}` } : null,
  });
}

export async function sendPartnerAlert(partner: PartnerRecord): Promise<void> {
  if (!ALERT_ENABLED.partner) return;
  await sendAlert({
    subject: `New partner signup — ${partner.name}`,
    heading: `New ${partner.type} partner (${partner.code})`,
    fields: [
      { label: "Name", value: partner.name },
      { label: "Type", value: partner.type },
      { label: "Business", value: partner.businessName || "—" },
      { label: "Phone", value: partner.phone || "—" },
      { label: "Email", value: partner.email || "—" },
      { label: "City", value: partner.city || "—" },
      { label: "Code", value: partner.code },
    ],
  });
}

/**
 * Password-reset link sent to the account holder who requested it. Best-effort
 * like every other send — a mail hiccup never breaks the reset-token write that
 * just succeeded. `resetUrl` already carries the (raw) token + email in its
 * query string; it expires in an hour on the server side.
 */
export async function sendPasswordResetEmail(
  email: string,
  resetUrl: string,
): Promise<boolean> {
  const to = email.trim().toLowerCase();
  if (!to) return false;
  return sendAlert({
    to,
    subject: "Reset your Bhojpatra password",
    heading: "Reset your password",
    intro:
      "We received a request to reset the password for your Bhojpatra account. " +
      "Click the button below to choose a new one. This link expires in 1 hour. " +
      "If you didn't request this, you can safely ignore this email — your password won't change.",
    fields: [],
    link: { label: "Reset my password", url: resetUrl },
  });
}

export async function sendVenueAlert(venue: VenueRecord): Promise<void> {
  if (!ALERT_ENABLED.venue) return;
  await sendAlert({
    subject: `New venue listed — ${venue.name}`,
    heading: `New venue published (${venue.id})`,
    fields: [
      { label: "Venue", value: venue.name },
      { label: "City", value: venue.city },
      { label: "Type", value: venue.type },
      { label: "From", value: venue.priceFrom },
      { label: "Owner", value: venue.ownerName || "—" },
      { label: "Owner code", value: venue.ownerCode },
      { label: "Phone", value: venue.phone || "—" },
    ],
    link: siteBaseUrl()
      ? { label: "Open Venue Approvals", url: `${siteBaseUrl()}/admin/approvals?tab=venues` }
      : null,
  });
}

/* ── Vendor application decisions (to the vendor) ────────────────────────── */

/**
 * Tell a vendor the outcome of their application review. Best-effort like
 * every send, but a failure is logged with console.error here because the
 * vendor otherwise never learns the outcome (the dashboard still shows it).
 */
export async function sendVendorDecisionEmail(
  record: VendorApplicationRecord,
  decision: "verified" | "rejected" | "changes-requested",
): Promise<void> {
  const to = record.email.trim().toLowerCase();
  if (!to) return;
  const base = siteBaseUrl();
  const copy = {
    verified: {
      subject: `You're approved on Bhojpatra — ${record.business}`,
      heading: "Your vendor application is approved",
      intro:
        "Your KYC and listing have been verified. Your kitchen is now live on the Bhojpatra marketplace and can receive bookings.",
      link: { label: "Open vendor dashboard", url: `${base}/vendor/dashboard` },
    },
    "changes-requested": {
      subject: `Changes needed on your Bhojpatra application — ${record.business}`,
      heading: "A few changes are needed",
      intro:
        "Our team reviewed your application and needs a few updates before you can go live. Please make the changes below and resubmit.",
      link: { label: "Update & resubmit", url: `${base}/vendor/register` },
    },
    rejected: {
      subject: `Update on your Bhojpatra application — ${record.business}`,
      heading: "Your vendor application was not approved",
      intro:
        "Thank you for applying to Bhojpatra. After review we're unable to approve your application at this time.",
      link: { label: "View details", url: `${base}/vendor/dashboard` },
    },
  }[decision];
  try {
    const sent = await sendAlert({
      to,
      subject: copy.subject,
      heading: copy.heading,
      intro: copy.intro,
      fields: [
        { label: "Business", value: record.business },
        { label: "Application", value: record.id },
        ...(decision !== "verified" && record.reviewReason
          ? [{ label: "Reviewer note", value: record.reviewReason }]
          : []),
      ],
      link: copy.link,
    });
    if (!sent && isEmailConfigured()) {
      console.error(`Vendor decision email not delivered (${record.id} → ${decision})`);
    }
  } catch (err) {
    console.error(`Vendor decision email failed (${record.id} → ${decision})`, err);
  }
}
