/**
 * robots.txt / sitemap.xml rules — what crawlers may visit and which pages
 * (and approved venues) we list.
 *
 * Run with `npx tsx --test src/lib/seo.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SITE_ORIGIN,
  DISALLOWED_PATHS,
  SITEMAP_STATIC_PATHS,
  buildRobots,
  buildSitemap,
  publicVenueSitemapEntries,
  sitemapWithFallback,
  type VenueSitemapRow,
} from "@/lib/seo";

const REQUESTED_DISALLOWS = [
  "/admin",
  "/api",
  "/account",
  "/partner/dashboard",
  "/vendor/dashboard",
  "/cart",
  "/wishlist",
  "/bookings",
  "/ui-backup",
  "/home-recreate",
];

const STATIC_URLS = [
  "https://www.bhojpatra.co.in",
  "https://www.bhojpatra.co.in/catering",
  "https://www.bhojpatra.co.in/baina-gifts",
  "https://www.bhojpatra.co.in/event-venues",
  "https://www.bhojpatra.co.in/partners",
  "https://www.bhojpatra.co.in/venues",
  "https://www.bhojpatra.co.in/baina-box",
  "https://www.bhojpatra.co.in/about",
  "https://www.bhojpatra.co.in/contact",
  "https://www.bhojpatra.co.in/careers",
  "https://www.bhojpatra.co.in/terms",
  "https://www.bhojpatra.co.in/privacy",
  "https://www.bhojpatra.co.in/refund",
  "https://www.bhojpatra.co.in/delete-account",
];

/** Paths that must never appear in the sitemap. */
const NEVER_LISTED = [
  ...DISALLOWED_PATHS,
  "/vendors",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/dashboard",
  "/compare",
  "/book",
];

function pathOf(url: string): string {
  return new URL(url).pathname;
}

function isBlocked(path: string): boolean {
  return NEVER_LISTED.some((p) => path.startsWith(p));
}

test("robots: allows / and disallows exactly the requested areas (+ /dashboard), in order", () => {
  const r = buildRobots();
  assert.ok(!Array.isArray(r.rules));
  const rules = r.rules as { userAgent: string; allow: string; disallow: string[] };
  assert.equal(rules.userAgent, "*");
  assert.equal(rules.allow, "/");
  assert.deepEqual(rules.disallow.slice(0, 10), REQUESTED_DISALLOWS);
  assert.deepEqual(rules.disallow, [...REQUESTED_DISALLOWS, "/dashboard"]);
  for (const d of rules.disallow) assert.ok(!d.endsWith("/"), `${d} has no trailing slash`);
  assert.equal(r.sitemap, "https://www.bhojpatra.co.in/sitemap.xml");
});

test("robots: public pages and noindex pages stay crawlable", () => {
  const disallow = (buildRobots().rules as { disallow: string[] }).disallow;
  const publicPaths = [
    "/",
    "/partner",
    "/partners",
    "/vendor/register",
    "/venues",
    "/login",
    "/signup",
    "/forgot-password",
    "/catering",
  ];
  for (const p of publicPaths) {
    // robots.txt Disallow is a plain prefix match.
    const blocked = disallow.some((d) => p.startsWith(d));
    assert.equal(blocked, false, `${p} must not be disallowed`);
  }
  // `/partner/dashboard` must not swallow the `/partner` landing page.
  assert.ok(!disallow.includes("/partner"));
});

test("sitemap: 12 static pages on the canonical origin", () => {
  assert.equal(SITE_ORIGIN, "https://www.bhojpatra.co.in");
  assert.equal(SITEMAP_STATIC_PATHS.length, 14);
  const urls = buildSitemap(SITE_ORIGIN, []).map((e) => e.url);
  assert.deepEqual(urls, STATIC_URLS);
});

test("sitemap: only public venues — Pending, Hidden and deleted are left out; legacy kept", () => {
  const rows: VenueSitemapRow[] = [
    { id: "v-approved", status: "Approved", updatedAt: "2026-11-01T10:00:00.000Z" },
    { id: "v-pending", status: "Pending", updatedAt: "2026-11-02T10:00:00.000Z" },
    { id: "v-hidden", status: "Hidden" },
    { id: "v-deleted", status: "Approved", deleted: true },
    { id: "v-legacy", status: null, deleted: null, createdAt: "2025-05-05T00:00:00.000Z" },
    { id: "v-date", status: "Approved", updatedAt: new Date("2026-10-10T00:00:00.000Z") },
  ];
  const entries = publicVenueSitemapEntries(rows);
  assert.deepEqual(entries, [
    { id: "v-approved", updatedAt: "2026-11-01T10:00:00.000Z" },
    { id: "v-legacy", updatedAt: "2025-05-05T00:00:00.000Z" },
    { id: "v-date", updatedAt: "2026-10-10T00:00:00.000Z" },
  ]);
  const sitemap = buildSitemap(SITE_ORIGIN, entries);
  assert.equal(sitemap.length, 17);
  const venueUrls = sitemap.slice(SITEMAP_STATIC_PATHS.length);
  assert.equal(venueUrls[0].url, "https://www.bhojpatra.co.in/venues/v-approved");
  assert.equal(venueUrls[0].lastModified, "2026-11-01T10:00:00.000Z");
  const all = sitemap.map((e) => e.url).join("\n");
  for (const bad of ["v-pending", "v-hidden", "v-deleted"]) assert.ok(!all.includes(bad));
});

test("sitemap: venue ids with special characters are URL-encoded", () => {
  const sitemap = buildSitemap(SITE_ORIGIN, [{ id: "shiv vatika/हॉल?x=1", updatedAt: null }]);
  const last = sitemap[sitemap.length - 1];
  assert.equal(
    last.url,
    `https://www.bhojpatra.co.in/venues/${encodeURIComponent("shiv vatika/हॉल?x=1")}`,
  );
  assert.ok(!last.url.includes(" "));
  assert.equal(last.lastModified, undefined);
});

test("sitemap: DB failure falls back to the 12 static pages, logging once", async () => {
  const original = console.error;
  let calls = 0;
  console.error = () => {
    calls++;
  };
  try {
    const sitemap = await sitemapWithFallback(SITE_ORIGIN, async () => {
      throw new Error("Your project has exceeded the data transfer quota (402)");
    });
    assert.deepEqual(
      sitemap.map((e) => e.url),
      STATIC_URLS,
    );
  } finally {
    console.error = original;
  }
  assert.equal(calls, 1);
});

test("sitemap: success path includes loaded venues", async () => {
  const sitemap = await sitemapWithFallback(SITE_ORIGIN, async () => [
    { id: "abc", updatedAt: null },
  ]);
  assert.equal(sitemap.length, 15);
  assert.equal(sitemap[SITEMAP_STATIC_PATHS.length].url, "https://www.bhojpatra.co.in/venues/abc");
});

test("sitemap: no URL falls under a disallowed or private prefix", () => {
  const sitemap = buildSitemap(SITE_ORIGIN, [
    { id: "v1", updatedAt: null },
    { id: "admin", updatedAt: null },
  ]);
  for (const { url } of sitemap) {
    assert.ok(url.startsWith(SITE_ORIGIN), url);
    const path = pathOf(url);
    if (path === "/") continue;
    assert.equal(isBlocked(path), false, `${url} is private`);
  }
});

/* ── Tester additions (iter 1) ─────────────────────────────────────────── */

/** Remove every Postgres connection string from this test process. */
function dropDbEnv(): void {
  for (const [k, v] of Object.entries(process.env)) {
    if (v && /postgres(?:ql)?:\/\//i.test(v)) delete process.env[k];
  }
}

test("sitemap: deleted flag as JSON string 'true' is excluded; false/'false' kept; empty id dropped", () => {
  const entries = publicVenueSitemapEntries([
    { id: "str-deleted", status: "Approved", deleted: "true" },
    { id: "not-deleted", status: "Approved", deleted: false },
    { id: "not-deleted-str", status: "Approved", deleted: "false" },
    { id: "", status: "Approved" },
  ]);
  assert.deepEqual(
    entries.map((e) => e.id),
    ["not-deleted", "not-deleted-str"],
  );
});

test("sitemap: invalid updated_at falls back to createdAt; both missing gives no lastModified", () => {
  const entries = publicVenueSitemapEntries([
    { id: "a", status: "Approved", updatedAt: "not-a-date", createdAt: "2025-01-02T00:00:00.000Z" },
    { id: "b", status: "Approved", updatedAt: null, createdAt: null },
  ]);
  assert.deepEqual(entries, [
    { id: "a", updatedAt: "2025-01-02T00:00:00.000Z" },
    { id: "b", updatedAt: null },
  ]);
  const sm = buildSitemap(SITE_ORIGIN, entries);
  assert.equal(sm[13].lastModified, undefined);
});

test("sitemap: zero approved venues gives exactly the 12 static URLs", async () => {
  const sm = await sitemapWithFallback(SITE_ORIGIN, async () =>
    publicVenueSitemapEntries([
      { id: "p", status: "Pending" },
      { id: "h", status: "Hidden" },
    ]),
  );
  assert.deepEqual(
    sm.map((e) => e.url),
    STATIC_URLS,
  );
});

test("sitemap: missing DATABASE_URL makes the real loader throw; fallback serves the 12 static URLs", async () => {
  dropDbEnv();
  const { listPublicVenueSitemapEntries } = await import("@/lib/venuesServer");
  await assert.rejects(listPublicVenueSitemapEntries(), /DATABASE_URL/);

  const original = console.error;
  let calls = 0;
  console.error = () => {
    calls++;
  };
  try {
    const sm = await sitemapWithFallback(SITE_ORIGIN, listPublicVenueSitemapEntries);
    assert.deepEqual(
      sm.map((e) => e.url),
      STATIC_URLS,
    );
  } finally {
    console.error = original;
  }
  assert.equal(calls, 1);
});

test("sitemap route: revalidates hourly; default export falls back without a DB", async () => {
  dropDbEnv();
  const mod = await import("@/app/sitemap");
  assert.equal(mod.revalidate, 3600);
  const original = console.error;
  console.error = () => {};
  try {
    const sm = await mod.default();
    assert.deepEqual(
      sm.map((e) => e.url),
      STATIC_URLS,
    );
  } finally {
    console.error = original;
  }
});

test("robots route: default export serves buildRobots()", async () => {
  const mod = await import("@/app/robots");
  assert.deepEqual(mod.default(), buildRobots());
});

test("sitemap query: reads only narrow columns, never the full data blob (AC7)", async () => {
  const { readFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const src = readFileSync(join(process.cwd(), "src/lib/store.ts"), "utf8");
  const start = src.indexOf("export async function venueSitemapRows");
  assert.ok(start >= 0, "venueSitemapRows exists");
  const body = src.slice(start, src.indexOf("\n}", start));
  const qStart = body.indexOf("`select");
  const sql = body.slice(qStart + 1, body.indexOf("`", qStart + 1));
  assert.match(sql, /from venues/);
  // `data` may only appear as `data->…` (a single field), never selected whole.
  assert.equal(/\bdata\b(?!\s*->)/.test(sql), false, sql);
  assert.equal((body.match(/runQuery\(/g) ?? []).length, 1, "one query per regeneration");
});
