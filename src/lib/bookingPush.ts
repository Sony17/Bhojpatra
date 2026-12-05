/**
 * Booking events → mobile-app push notifications. SERVER-ONLY.
 *
 * Each function schedules its work with `queuePush` (after the response is
 * sent) and never throws, so callers can drop them in next to the matching
 * booking email without affecting the request. Recipients are resolved from
 * the stored order: the customer is `order.userId`, a vendor is the owner of
 * each booked vendor record, a referral partner is whoever holds the code.
 *
 * `url` is the in-app screen the notification opens; `channelId` is one of the
 * channels the apps create (orders, bookings, payments, offers).
 */
import type { StoredOrder } from "@/app/api/bookings/route";
import { queuePush, sendPush, sendPushToRole } from "@/lib/push";
import {
  userIdsForReferralCode,
  vendorOwnerUserIds,
  vendorOwnerUserIdsByBusiness,
} from "@/lib/store";

const rupees = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

function catererOf(order: StoredOrder): string {
  return order.vendors?.find((v) => v?.name?.trim())?.name?.trim() || order.vendor || "Bhojpatra";
}

function vendorUserIdsOf(order: StoredOrder): Promise<string[]> {
  const ids = (order.vendors ?? []).map((v) => v?.id?.trim()).filter((id): id is string => !!id);
  return vendorOwnerUserIds([...new Set(ids)]);
}

/** Customer's "Booking confirmed" message. */
function customerConfirmed(order: StoredOrder) {
  return {
    title: "Booking confirmed 🎉",
    body: `${catererOf(order)} · ${order.occasion} for ${order.guests} guests`,
    url: `/order/${order.id}`,
    channelId: "payments" as const,
  };
}

/**
 * The order just became real (placed pay-later, or the first payment landed
 * on a checkout): ask each booked vendor to accept it, tell the referral
 * partner, and — when money came with it — tell the customer.
 */
export function pushOrderPlaced(order: StoredOrder): void {
  queuePush(async () => {
    const jobs: Promise<void>[] = [];

    const vendorIds = await vendorUserIdsOf(order);
    if (vendorIds.length) {
      const when = order.date ? ` on ${order.date}` : "";
      jobs.push(
        sendPush(vendorIds, {
          title: "New booking request",
          body: `${order.customer} · ${order.occasion}${when}, ${order.guests} guests — tap to accept`,
          url: `/vendor-order/${order.id}`,
          channelId: "orders",
        }),
      );
    }

    if (order.referralCode) {
      const partnerIds = await userIdsForReferralCode(order.referralCode);
      if (partnerIds.length) {
        jobs.push(
          sendPush(partnerIds, {
            title: "New booking with your code",
            body: `${order.occasion} for ${order.guests} guests was booked with code ${order.referralCode.toUpperCase()}`,
            url: "/partner",
            channelId: "payments",
          }),
        );
      }
    }

    // The venue's owner hears about a booking of their venue (they're linked
    // to it, not credited as its referrer).
    if (order.venueOwnerCode && order.venueOwnerCode !== order.referralCode) {
      const ownerIds = await userIdsForReferralCode(order.venueOwnerCode);
      if (ownerIds.length) {
        jobs.push(
          sendPush(ownerIds, {
            title: "New booking for your venue",
            body: `${order.occasion} for ${order.guests} guests${order.date ? ` on ${order.date}` : ""}`,
            url: "/partner",
            channelId: "bookings",
          }),
        );
      }
    }

    if (order.userId) {
      const paid = Number(order.paid) || 0;
      jobs.push(
        sendPush(
          [order.userId],
          paid <= 0
            ? {
                title: "Booking received",
                body: `${catererOf(order)} · ${order.occasion}${order.date ? ` on ${order.date}` : ""} — we'll let you know when it's accepted`,
                url: `/order/${order.id}`,
                channelId: "bookings",
              }
            : order.status === "Confirmed"
              ? customerConfirmed(order)
              : {
                  title: "Payment received",
                  body: `${rupees(paid)} for ${catererOf(order)}`,
                  url: `/order/${order.id}`,
                  channelId: "payments",
                },
        ),
      );
    }

    await Promise.all(jobs);
  });
}

/** Pending → Confirmed (advance captured): tell the customer and the vendor. */
export function pushOrderConfirmed(order: StoredOrder): void {
  queuePush(async () => {
    const vendorIds = await vendorUserIdsOf(order);
    await Promise.all([
      order.userId ? sendPush([order.userId], customerConfirmed(order)) : Promise.resolve(),
      vendorIds.length
        ? sendPush(vendorIds, {
            title: "Booking confirmed",
            body: `${order.customer} · ${order.occasion}${order.date ? ` on ${order.date}` : ""} — advance received`,
            url: `/vendor-order/${order.id}`,
            channelId: "orders",
          })
        : Promise.resolve(),
    ]);
  });
}

/** The vendor accepted the booking: tell the customer. */
export function pushVendorAccepted(order: StoredOrder, business: string): void {
  if (!order.userId) return;
  const userId = order.userId;
  queuePush(() =>
    sendPush([userId], {
      title: "Booking accepted",
      body: `${business || catererOf(order)} accepted your ${order.occasion} booking`,
      url: `/order/${order.id}`,
      channelId: "bookings",
    }),
  );
}

/**
 * The vendor declined: admins (the team reassigns or refunds) and the
 * customer, who already gets the decline email — the push says the same.
 */
export function pushVendorDeclined(order: StoredOrder, business: string): void {
  const caterer = business || catererOf(order);
  queuePush(async () => {
    await Promise.all([
      sendPushToRole("admin", {
        title: "Vendor declined a booking",
        body: `${caterer} declined ${order.id} (${order.occasion}) — reassign or refund`,
        url: "/",
        channelId: "orders",
      }),
      order.userId
        ? sendPush([order.userId], {
            title: "Your caterer can't take this booking",
            body: `${caterer} declined your ${order.occasion} booking — our team will contact you about options or a refund`,
            url: `/order/${order.id}`,
            channelId: "bookings",
          })
        : Promise.resolve(),
    ]);
  });
}

/** A later payment landed on an order (no status change): customer + vendor. */
export function pushPaymentReceived(order: StoredOrder, amount: number): void {
  if (!(amount > 0)) return;
  queuePush(async () => {
    const vendorIds = await vendorUserIdsOf(order);
    await Promise.all([
      order.userId
        ? sendPush([order.userId], {
            title: "Payment received",
            body: `${rupees(amount)} for ${catererOf(order)}`,
            url: `/order/${order.id}`,
            channelId: "payments",
          })
        : Promise.resolve(),
      vendorIds.length
        ? sendPush(vendorIds, {
            title: "Payment received",
            body: `${rupees(amount)} paid on ${order.customer}'s ${order.occasion} booking`,
            url: `/vendor-order/${order.id}`,
            channelId: "orders",
          })
        : Promise.resolve(),
    ]);
  });
}

/** A Razorpay payment for this booking failed: tell the customer. */
export function pushPaymentFailed(userId: string | undefined, bookingId: string, amount: number): void {
  if (!userId) return;
  queuePush(() =>
    sendPush([userId], {
      title: "Payment didn't go through",
      body: `Your payment${amount > 0 ? ` of ${rupees(amount)}` : ""} for booking ${bookingId} failed. You can try again from your booking.`,
      url: `/order/${bookingId}`,
      channelId: "payments",
    }),
  );
}

/** The booking moved to Cancelled. A customer cancel tells the vendor; an
 *  admin cancel tells both the customer and the vendor. */
export function pushBookingCancelled(order: StoredOrder, by: "customer" | "admin"): void {
  queuePush(async () => {
    const vendorIds = await vendorUserIdsOf(order);
    await Promise.all([
      by === "admin" && order.userId
        ? sendPush([order.userId], {
            title: "Booking cancelled",
            body: `Your ${order.occasion} booking with ${catererOf(order)} was cancelled`,
            url: `/order/${order.id}`,
            channelId: "bookings",
          })
        : Promise.resolve(),
      vendorIds.length
        ? sendPush(vendorIds, {
            title: by === "customer" ? "Booking cancelled by customer" : "Booking cancelled",
            body: `${order.customer} · ${order.occasion}${order.date ? ` on ${order.date}` : ""} was cancelled`,
            url: `/vendor-order/${order.id}`,
            channelId: "orders",
          })
        : Promise.resolve(),
    ]);
  });
}

/** A refund was approved (not yet paid): tell the customer. */
export function pushRefundApproved(refund: {
  userId?: string;
  bookingId: string;
  amount: number;
}): void {
  if (!refund.userId) return;
  const userId = refund.userId;
  queuePush(() =>
    sendPush([userId], {
      title: "Refund approved",
      body: `${rupees(refund.amount)} for booking ${refund.bookingId} is approved and on its way`,
      url: `/order/${refund.bookingId}`,
      channelId: "payments",
    }),
  );
}

/** A refund was paid out: tell the customer. */
export function pushRefundPaid(refund: {
  userId?: string;
  bookingId: string;
  amount: number;
}): void {
  if (!refund.userId) return;
  const userId = refund.userId;
  queuePush(() =>
    sendPush([userId], {
      title: "Refund paid",
      body: `${rupees(refund.amount)} refunded for booking ${refund.bookingId}`,
      url: `/order/${refund.bookingId}`,
      channelId: "payments",
    }),
  );
}

/* ── Vendor / partner account events ────────────────────────────────────── */

/** Admin decided a vendor's KYC application. */
export function pushApplicationDecision(
  ownerUserId: string | undefined,
  decision: "verified" | "rejected" | "changes-requested",
): void {
  if (!ownerUserId) return;
  const userId = ownerUserId;
  const msg =
    decision === "verified"
      ? { title: "You're verified on Bhojpatra", body: "Your application was approved — your listing can now go live." }
      : decision === "changes-requested"
        ? { title: "Changes needed on your application", body: "Our team asked for a few fixes — open the app to see what to change." }
        : { title: "Application not approved", body: "Your vendor application wasn't approved. Open the app for the reason." };
  queuePush(() => sendPush([userId], { ...msg, url: "/vendor", channelId: "orders" }));
}

/** Admin published or took down a vendor's listing. */
export function pushListingModeration(
  ownerUserId: string | undefined,
  status: "Approved" | "Hidden",
): void {
  if (!ownerUserId) return;
  const userId = ownerUserId;
  queuePush(() =>
    sendPush([userId], {
      ...(status === "Approved"
        ? { title: "Your menu is live", body: "Customers can now see and book your listing on Bhojpatra." }
        : { title: "Your listing was taken down", body: "Your listing is hidden from customers. Contact Bhojpatra support for details." }),
      url: "/vendor",
      channelId: "orders",
    }),
  );
}

/** Admin disapproved one stall or dish. */
export function pushItemRejected(ownerUserId: string | undefined, label: string): void {
  if (!ownerUserId) return;
  const userId = ownerUserId;
  queuePush(() =>
    sendPush([userId], {
      title: "An item needs changes",
      body: `${label} was not approved and is hidden from customers — open the app to see why.`,
      url: "/vendor",
      channelId: "orders",
    }),
  );
}

/** A payout to a vendor was recorded (advance on one booking, or a period
 *  settlement). Settlements name the vendor by business. */
export function pushVendorPayout(
  business: string,
  amount: number,
  what: { kind: "advance"; bookingId: string } | { kind: "settlement"; period: string },
): void {
  queuePush(async () => {
    const ids = await vendorOwnerUserIdsByBusiness(business);
    if (!ids.length) return;
    await sendPush(ids, {
      title: what.kind === "advance" ? "Advance payout sent" : "Payout sent",
      body:
        what.kind === "advance"
          ? `${rupees(amount)} advance for booking ${what.bookingId}`
          : `${rupees(amount)} for ${what.period}`,
      url: "/vendor",
      channelId: "payments",
    });
  });
}

/** Admin published or hid a venue-owner partner's venue. */
export function pushVenueModeration(
  ownerCode: string | undefined,
  venueName: string,
  status: "Approved" | "Hidden",
): void {
  if (!ownerCode) return;
  const code = ownerCode;
  queuePush(async () => {
    const ids = await userIdsForReferralCode(code);
    if (!ids.length) return;
    await sendPush(ids, {
      ...(status === "Approved"
        ? { title: "Your venue is live", body: `${venueName} is now listed on Bhojpatra.` }
        : { title: "Your venue was taken down", body: `${venueName} is hidden from customers. Contact Bhojpatra support for details.` }),
      url: "/partner",
      channelId: "bookings",
    });
  });
}
