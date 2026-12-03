/**
 * Customer store.
 *
 * Backs the admin "Customer Management" console. Persisted to Postgres (Neon) or
 * a local JSON file via the shared `createStore` helper — the same idiom as
 * `vendorApplications.ts`. The console lists real customer accounts (see
 * `listAdminCustomers`); this table holds admin-added customers and the
 * admin's edits layered over accounts. The old sample rows (`mockData.ts`)
 * may still sit in the table but are never listed.
 */
import { randomUUID } from "crypto";
import { createStore } from "@/lib/store";
import { effectiveRole, listUsers } from "@/lib/users";
import type { StoredOrder } from "@/app/api/bookings/route";
import type {
  AdminCustomer,
  CustomerQuery,
  CustomerStatus,
  Paginated,
} from "@/lib/admin/types";
import { adminCustomers as SEED_CUSTOMERS } from "@/lib/admin/mockData";

/** The stored shape — the admin projection plus bookkeeping fields. A deleted
 *  customer keeps its row (audit) but is hidden from the console. */
export interface CustomerRecord extends AdminCustomer {
  createdAt: string;
  deleted?: boolean;
}
const store = createStore<CustomerRecord>({
  table: "customers",
  idField: "id",
});

export const CUSTOMER_STATUSES: CustomerStatus[] = ["Active", "Inactive"];

export function readCustomers(): Promise<CustomerRecord[]> {
  return store.list();
}

export function writeCustomers(rows: CustomerRecord[]): Promise<void> {
  return store.upsertMany(rows);
}

export function getCustomer(id: string): Promise<CustomerRecord | null> {
  return store.get(id);
}

export function upsertCustomer(rec: CustomerRecord): Promise<void> {
  return store.upsert(rec);
}

/** New human-facing id, matching the seed convention (`CU-xxxxxx`). */
export function newCustomerId(): string {
  return `CU-${randomUUID().slice(0, 6).toUpperCase()}`;
}

/** The 12 sample customers the console used to seed itself with. They stay in
 *  the table untouched (never deleted) but are no longer listed: the console
 *  shows real people only. */
const SAMPLE_CUSTOMER_IDS = new Set(SEED_CUSTOMERS.map((c) => c.id));

const bookingStore = createStore<StoredOrder>({ table: "bookings", idField: "id" });

const last10 = (phone?: string) => (phone ?? "").replace(/\D/g, "").slice(-10);
const ACTIVE_BOOKING = new Set(["Pending", "Confirmed"]);

function joinedLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/**
 * The real customer list for the admin console: every signed-up customer
 * account (from `users`), with booking counts and spend taken from their
 * actual orders, plus any customer an admin added by hand.
 *
 * Admin edits (status, contact fixes, removal) are kept as a `customers` row
 * under the same id, layered over the account — so changing or hiding a
 * customer here never touches their login, bookings or payments.
 */
export async function listAdminCustomers(): Promise<CustomerRecord[]> {
  const [users, orders, stored] = await Promise.all([
    listUsers(),
    bookingStore.list(),
    store.list(),
  ]);
  const overrides = new Map(stored.map((r) => [r.id, r]));

  const fromAccounts: CustomerRecord[] = users
    .filter((u) => effectiveRole(u) === "customer")
    .map((u) => {
      const email = u.email.toLowerCase();
      const phone = last10(u.phone);
      const mine = orders.filter(
        (o) =>
          o.userId === u.id ||
          (!!o.email && o.email.toLowerCase() === email) ||
          (!!phone && last10(o.phone) === phone),
      );
      const latest = [...mine].sort((a, b) =>
        String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")),
      )[0];
      const base: CustomerRecord = {
        id: u.id,
        name: u.name?.trim() || latest?.customer || email,
        email,
        phone: u.phone || latest?.phone || "—",
        city: latest?.city || "—",
        joined: joinedLabel(u.createdAt),
        totalBookings: mine.length,
        activeBookings: mine.filter((o) => ACTIVE_BOOKING.has(o.status)).length,
        lifetimeSpend: mine.reduce((sum, o) => sum + (Number(o.paid) || 0), 0),
        status: "Active",
        createdAt: u.createdAt,
      };
      const edit = overrides.get(u.id);
      // Live booking figures always win; the admin's edits cover the rest.
      return edit
        ? {
            ...base,
            ...edit,
            totalBookings: base.totalBookings,
            activeBookings: base.activeBookings,
            lifetimeSpend: base.lifetimeSpend,
          }
        : base;
    });

  const accountIds = new Set(fromAccounts.map((c) => c.id));
  const addedByAdmin = stored.filter(
    (r) => !SAMPLE_CUSTOMER_IDS.has(r.id) && !accountIds.has(r.id) && !r.id.startsWith("USR-"),
  );

  return [...fromAccounts, ...addedByAdmin].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt)),
  );
}

/** One customer as the console sees it (account-backed or admin-added). */
export async function getAdminCustomer(id: string): Promise<CustomerRecord | null> {
  if (SAMPLE_CUSTOMER_IDS.has(id)) return null;
  return (await listAdminCustomers()).find((c) => c.id === id) ?? null;
}

/** Filtered, paginated projection for the admin console. Ported verbatim from
 *  the former `queryCustomers` in `mockData.ts` (hides soft-deleted rows). */
export function queryCustomers(
  params: CustomerQuery,
  source: CustomerRecord[],
): Paginated<AdminCustomer> {
  const { q = "", city = "All", status = "All", page = 1, pageSize = 8 } =
    params;
  const needle = q.trim().toLowerCase();
  const filtered = source
    .filter((c) => !c.deleted)
    .filter((c) => {
      const matchesQ =
        !needle ||
        c.name.toLowerCase().includes(needle) ||
        c.email.toLowerCase().includes(needle) ||
        c.phone.toLowerCase().includes(needle);
      const matchesCity = city === "All" || c.city === city;
      const matchesStatus = status === "All" || c.status === status;
      return matchesQ && matchesCity && matchesStatus;
    });
  const total = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    data: filtered.slice(start, start + pageSize).map(toAdminCustomer),
    page,
    pageSize,
    total,
  };
}

/** Client-safe projection (drops internal bookkeeping). */
export function toAdminCustomer(r: CustomerRecord): AdminCustomer {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    city: r.city,
    joined: r.joined,
    totalBookings: r.totalBookings,
    activeBookings: r.activeBookings,
    lifetimeSpend: r.lifetimeSpend,
    status: r.status,
  };
}

export function isCustomerStatus(v: unknown): v is CustomerStatus {
  return v === "Active" || v === "Inactive";
}
