/**
 * Share-preview settings and the "no double brand in tab titles" guard.
 *
 * Run with `npx tsx --test src/lib/siteMetadata.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import {
  DEFAULT_OG_HEADING,
  DEFAULT_TITLE,
  OG_IMAGE_SIZE,
  OG_PAGES,
  ogAlt,
  SITE_NAME,
  SITE_URL,
  TITLE_TEMPLATE,
  baseOpenGraph,
} from "./siteMetadata";

test("SITE_URL is the live https www origin with no trailing slash", () => {
  assert.equal(SITE_URL, "https://www.bhojpatra.co.in");
  assert.equal(new URL(SITE_URL).origin, SITE_URL);
});

test("title template appends the brand once; home title is unchanged", () => {
  assert.equal(TITLE_TEMPLATE, "%s | Bhojpatra");
  assert.equal(TITLE_TEMPLATE.replace("%s", "Caterers"), "Caterers | Bhojpatra");
  assert.equal(DEFAULT_TITLE, "Bhojpatra — India's Feast Booking Platform");
});

test("base Open Graph: site name, English (India) locale, website type", () => {
  assert.deepEqual(baseOpenGraph, { siteName: SITE_NAME, locale: "en_IN", type: "website" });
  assert.equal(SITE_NAME, "Bhojpatra");
});

test("share image is the standard 1200×630", () => {
  assert.deepEqual(OG_IMAGE_SIZE, { width: 1200, height: 630 });
});

test("landing share cards: Ananda-safe headings, committed JPEG ≤ 300 KB, alt text", () => {
  assert.deepEqual(
    OG_PAGES.map((p) => p.route),
    ["catering", "baina-gifts", "event-venues", "partners"],
  );
  for (const p of [...OG_PAGES, { route: "", heading: DEFAULT_OG_HEADING }]) {
    assert.match(p.heading, /^[A-Za-z0-9!?(),. ]+$/, `"${p.heading}" has a glyph Ananda may lack`);
  }
  for (const p of OG_PAGES) {
    const dir = join(process.cwd(), "src", "app", p.route);
    const jpg = readFileSync(join(dir, "opengraph-image.jpg"));
    assert.ok(jpg.length <= 300 * 1024, `${p.route} card is ${jpg.length} bytes`);
    assert.equal(readFileSync(join(dir, "opengraph-image.alt.txt"), "utf8"), ogAlt(p.heading));
    assert.ok(existsSync(join(process.cwd(), "public", p.photo)), `${p.photo} missing`);
  }
});

/* ── Guard: page titles must not repeat the brand the template already adds ── */

const APP_DIR = join(process.cwd(), "src", "app");

function pageFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (relative(APP_DIR, full) === "admin") continue; // admin has its own template
      out.push(...pageFiles(full));
    } else if (name === "page.tsx" || name === "not-found.tsx") {
      out.push(full);
    }
  }
  return out;
}

test("no non-admin page title literal ends in Bhojpatra (template adds it)", () => {
  const files = pageFiles(APP_DIR);
  assert.ok(files.length > 20, `expected many pages, found ${files.length}`);
  const offenders: string[] = [];
  // A `title:` whose string/template literal ends with "Bhojpatra" — unless it
  // opts out of the template with `absolute`.
  const pattern = /title:\s*[^\n]*?["'`][^"'`\n]*Bhojpatra["'`]/g;
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(pattern)) {
      if (/absolute\s*:/.test(m[0])) continue;
      offenders.push(`${relative(process.cwd(), file).split(sep).join("/")}: ${m[0].trim()}`);
    }
  }
  assert.deepEqual(offenders, [], "titles that would render 'Bhojpatra' twice");
});
