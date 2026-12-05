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
import { userIdsForReferralCode, vendorOwnerUserIds } from "@/lib/store";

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

    if (order.userId && (Number(order.paid) || 0) > 0) {
      jobs.push(
        sendPush(
          [order.userId],
          order.status === "Confirmed"
            ? customerConfirmed(order)
            : {
                title: "Payment received",
                body: `${rupees(order.paid)} for ${catererOf(order)}`,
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

/** The vendor declined: admins only (the team reassigns; no customer push). */
export function pushVendorDeclined(order: StoredOrder, business: string): void {
  queuePush(() =>
    sendPushToRole("admin", {
      title: "Vendor declined a booking",
      body: `${business || catererOf(order)} declined ${order.id} (${order.occasion}) — reassign or refund`,
      url: "/",
      channelId: "orders",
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
