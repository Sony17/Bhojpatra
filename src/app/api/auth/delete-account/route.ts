/**
 * POST /api/auth/delete-account — a signed-in person deletes their own
 * account (required by Google Play and the App Store; the mobile apps call it
 * from Settings & privacy → Delete my account).
 *
 * Body: { confirm: "DELETE" }  →  { ok: true }
 *   400 wrong confirm · 401 no session · 403 admin account
 *   409 { error } while the person still has an open booking
 *
 * Nothing that tax law needs is hard-deleted. Bookings, payments, refunds and
 * settlements stay; the person's own bookings only lose the phone number and
 * event address. The user row is anonymised (not removed) so those records
 * keep pointing at something. Then:
 *   - customer: the admin "customers" row is hidden and anonymised;
 *   - vendor: the listing is hidden (moderation "Hidden") and their uploaded
 *     photos are dropped. The vendor application (KYC, bank details for the
 *     final settlement) is left for the team to handle;
 *   - partner: the referral code is deactivated and any venue they listed is
 *     taken down, as when the owner deletes it.
 * Finally every session and push token of the account is removed and the
 * session cookie cleared.
 */
import { destroySession, getSessionUser } from "@/lib/auth";
import { getCustomer, upsertCustomer, type CustomerRecord } from "@/lib/customers";
import {
  createStore,
  deletePushTokensForUser,
  deleteSessionsForUser,
  isMissingTable,
} from "@/lib/store";
import { getUserById, saveUser, type UserRecord } from "@/lib/users";
import { findVendorByOwner, saveVendor } from "@/lib/vendorMenus";
import { orderMatchesVendor } from "@/lib/vendorOrders";
import { deleteVendorPhoto, listAllPhotosByOwner } from "@/lib/vendorPhotos";
import type { StoredOrder } from "@/app/api/bookings/route";
import type { PartnerRecord } from "@/app/api/partners/route";
import type { VenueRecord } from "@/lib/venues";

export const dynamic = "force-dynamic";

const bookingStore = createStore<StoredOrder>({ table: "bookings", idField: "id" });
const partnerStore = createStore<PartnerRecord>({ table: "partners", idField: "code" });
const venueStore = createStore<VenueRecord>({ table: "venues", idField: "id" });

const OPEN_BOOKING_ERROR = "You have upcoming bookings — cancel or complete them first.";
const DELETED_NAME = "Deleted user";

/** Still in play: not completed/cancelled. A checkout that was opened but
 *  never paid (`awaitingPayment`) is not a booking and doesn't block. */
const isOpen = (o: StoredOrder) =>
  !o.awaitingPayment && o.status !== "Completed" && o.status !== "Cancelled";

/** The person's own order with their phone and event address removed. */
function strippedOrder(o: StoredOrder): StoredOrder {
  const next: StoredOrder = { ...o, phone: "" };
  delete next.venue;
  if (next.invoice) {
    const invoice = { ...next.invoice, venue: o.city && o.city !== "—" ? o.city : "" };
    delete invoice.customerPhone;
    next.invoice = invoice;
  }
  if (typeof next.receipt === "string") {
    next.receipt = next.receipt.replace(/^(\s*Venue:\s*).*$/gm, "$1-");
  }
  return next;
}

export async function POST(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (body.confirm !== "DELETE") {
    return Response.json({ error: "Type DELETE to confirm." }, { status: 400 });
  }
  if (sessionUser.role === "admin") {
    return Response.json(
      { error: "Admin accounts can't be deleted here." },
      { status: 403 },
    );
  }

  try {
    const record = await getUserById(sessionUser.id);
    if (!record) {
      return Response.json({ error: "Not signed in." }, { status: 401 });
    }
    const role = sessionUser.role;
    const email = record.email.trim().toLowerCase();

    // ── Refuse while anything is still open ──────────────────────────────
    const orders = await bookingStore.list();
    const own = orders.filter(
      (o) => o.userId === record.id || (!!email && o.email?.trim().toLowerCase() === email),
    );
    const vendor = role === "vendor" ? await findVendorByOwner(record.id) : null;
    const assigned = vendor ? orders.filter((o) => orderMatchesVendor(o, vendor)) : [];
    if (own.some(isOpen) || assigned.some(isOpen)) {
      return Response.json({ error: OPEN_BOOKING_ERROR }, { status: 409 });
    }

    const now = new Date().toISOString();

    // ── Bookings: kept for tax records, minus phone + event address ──────
    for (const o of own) {
      const next = strippedOrder(o);
      if (JSON.stringify(next) !== JSON.stringify(o)) await bookingStore.upsert(next);
    }

    // ── Vendor: take the listing down ────────────────────────────────────
    if (vendor) {
      await saveVendor({
        ...vendor,
        moderation: "Hidden",
        approvedSnapshot: undefined,
        updatedAt: now,
      });
    }

    // ── Partner: deactivate the referral code(s) and listed venues ───────
    const codes = [
      ...new Set(
        (record.partnerRoles ?? [])
          .map((m) => m?.referralCode?.trim().toUpperCase())
          .filter((c): c is string => !!c),
      ),
    ];
    for (const code of codes) {
      const partner = await partnerStore.get(code);
      if (partner && !partner.deleted) await partnerStore.upsert({ ...partner, deleted: true });
    }
    if (codes.length) {
      const venues = await venueStore.list();
      for (const v of venues) {
        if (!v.deleted && codes.includes(String(v.ownerCode ?? "").toUpperCase())) {
          await venueStore.upsert({ ...v, deleted: true });
        }
      }
    }

    // ── Uploaded photos (vendor listing / venue gallery) ─────────────────
    if (role === "vendor" || role === "partner") {
      for (const photo of await listAllPhotosByOwner(record.id)) {
        await deleteVendorPhoto(photo).catch((err) =>
          console.error(`[delete-account] photo ${photo.id} not removed`, err),
        );
      }
    }

    // ── Admin customer console: hide + anonymise the overlay row ─────────
    const deletedEmail = `deleted+${record.id.toLowerCase()}@bhojpatra.invalid`;
    if (role === "customer") {
      const existing = await getCustomer(record.id);
      const row: CustomerRecord = {
        id: record.id,
        joined: "—",
        totalBookings: 0,
        activeBookings: 0,
        lifetimeSpend: 0,
        createdAt: record.createdAt,
        ...existing,
        name: DELETED_NAME,
        email: deletedEmail,
        phone: "—",
        city: "—",
        status: "Inactive",
        deleted: true,
      };
      await upsertCustomer(row);
    }

    // ── The user row: anonymised, never removed ──────────────────────────
    const anonymised: UserRecord = {
      ...record,
      name: DELETED_NAME,
      email: deletedEmail,
      passwordHash: "",
      deletedAt: now,
    };
    delete anonymised.phone;
    delete anonymised.resetTokenHash;
    delete anonymised.resetExpires;
    await saveUser(anonymised);

    // ── Sign out everywhere, stop pushes ─────────────────────────────────
    try {
      await deletePushTokensForUser(record.id);
    } catch (err) {
      if (!isMissingTable(err)) console.error("[delete-account] push tokens not removed", err);
    }
    await deleteSessionsForUser(record.id);
    await destroySession();

    return Response.json({ ok: true });
  } catch (err) {
    console.error("Failed to delete account", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
