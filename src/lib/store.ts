/**
 * Storage layer — Postgres (Amazon RDS via node-postgres, or Neon's serverless
 * HTTP driver until the AWS cutover). The database is REQUIRED.
 *
 * Every record store in the app (bookings, payments, leads, partners, venues,
 * vendor applications, KYC document metadata, users, sessions, CMS content, …)
 * reads and writes Postgres via this module. There is NO file fallback: if no
 * connection string is configured the first query throws a clear error rather
 * than silently persisting to an ephemeral disk (which 500s on Vercel's
 * read-only serverless filesystem anyway).
 *
 * Each store is a single table of the shape `(id, seq, data jsonb, updated_at)`:
 * the full record lives in `data` verbatim. `seq` preserves insertion order;
 * callers reverse/sort as needed.
 */
import type { Pool } from "pg";

// This module is also reachable from client bundles (vendorMenus.ts exports
// pure helpers to client components), so it must not import Node built-ins
// statically: `fs` is fetched at run time, and `pg` is aliased to an empty
// stub for browser builds in next.config.ts. Queries only ever run on the server.
const nodeFs = () => process.getBuiltinModule("fs") as typeof import("fs");

// Neon/Postgres connection string. Vercel's Neon integration provisions the
// same database under several env var names (`DATABASE_URL`, `POSTGRES_URL`,
// the *_UNPOOLED / *_NON_POOLING direct-connection variants, etc.), and which
// ones exist can differ per environment. So we accept any of the known names,
// preferring the pooled connection string the serverless HTTP driver wants.
//
// Each value is matched with a regex rather than used verbatim because it's
// often pasted with surrounding junk (a leading `DATABASE_URL=`, a comment
// line, or even a whole multi-line .env block). A connection string contains no
// whitespace, so this pulls out exactly the first `postgres(ql)://…` token; a
// var with none is skipped.
const DB_URL_ENV_VARS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL_NON_POOLING",
] as const;
function getDatabaseUrl(): string | undefined {
  return DB_URL_ENV_VARS.reduce<string | undefined>(
    (found, name) =>
      found ?? (process.env[name] ?? "").match(/postgres(?:ql)?:\/\/\S+/i)?.[0],
    undefined,
  );
}

// Which driver talks to the database:
//   - "pg"   node-postgres connection pool — Amazon RDS / any plain Postgres
//            (long-running server: App Runner, ECS, `next start`, Docker).
//   - "neon" @neondatabase/serverless over HTTP — the pre-migration Neon DB.
// `DB_DRIVER` forces one; otherwise a `*.neon.tech` host picks "neon" and
// every other host picks "pg". The Neon branch is deleted at migration step M6.
export type DbDriver = "pg" | "neon";
export function dbDriver(): DbDriver {
  const forced = (process.env.DB_DRIVER ?? "").trim().toLowerCase();
  if (forced === "pg" || forced === "neon") return forced;
  const url = getDatabaseUrl() ?? "";
  return /@[^/]*\.neon\.tech/i.test(url) ? "neon" : "pg";
}

// TLS for the pg pool. RDS certificates chain to Amazon's own RDS CA, which is
// not in Node's default trust store — the Docker image bundles it (see
// Dockerfile) and `DB_SSL_CA_FILE` points at it, so the server is verified.
// `DB_SSL=disable` is for a local Postgres only; `DB_SSL=no-verify` encrypts
// without verifying (last resort, never with a public endpoint).
const DEFAULT_RDS_CA = "/app/certs/rds-global-bundle.pem";
function pgSsl(url: string): false | { ca?: string; rejectUnauthorized: boolean } {
  const mode = (process.env.DB_SSL ?? "").trim().toLowerCase();
  const host = /@([^/:?]+)/.exec(url)?.[1] ?? "";
  if (mode === "disable" || (!mode && /^(localhost|127\.0\.0\.1|postgres|db)$/.test(host))) {
    return false;
  }
  if (mode === "no-verify") return { rejectUnauthorized: false };
  const caFile = process.env.DB_SSL_CA_FILE?.trim() || DEFAULT_RDS_CA;
  const fs = nodeFs();
  return fs.existsSync(caFile)
    ? { ca: fs.readFileSync(caFile, "utf8"), rejectUnauthorized: true }
    : { rejectUnauthorized: true };
}

type QueryFn = (text: string, params: unknown[]) => Promise<Record<string, unknown>[]>;

// Lazily create the client on first use. Creating it at module load would
// crash the build (Next.js evaluates route modules to collect page data);
// lazy init keeps importing this module side-effect free and confines the
// "database required" error to an actual query.
let queryFn: QueryFn | null = null;
let pool: Pool | null = null;
async function getQuery(): Promise<QueryFn> {
  if (queryFn) return queryFn;
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) {
    throw new Error(
      "DATABASE_URL is required — set a Postgres connection string " +
        "(DATABASE_URL or POSTGRES_URL). There is no file fallback.",
    );
  }
  if (dbDriver() === "neon") {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(dbUrl);
    queryFn = async (text, params) =>
      (await sql.query(text, params)) as Record<string, unknown>[];
  } else {
    const { Pool } = await import("pg");
    // sslmode in the URL would override the explicit ssl config below.
    const connectionString = dbUrl.replace(/([?&])sslmode=[^&]*&?/i, "$1").replace(/[?&]$/, "");
    pool = new Pool({
      connectionString,
      ssl: pgSsl(dbUrl),
      max: Number(process.env.DB_POOL_MAX) || 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    // An idle client dropped by the server must not crash the process.
    pool.on("error", (err) => console.error("Postgres pool error", err));
    const p = pool;
    queryFn = async (text, params) => (await p.query(text, params)).rows;
  }
  return queryFn;
}

// Neon's serverless database autosuspends when idle, so the first query after a
// lull can hit a cold connection and fail once. Since there's no file fallback,
// that single blip would otherwise 500 the request (e.g. a support-callback that
// then shows "Couldn't send your request"). A short backoff-and-retry turns the
// transient hiccup into a success. All our operations are idempotent
// (upsert/delete/select), so re-running a query is always safe.
function isTransient(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("fetch failed") ||
    msg.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("econnreset") ||
    msg.includes("etimedout") ||
    msg.includes("terminated") ||
    msg.includes("socket") ||
    msg.includes("network") ||
    msg.includes("connection")
  );
}

async function runQuery(
  text: string,
  params: unknown[] = [],
): Promise<Record<string, unknown>[]> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await (await getQuery())(text, params);
    } catch (err) {
      lastErr = err;
      if (attempt === 2 || !isTransient(err)) throw err;
      // 150ms, then 300ms — enough for a Neon cold-start or a dropped pooled
      // connection to settle.
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
  throw lastErr;
}

// The tables we own. Store table names are interpolated into SQL (they can't be
// bound as parameters), so this whitelist is what keeps that interpolation safe
// — a store may only ever name one of these literals, never external input.
const TABLES = [
  "bookings",
  "payments",
  "payment_events",
  "refunds",
  "settlements",
  "leads",
  "partners",
  "venues",
  "vendor_applications",
  "kyc_documents",
  "customers",
  "coupons",
  "campaigns",
  "content_items",
  "enquiries",
  "support_tickets",
  "reviews",
  "users",
  "sessions",
  "vendors",
  "vendor_photos",
  "review_photos",
  "feedback",
] as const;
type Table = (typeof TABLES)[number];

/** Tables a newer feature creates on first use, so shipping it needs no manual
 *  DDL on the production database (the app user holds CREATE on `public`). */
const ensured = new Set<Table>();
export async function ensureStoreTable(table: Table): Promise<void> {
  if (ensured.has(table)) return;
  if (!TABLES.includes(table)) throw new Error(`Unknown store table: ${table}`);
  await runQuery(
    `create table if not exists ${table} (
       id         text primary key,
       seq        bigint generated always as identity,
       data       jsonb not null,
       updated_at timestamptz not null default now()
     )`,
  );
  ensured.add(table);
}

export interface RecordStore<T> {
  /** Every record, oldest-first (insertion order), like the old file array. */
  list(): Promise<T[]>;
  /** One record by its id-field value, or null. */
  get(id: string): Promise<T | null>;
  /** Records whose top-level string field equals `value` (oldest-first) —
   *  filtered in Postgres, so a per-owner lookup doesn't pull every row.
   *  `caseInsensitive` compares lower(trim(field)) with lower(trim(value)). */
  listWhere(field: string, value: string, opts?: { caseInsensitive?: boolean }): Promise<T[]>;
  /** Records whose top-level array `field` holds an object with `key` equal
   *  to `value` (e.g. orders whose `vendors` include `{ id: "v1" }`),
   *  oldest-first — a jsonb containment filter in Postgres. */
  listWithItem(field: string, key: string, value: string): Promise<T[]>;
  /** Insert or replace a single record (idempotent on its id-field). */
  upsert(record: T): Promise<void>;
  /** Insert-or-replace many; used where a route rewrote the whole array after
   *  an in-memory mutation. */
  upsertMany(records: T[]): Promise<void>;
  /** Hard-delete a record by its id-field value. No-op if the id isn't present. */
  remove(id: string): Promise<void>;
}

export function createStore<T>(opts: {
  table: Table;
  /** The field on the record that holds its unique id (e.g. "id", "code"). */
  idField: keyof T & string;
}): RecordStore<T> {
  const { table, idField } = opts;
  if (!TABLES.includes(table)) throw new Error(`Unknown store table: ${table}`);
  const keyOf = (r: T) => String((r as Record<string, unknown>)[idField]);

  async function dbUpsert(record: T): Promise<void> {
    await runQuery(
      `insert into ${table} (id, data) values ($1, $2::jsonb)
       on conflict (id) do update set data = excluded.data, updated_at = now()`,
      [keyOf(record), JSON.stringify(record)],
    );
  }

  return {
    async list() {
      const rows = await runQuery(
        `select data from ${table} order by seq asc`,
      );
      return rows.map((r) => (r as { data: T }).data);
    },

    async get(id) {
      const rows = await runQuery(
        `select data from ${table} where id = $1`,
        [id],
      );
      return rows.length ? (rows[0].data as T) : null;
    },

    async listWhere(field, value, opts) {
      const rows = opts?.caseInsensitive
        ? await runQuery(
            `select data from ${table} where lower(trim(data->>$1)) = lower(trim($2)) order by seq asc`,
            [field, value],
          )
        : await runQuery(
            `select data from ${table} where data->>$1 = $2 order by seq asc`,
            [field, value],
          );
      return rows.map((r) => (r as { data: T }).data);
    },

    async listWithItem(field, key, value) {
      const rows = await runQuery(
        `select data from ${table}
          where data->$1 @> jsonb_build_array(jsonb_build_object($2::text, $3::text))
          order by seq asc`,
        [field, key, value],
      );
      return rows.map((r) => (r as { data: T }).data);
    },

    async upsert(record) {
      await dbUpsert(record);
    },

    async upsertMany(records) {
      if (!records.length) return;
      for (const rec of records) await dbUpsert(rec);
    },

    async remove(id) {
      await runQuery(`delete from ${table} where id = $1`, [id]);
    },
  };
}

/**
 * Single-row settings (e.g. the merchant UPI config, the CMS content blobs).
 * Stored in a `settings` key/value table in Postgres.
 */
export async function readSingleton<T>(
  key: string,
): Promise<Partial<T> | null> {
  const rows = await runQuery(
    `select data from settings where key = $1`,
    [key],
  );
  return rows.length ? (rows[0].data as Partial<T>) : null;
}

/** Several singletons in one round trip, keyed by key (missing keys absent). */
export async function readSingletons(
  keys: string[],
): Promise<Record<string, unknown>> {
  const rows = await runQuery(
    `select key, data from settings where key = any($1)`,
    [keys],
  );
  return Object.fromEntries(rows.map((r) => [r.key as string, r.data]));
}

export async function writeSingleton<T>(key: string, value: T): Promise<void> {
  await runQuery(
    `insert into settings (key, data) values ($1, $2::jsonb)
     on conflict (key) do update set data = excluded.data, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}

/** Delete a singleton so the next read falls back to its default. No-op if the
 *  key isn't present. Used by CMS "reset to defaults" actions. */
export async function deleteSingleton(key: string): Promise<void> {
  await runQuery(`delete from settings where key = $1`, [key]);
}

/**
 * Occasion names ranked by booked revenue (sum of `amount` on orders that
 * aren't cancelled), highest first. Aggregated in SQL so only the names and
 * totals cross the wire, not every booking row. Totals stay server-side.
 */
export async function topBookingOccasions(limit = 10): Promise<string[]> {
  const rows = await runQuery(
    `select lower(trim(data->>'occasion')) as occasion,
            sum(coalesce((data->>'amount')::numeric, 0)) as revenue
       from bookings
      where coalesce(data->>'status', '') <> 'Cancelled'
        and coalesce(trim(data->>'occasion'), '') <> ''
      group by 1
      order by revenue desc
      limit $1`,
    [limit],
  );
  return rows.map((r) => String((r as { occasion: string }).occasion));
}

/** Venue rows for the sitemap: id, timestamps and the public-filter fields
 *  only — never the full `data` blob (images etc.). Throws on DB failure. */
export async function venueSitemapRows(): Promise<
  {
    id: string;
    updatedAt: string | Date | null;
    status: string | null;
    deleted: unknown;
    createdAt: string | null;
  }[]
> {
  const rows = await runQuery(
    `select id,
            updated_at,
            data->>'status' as status,
            data->'deleted' as deleted,
            data->>'createdAt' as created_at
       from venues
      order by seq`,
  );
  return rows.map((r) => ({
    id: String(r.id),
    updatedAt: (r.updated_at as string | Date | null) ?? null,
    status: (r.status as string | null) ?? null,
    deleted: r.deleted ?? null,
    createdAt: (r.created_at as string | null) ?? null,
  }));
}

/** Items waiting for an admin, counted in the database so only numbers travel
 *  (the sidebar polls this; never list whole tables for it). */
export interface AdminWaitingCounts {
  vendorApplications: number;
  vendorReReviews: number;
  /** Pending fast-track (no-login form) applications without an account. */
  fastTrack: number;
  venues: number;
  menus: number;
  supportOpen: number;
  newLeads: number;
  newEnquiries: number;
}

/** Identity fields of one waiting item — enough for the Prod / Test views to
 *  tell a test item from a real one (see `adminWaitingCounts`'s `keep`). */
export interface WaitingItem {
  kind: "application" | "venue" | "vendor" | "ticket" | "lead" | "enquiry";
  id: string;
  userId: string;
  email: string;
  ownerCode: string;
  bookingId: string;
}

export async function adminWaitingCounts(
  since: {
    /** ISO time: count leads / enquiries created after it. */
    leads: string;
    enquiries: string;
  },
  /** Which items to count (the Prod / Test view); default every item. */
  keep: (item: WaitingItem) => boolean = () => true,
): Promise<AdminWaitingCounts> {
  // Each rule mirrors its console's "Pending" figure:
  // - applications: status Pending; re-review = Verified with a document
  //   back to Pending (needsReReview);
  // - venues: status Pending, not deleted;
  // - menus: owner-run vendors whose moderation is Pending or unset AND whose
  //   KYC application is Verified — the Menus "Pending Review" bucket
  //   (moderationBucket). The application is matched the applicationForOwner
  //   way: by ownerUserId, else by email on an application with no owner id.
  // - fast track: Pending no-login form applications with no account yet
  //   (their own Approvals tab; excluded from vendor_applications);
  // - support: status Open.
  // Each bucket returns the waiting items' identity fields only (never whole
  // records) so the view filter can count real vs test items.
  const item = (kind: string, user: string, email: string, code = "''", booking = "''") =>
    `coalesce(json_agg(json_build_object('kind', '${kind}', 'id', id,
       'userId', coalesce(${user}, ''), 'email', lower(coalesce(${email}, '')),
       'ownerCode', coalesce(${code}, ''), 'bookingId', coalesce(${booking}, ''))), '[]'::json)`;
  const app = item("application", "data->>'ownerUserId'", "data->>'email'");
  const rows = await runQuery(
    `select
       (select ${app} from vendor_applications
         where data->>'status' = 'Pending'
           and not (data->>'source' = 'fast-track' and coalesce(data->>'ownerUserId', '') = '')) as vendor_applications,
       (select ${app} from vendor_applications
         where data->>'status' = 'Pending'
           and (data->>'source' = 'fast-track' and coalesce(data->>'ownerUserId', '') = '')) as fast_track,
       (select ${app} from vendor_applications
         where data->>'status' = 'Verified'
           and jsonb_path_exists(data, '$.documents[*] ? (@.status == "Pending")')) as vendor_re_reviews,
       (select ${item("venue", "''", "''", "data->>'ownerCode'")} from venues
         where data->>'status' = 'Pending'
           and coalesce(data->>'deleted', 'false') <> 'true') as venues,
       (select ${item("vendor", "v.data->>'ownerUserId'", "v.data->>'ownerEmail'")} from vendors v
         where coalesce(v.data->>'ownerUserId', '') <> ''
           and coalesce(v.data->>'moderation', 'Pending') = 'Pending'
           and coalesce(
                 (select a.data->>'status' from vendor_applications a
                   where a.data->>'ownerUserId' = v.data->>'ownerUserId'
                   limit 1),
                 (select a.data->>'status' from vendor_applications a
                   where coalesce(a.data->>'ownerUserId', '') = ''
                     and coalesce(v.data->>'ownerEmail', '') <> ''
                     and lower(trim(a.data->>'email')) = lower(trim(v.data->>'ownerEmail'))
                   limit 1)
               ) = 'Verified') as menus,
       (select ${item("ticket", "''", "data->>'email'", "''", "data->>'bookingId'")} from support_tickets
         where data->>'status' = 'Open') as support_open,
       (select ${item("lead", "''", "data->>'email'")} from leads
         where data->>'createdAt' > $1) as new_leads,
       (select ${item("enquiry", "''", "data->>'email'")} from enquiries
         where data->>'createdAt' > $2) as new_enquiries`,
    [since.leads, since.enquiries],
  );
  const r = rows[0] ?? {};
  const n = (k: string) => {
    const raw = r[k];
    const list = (typeof raw === "string" ? JSON.parse(raw) : raw) as WaitingItem[] | null;
    return Array.isArray(list) ? list.filter(keep).length : 0;
  };
  return {
    vendorApplications: n("vendor_applications"),
    vendorReReviews: n("vendor_re_reviews"),
    fastTrack: n("fast_track"),
    venues: n("venues"),
    menus: n("menus"),
    supportOpen: n("support_open"),
    newLeads: n("new_leads"),
    newEnquiries: n("new_enquiries"),
  };
}

/* ── Mobile-app push tokens ──────────────────────────────────────────────────
 * `push_tokens` is NOT a jsonb record store: token / user_id / role are real
 * columns so a booking event can find who to notify with one indexed query.
 * Callers (src/lib/push.ts, the /api/push routes) must tolerate the table not
 * existing yet — see `isMissingTable`.
 */

export interface PushTokenRow {
  token: string;
  userId: string;
  role: string;
}

/** True when a query failed only because a table hasn't been created yet
 *  (Postgres 42P01 "relation … does not exist"). */
export function isMissingTable(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  if (code === "42P01") return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /relation "[^"]+" does not exist/i.test(msg);
}

/** Insert or take over a device token. The owner always comes from the
 *  session, so a shared phone re-registered by another account moves to it. */
export async function upsertPushToken(row: {
  token: string;
  userId: string;
  role: string;
  app: string;
  platform: string;
}): Promise<void> {
  await runQuery(
    `insert into push_tokens (token, user_id, role, app, platform)
     values ($1, $2, $3, $4, $5)
     on conflict (token) do update
       set user_id = excluded.user_id,
           role = excluded.role,
           app = excluded.app,
           platform = excluded.platform,
           updated_at = now()`,
    [row.token, row.userId, row.role, row.app, row.platform],
  );
}

/** Delete one token, only if it belongs to this user. */
export async function deleteUserPushToken(
  token: string,
  userId: string,
): Promise<void> {
  await runQuery(`delete from push_tokens where token = $1 and user_id = $2`, [
    token,
    userId,
  ]);
}

/** Delete every token a user registered (sign-out, account deletion). */
export async function deletePushTokensForUser(userId: string): Promise<void> {
  await runQuery(`delete from push_tokens where user_id = $1`, [userId]);
}

/** Delete tokens Expo reported as no longer registered. */
export async function deletePushTokens(tokens: string[]): Promise<void> {
  if (!tokens.length) return;
  await runQuery(`delete from push_tokens where token = any($1)`, [tokens]);
}

export async function pushTokensForUsers(
  userIds: string[],
): Promise<PushTokenRow[]> {
  if (!userIds.length) return [];
  const rows = await runQuery(
    `select token, user_id, role from push_tokens where user_id = any($1)`,
    [userIds],
  );
  return rows.map((r) => ({
    token: String(r.token),
    userId: String(r.user_id),
    role: String(r.role),
  }));
}

export async function pushTokensForRole(role: string): Promise<PushTokenRow[]> {
  const rows = await runQuery(
    `select token, user_id, role from push_tokens where role = $1`,
    [role],
  );
  return rows.map((r) => ({
    token: String(r.token),
    userId: String(r.user_id),
    role: String(r.role),
  }));
}

/** Owner user ids of the given vendor records (seed vendors have none).
 *  Reads only the one field, never the whole vendors table. */
export async function vendorOwnerUserIds(vendorIds: string[]): Promise<string[]> {
  if (!vendorIds.length) return [];
  const rows = await runQuery(
    `select distinct data->>'ownerUserId' as owner
       from vendors
      where id = any($1) and coalesce(data->>'ownerUserId', '') <> ''`,
    [vendorIds],
  );
  return rows.map((r) => String(r.owner));
}

/** User ids holding a partner membership with this referral code (case-
 *  insensitive, matching how bookings resolve codes). */
export async function userIdsForReferralCode(code: string): Promise<string[]> {
  if (!code.trim()) return [];
  const rows = await runQuery(
    `select id from users u
      where exists (
        select 1
          from jsonb_array_elements(
                 case when jsonb_typeof(u.data->'partnerRoles') = 'array'
                      then u.data->'partnerRoles' else '[]'::jsonb end
               ) m
         where upper(m->>'referralCode') = upper($1)
      )`,
    [code.trim()],
  );
  return rows.map((r) => String(r.id));
}

/** Hard-delete every server-side session of one user (account deletion). */
export async function deleteSessionsForUser(userId: string): Promise<void> {
  await runQuery(`delete from sessions where data->>'userId' = $1`, [userId]);
}

/** Owner user ids of live vendors with this business name (case-insensitive).
 *  Settlements and advances name the vendor by business, not id. */
export async function vendorOwnerUserIdsByBusiness(business: string): Promise<string[]> {
  if (!business.trim()) return [];
  const rows = await runQuery(
    `select distinct data->>'ownerUserId' as owner
       from vendors
      where lower(trim(data->>'business')) = lower(trim($1))
        and coalesce(data->>'ownerUserId', '') <> ''`,
    [business],
  );
  return rows.map((r) => String(r.owner));
}

/** Round-trip one trivial query; returns the latency in ms. Used by
 *  /api/health so the AWS migration swarm can see which database is live. */
export async function pingDatabase(): Promise<number> {
  const started = Date.now();
  await runQuery("select 1 as ok");
  return Date.now() - started;
}

/** The identity fields the Prod / Test views need to tell test rows from real
 *  ones — ids, owner links and emails only, never whole records. One round
 *  trip; built into an index by src/lib/testData.ts. */
export interface TestDataSources {
  users: { id: string; email: string; role: string; codes: string[] }[];
  partners: { code: string; email: string }[];
  vendors: { id: string; ownerUserId: string; ownerEmail: string }[];
  venues: { id: string; ownerCode: string }[];
  bookings: { id: string; userId: string; email: string }[];
}

export async function testDataSources(): Promise<TestDataSources> {
  const rows = await runQuery(
    `select 'u' as t, id,
            lower(coalesce(data->>'email', '')) as a,
            coalesce(data->>'role', '') as b,
            coalesce((select string_agg(upper(m->>'referralCode'), ',')
                        from jsonb_array_elements(
                               case when jsonb_typeof(data->'partnerRoles') = 'array'
                                    then data->'partnerRoles' else '[]'::jsonb end) m), '') as c
       from users
     union all
     select 'p', upper(id), lower(coalesce(data->>'email', '')), '', '' from partners
     union all
     select 'v', id, coalesce(data->>'ownerUserId', ''), lower(coalesce(data->>'ownerEmail', '')), ''
       from vendors
     union all
     select 'n', id, upper(coalesce(data->>'ownerCode', '')), '', '' from venues
     union all
     select 'b', id, coalesce(data->>'userId', ''), lower(coalesce(data->>'email', '')), ''
       from bookings`,
  );
  const out: TestDataSources = { users: [], partners: [], vendors: [], venues: [], bookings: [] };
  for (const r of rows) {
    const id = String(r.id);
    const a = String(r.a ?? "");
    const b = String(r.b ?? "");
    const c = String(r.c ?? "");
    if (r.t === "u") out.users.push({ id, email: a, role: b, codes: c ? c.split(",") : [] });
    else if (r.t === "p") out.partners.push({ code: id, email: a });
    else if (r.t === "v") out.vendors.push({ id, ownerUserId: a, ownerEmail: b });
    else if (r.t === "n") out.venues.push({ id, ownerCode: a });
    else if (r.t === "b") out.bookings.push({ id, userId: a, email: b });
  }
  return out;
}
