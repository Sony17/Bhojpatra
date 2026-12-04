/**
 * Share previews — tester additions (complements siteMetadata.test.ts).
 *
 * Source-level checks for things a unit test can't import directly (the root
 * layout pulls in CSS/fonts, the proxy pulls in next/server): single domain
 * constant (AC1), root metadata shape (AC2/AC4/AC5), no page wiping the root
 * openGraph (AC6), committed card files are real 1200×630 JPEGs ≤ 300 KB (AC8),
 * brand-only colours/fonts in the card layout (AC9), and the proxy/DB edge
 * cases from the spec.
 *
 * Run with `npx tsx --test src/lib/sharePreviews.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { brand } from "./design-tokens";
import { DEFAULT_TITLE, OG_PAGES, SITE_URL } from "./siteMetadata";

const ROOT = process.cwd();
const APP_DIR = join(ROOT, "src", "app");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const rel = (f: string) => relative(ROOT, f).split(sep).join("/");

function walk(dir: string, keep: (name: string) => boolean): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full, keep));
    else if (keep(name)) out.push(full);
  }
  return out;
}

/** Width/height from a JPEG SOFn marker (null if not a baseline/progressive JPEG). */
function jpegSize(buf: Buffer): { width: number; height: number } | null {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

/* ── AC1: one domain constant ─────────────────────────────────────────────── */

test("AC1: WhatsAppShareButton's SITE_ORIGIN reuses SITE_URL (domain not written twice)", () => {
  const src = read("src/components/WhatsAppShareButton.tsx");
  assert.match(src, /import\s*\{[^}]*\bSITE_URL\b[^}]*\}\s*from\s*["']@\/lib\/siteMetadata["']/);
  assert.match(src, /export const SITE_ORIGIN\s*=\s*SITE_URL\s*;/);
  assert.doesNotMatch(src, /["'`]https?:\/\/(www\.)?bhojpatra\.co\.in/, "domain hard-coded again");
});

/* ── AC1/AC2/AC4/AC5: root layout metadata ─────────────────────────────────── */

test("AC1/2/4/5: root layout sets metadataBase, title template, base openGraph, large twitter card", () => {
  const src = read("src/app/layout.tsx");
  assert.match(src, /metadataBase:\s*new URL\(SITE_URL\)/);
  assert.match(src, /title:\s*\{\s*default:\s*DEFAULT_TITLE,\s*template:\s*TITLE_TEMPLATE\s*\}/);
  assert.match(src, /openGraph:\s*\{\s*\.\.\.baseOpenGraph/);
  const tw = src.match(/twitter:\s*\{([^}]*)\}/);
  assert.ok(tw, "twitter block missing");
  assert.match(tw[1], /card:\s*["']summary_large_image["']/);
  assert.doesNotMatch(tw[1], /images/, "twitter.images would stop inheriting the OG image");
  // Kept as before.
  assert.match(src, /applicationName:\s*["']Bhojpatra["']/);
});

/* ── AC3: stricter guard (multi-line literals) ────────────────────────────── */

test("AC3: no non-admin page/layout title literal ends in Bhojpatra, even across a line break", () => {
  const files = walk(APP_DIR, (n) => /^(page|layout|not-found)\.tsx$/.test(n)).filter(
    (f) => !rel(f).startsWith("src/app/admin/") && rel(f) !== "src/app/layout.tsx",
  );
  const offenders: string[] = [];
  const pattern = /\btitle:\s*["'`][^"'`]*Bhojpatra(?: Admin)?["'`]/g;
  for (const f of files) {
    for (const m of read(rel(f)).matchAll(pattern)) offenders.push(`${rel(f)}: ${m[0].replace(/\s+/g, " ")}`);
  }
  assert.deepEqual(offenders, []);
});

test("AC3: /ui-backup opts out of the template with an absolute title", () => {
  assert.match(read("src/app/ui-backup/page.tsx"), /title:\s*\{\s*absolute:/);
});

test("AC3: admin keeps its own '— Bhojpatra Admin' template", () => {
  assert.match(read("src/app/admin/layout.tsx"), /template:\s*["']%s — Bhojpatra Admin["']/);
});

test("AC3: spec example titles are what the pages declare", () => {
  const expect: Record<string, string> = {
    "src/app/catering/page.tsx": "Catering for Every Celebration",
    "src/app/baina-gifts/page.tsx": "Baina & Gift Boxes for Every Occasion",
    "src/app/event-venues/page.tsx": "Find the Perfect Venue",
    "src/app/partners/page.tsx": "Partner Programs — Grow Your Business",
    "src/app/not-found.tsx": "Page not found",
  };
  for (const [file, title] of Object.entries(expect)) {
    const src = read(file);
    assert.ok(
      src.includes(`title: "${title}"`) || src.includes(`title: '${title}'`),
      `${file} should declare title "${title}"`,
    );
  }
});

/* ── AC6: pages must not wipe the root openGraph (shallow merge) ──────────── */

test("AC6: no page/layout sets its own openGraph without spreading baseOpenGraph", () => {
  const files = walk(APP_DIR, (n) => /\.(tsx|ts)$/.test(n) && !n.includes(".test."));
  const offenders: string[] = [];
  for (const f of files) {
    if (rel(f) === "src/app/layout.tsx") continue;
    const src = read(rel(f));
    for (const m of src.matchAll(/\bopenGraph:\s*\{([^}]*)/g)) {
      if (!/\.\.\.baseOpenGraph/.test(m[1])) offenders.push(rel(f));
    }
  }
  assert.deepEqual(offenders, []);
});

/* ── AC4/AC6/AC8: the image files themselves ──────────────────────────────── */

test("AC4: root opengraph-image exports 1200×630 PNG with the brand alt", () => {
  const src = read("src/app/opengraph-image.tsx");
  assert.match(src, /export const size = OG_IMAGE_SIZE/);
  assert.match(src, /export const contentType = "image\/png"/);
  assert.match(src, /export const alt = DEFAULT_TITLE/);
  assert.equal(DEFAULT_TITLE, "Bhojpatra — India's Feast Booking Platform");
});

test("AC6/AC8: each landing card is a real 1200×630 JPEG ≤ 300 KB with the spec alt", () => {
  const alts: Record<string, string> = {
    catering: "Catering for every celebration — Bhojpatra",
    "baina-gifts": "Baina and gift boxes — Bhojpatra",
    "event-venues": "Find the perfect venue — Bhojpatra",
    partners: "Grow your business with us — Bhojpatra",
  };
  for (const p of OG_PAGES) {
    const buf = readFileSync(join(APP_DIR, p.route, "opengraph-image.jpg"));
    assert.deepEqual(jpegSize(buf), { width: 1200, height: 630 }, `${p.route} decoded size`);
    assert.ok(buf.length <= 300 * 1024, `${p.route}: ${buf.length} bytes`);
    assert.equal(readFileSync(join(APP_DIR, p.route, "opengraph-image.alt.txt"), "utf8"), alts[p.route]);
  }
});

test("AC6: landing cards use the spec's hero photos", () => {
  assert.deepEqual(
    Object.fromEntries(OG_PAGES.map((p) => [p.route, p.photo])),
    {
      catering: "landing/catering/hero_hd.jpg",
      "baina-gifts": "landing/baina/hero.jpg",
      "event-venues": "landing/venue/hero.jpg",
      partners: "landing/partners/hero.jpg",
    },
  );
});

test("AC6: a route never has both a static card and a generated one (Next would conflict)", () => {
  for (const p of OG_PAGES) {
    const names = readdirSync(join(APP_DIR, p.route)).filter((n) => n.startsWith("opengraph-image"));
    assert.deepEqual(names.sort(), ["opengraph-image.alt.txt", "opengraph-image.jpg"], p.route);
  }
});

/* ── AC9: brand colours + fonts in the card layout ────────────────────────── */

test("AC9: card layout uses only brand tokens and sets Ananda on every text node", () => {
  assert.equal(brand.red, "#B92025");
  assert.equal(brand.cream, "#F0D09E");
  const src = read("src/lib/ogCard.tsx");
  const hexes = src.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
  assert.deepEqual(hexes, [], "hard-coded hex in ogCard.tsx");
  assert.doesNotMatch(src, /rgba?\(|hsla?\(/, "hard-coded rgb/hsl colour in ogCard.tsx");
  for (const m of src.matchAll(/\b(color|background|borderTop):\s*([^,\n]+)/g)) {
    assert.match(m[2], /brand\.(red|cream|black|white)/, `off-token ${m[1]}: ${m[2]}`);
  }
  // Every style block that sets a text colour also sets the loaded font.
  for (const block of src.matchAll(/style=\{\{([^}]*)\}\}/g)) {
    if (/\bcolor:/.test(block[1])) assert.match(block[1], /fontFamily:\s*FONT_NAME/, block[1]);
  }
  assert.match(src, /const FONT_NAME = "Ananda Neptouch 2"/);
  assert.match(src, /fonts:\s*\[\{\s*name:\s*FONT_NAME/);
  assert.match(src, /ananda-neptouch-2\.regular\.ttf/);
});

/* ── Square-thumbnail crop: headings wrap to ≤ 2 balanced lines ───────────── */

test("square crop: every card heading splits into at most 2 balanced lines, words intact", async () => {
  const { balancedLines } = await import("./ogCard");
  const { DEFAULT_OG_HEADING } = await import("./siteMetadata");
  assert.deepEqual(balancedLines(DEFAULT_OG_HEADING), ["Feast booking for", "every celebration"]);
  for (const h of [DEFAULT_OG_HEADING, ...OG_PAGES.map((p) => p.heading)]) {
    const lines = balancedLines(h);
    assert.ok(lines.length <= 2, h);
    assert.equal(lines.join(" "), h, "no word lost or cut");
    // Longest line ≤ 20 chars keeps it within ~520–560 px at the card font sizes.
    assert.ok(Math.max(...lines.map((l) => l.length)) <= 20, `${h}: ${lines.join(" / ")}`);
  }
  assert.deepEqual(balancedLines("Venues"), ["Venues"]);
});

/* ── Edge cases: no DB, proxy, single origin ─────────────────────────────── */

test("edge: share-card code never touches the DB (survives a Neon outage)", () => {
  for (const f of ["src/lib/ogCard.tsx", "src/app/opengraph-image.tsx", "src/lib/siteMetadata.ts"]) {
    assert.doesNotMatch(read(f), /from\s+["'](@\/lib\/(db|store|neon)[^"']*|@neondatabase[^"']*)["']/, f);
  }
});

test("edge: proxy matcher does not cover any share-image path (200 when logged out)", () => {
  const src = read("src/proxy.ts");
  const block = src.match(/matcher:\s*\[([\s\S]*?)\]/);
  assert.ok(block, "matcher not found");
  const entries = [...block[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
  assert.ok(entries.length > 0);
  const toRe = (e: string) =>
    new RegExp(`^${e.replace(/\/:path\*$/, "(?:/.*)?").replace(/:[a-z]+\*?/gi, "[^/]+")}$`);
  const paths = ["/opengraph-image", ...OG_PAGES.map((p) => `/${p.route}/opengraph-image.jpg`)];
  for (const path of paths) {
    for (const e of entries) assert.ok(!toRe(e).test(path), `${e} matches ${path}`);
  }
});

test("edge: SITE_URL equals the contact website used elsewhere", () => {
  assert.equal(new URL(SITE_URL).hostname, "www.bhojpatra.co.in");
  assert.equal(new URL(SITE_URL).protocol, "https:");
});
