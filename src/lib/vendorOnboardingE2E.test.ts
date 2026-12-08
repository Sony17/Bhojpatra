/**
 * End-to-end onboarding rules added on the vendor-onboarding branch (pure, no
 * database): stand-alone Live Counters / Event Essentials, cleared fields and
 * deselected services on save, base Baina box sizes, the vendor's own crew
 * package, Google Maps links and the storefront's booking links.
 *
 * Run with `npx tsx --test src/lib/vendorOnboardingE2E.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanBainaBoxes,
  cleanEssentialService,
  reconcileSavedFields,
  validateVendorMenuInput,
  type LiveVendorRecord,
} from "@/lib/vendorMenus";
import { validateSubmission } from "@/lib/vendorOnboarding";
import {
  cleanGooglePlaceUrl,
  impliedServiceCategories,
  VENDOR_ESSENTIAL_SERVICE_ID,
  vendorEssentialPackage,
} from "@/lib/vendorListingRules";
import { bainaProductsFromVendorBoxes } from "@/lib/bainaBoxData";
import { serviceTotal } from "@/lib/servicePricing";
import { catererFeastHref, profileBookOptions, profileCta } from "@/lib/vendorStorefront";

const NOW = "2026-12-03T10:00:00.000Z";

function vendor(patch: Partial<LiveVendorRecord> = {}): LiveVendorRecord {
  return {
    id: "VEN-1",
    ownerUserId: "usr-1",
    business: "Awadh Kitchen",
    city: "Lucknow",
    state: "Uttar Pradesh",
    cuisines: ["Awadhi"],
    priceFrom: 0,
    image: "/img.jpg",
    rating: 0,
    reviews: 0,
    verified: false,
    menu: [],
    serviceCategories: ["single-stall"],
    dietaryOffering: "veg",
    createdAt: NOW,
    updatedAt: NOW,
    ...patch,
  };
}

/* ── Essentials ─────────────────────────────────────────────────────────── */

test("essentials: 'rate on request' is kept only with a ₹0 rate", () => {
  assert.deepEqual(cleanEssentialService({ perGuest: 0, includes: [], onRequest: true }), {
    perGuest: 0,
    includes: [],
    onRequest: true,
  });
  assert.deepEqual(cleanEssentialService({ perGuest: 60, includes: ["Stewards"], onRequest: true }), {
    perGuest: 60,
    includes: ["Stewards"],
  });
  assert.equal(cleanEssentialService({ perGuest: 0, includes: [] }), undefined);
});

test("vendor crew package: bookable only at a fixed per-guest rate", () => {
  const pkg = vendorEssentialPackage("Awadh Kitchen", { perGuest: 60, includes: ["Stewards"] });
  assert.ok(pkg);
  assert.equal(pkg.id, VENDOR_ESSENTIAL_SERVICE_ID);
  // Priced exactly like an admin package: rate × guests, no guest bands.
  assert.equal(serviceTotal(pkg, 120), 60 * 120);
  assert.equal(vendorEssentialPackage("X", { perGuest: 0, includes: ["Stewards"], onRequest: true }), null);
  assert.equal(vendorEssentialPackage("X", { perGuest: 0, includes: ["Stewards"] }), null);
  assert.equal(vendorEssentialPackage("X", { perGuest: 60, includes: [] }), null);
  assert.equal(vendorEssentialPackage("X", null), null);
});

/* ── Submission rules for the new services ──────────────────────────────── */

const stall = { categories: ["chaat"], categoryPricing: {}, equipment: [] };

test("submit: Live Counters needs at least one counter", () => {
  const v = vendor({ serviceCategories: ["single-stall", "live-stall"], stallConfig: stall });
  assert.equal(validateSubmission(v).ok, false);
  assert.equal(validateSubmission({ ...v, counters: [{ id: "pan" }] }).ok, true);
});

test("submit: stand-alone Essentials needs inclusions and a price choice", () => {
  const base = vendor({ serviceCategories: ["single-stall", "essential"], stallConfig: stall });
  assert.equal(validateSubmission(base).ok, false);
  assert.equal(
    validateSubmission({ ...base, essentialService: { perGuest: 0, includes: ["Stewards"] } }).ok,
    false,
  );
  assert.equal(
    validateSubmission({ ...base, essentialService: { perGuest: 0, includes: ["Stewards"], onRequest: true } }).ok,
    true,
  );
  assert.equal(
    validateSubmission({ ...base, essentialService: { perGuest: 75, includes: ["Stewards"] } }).ok,
    true,
  );
});

/* ── Save reconciliation ───────────────────────────────────────────────── */

test("save: a field sent empty is cleared (deleting the last box sticks)", () => {
  const stored = vendor({
    serviceCategories: ["baina-box"],
    bainaBoxes: [{ name: "Classic", contents: "Ladoo", price: 400 }],
  });
  const body = { bainaBoxes: [], serviceCategories: ["baina-box"] };
  const check = validateVendorMenuInput({ business: "Awadh Kitchen", city: "Lucknow", priceFrom: 0, menu: [], ...body });
  assert.ok(check.ok);
  const merged = { ...stored, ...check.value };
  assert.ok(merged.bainaBoxes?.length, "the plain merge keeps the old box — the bug");
  const next = reconcileSavedFields(merged, body, check.value);
  assert.equal(next.bainaBoxes, undefined);
});

test("save: a field NOT sent is kept (dashboard saves stay unchanged)", () => {
  const stored = vendor({ logo: "/api/vendor/photo/abc", goldRate: 1299 });
  const next = reconcileSavedFields(stored, { menu: [] }, {});
  assert.equal(next.logo, "/api/vendor/photo/abc");
  assert.equal(next.goldRate, 1299);
});

test("save: an onboarding save drops a deselected service's data", () => {
  const stored = vendor({
    serviceCategories: ["single-stall"],
    stallConfig: stall,
    bainaBoxes: [{ name: "Classic", contents: "Ladoo", price: 400 }],
    bainaDetails: { studioName: "Awadh" },
    counters: [{ id: "pan" }],
    essentialService: { perGuest: 60, includes: ["Stewards"] },
  });
  const value = { serviceCategories: ["single-stall"] };
  const next = reconcileSavedFields(stored, { onboarding: {}, ...value }, value);
  assert.equal(next.bainaBoxes, undefined);
  assert.equal(next.bainaDetails, undefined);
  assert.equal(next.counters, undefined);
  assert.equal(next.essentialService, undefined);
  assert.ok(next.stallConfig);
});

test("save: a dashboard save (no onboarding block) never drops service data", () => {
  const stored = vendor({ counters: [{ id: "pan" }] });
  const value = { serviceCategories: ["single-stall"] };
  const next = reconcileSavedFields(stored, value, value);
  assert.deepEqual(next.counters, [{ id: "pan" }]);
});

test("load: undeclared counters / crew show up as their own service", () => {
  assert.deepEqual(
    impliedServiceCategories({ serviceCategories: ["single-stall"], counters: [{}], essentialService: {} }),
    ["single-stall", "live-stall", "essential"],
  );
  // Under Feast they're Feast components — nothing implied.
  assert.deepEqual(
    impliedServiceCategories({ serviceCategories: ["full-catering"], counters: [{}] }),
    ["full-catering"],
  );
  assert.deepEqual(impliedServiceCategories({ serviceCategories: [] }), []);
});

/* ── Baina base size ───────────────────────────────────────────────────── */

test("baina: the base size label travels and names the product line", () => {
  const check = cleanBainaBoxes([{ name: "Classic", contents: "Ladoo", price: 400, sizeLabel: "¼ kg", price1kg: 750 }]);
  assert.ok(check.ok);
  assert.equal(check.value[0].sizeLabel, "¼ kg");
  const lines = bainaProductsFromVendorBoxes(check.value);
  assert.equal(lines[0].unit, "¼ kg box");
  assert.equal(lines[0].id, "b0-half", "line ids stay stable for order hashing");
  assert.equal(lines[1].unit, "1 kg box");
  // ½ kg is the default and isn't stored.
  const half = cleanBainaBoxes([{ name: "A", contents: "B", price: 1, sizeLabel: "½ kg" }]);
  assert.ok(half.ok);
  assert.equal(half.value[0].sizeLabel, undefined);
  assert.equal(bainaProductsFromVendorBoxes(half.value)[0].unit, "½ kg box");
});

/* ── Google Maps link ───────────────────────────────────────────────────── */

test("google link: only https Google Maps / Business links", () => {
  assert.ok(cleanGooglePlaceUrl("https://maps.app.goo.gl/abc123"));
  assert.ok(cleanGooglePlaceUrl("https://www.google.com/maps/place/Awadh"));
  assert.ok(cleanGooglePlaceUrl("https://g.page/awadh"));
  assert.equal(cleanGooglePlaceUrl("http://maps.app.goo.gl/abc"), undefined);
  assert.equal(cleanGooglePlaceUrl("https://evil.example/google.com"), undefined);
  assert.equal(cleanGooglePlaceUrl("https://google.com.evil.io/maps"), undefined);
  assert.equal(cleanGooglePlaceUrl(""), undefined);
});

test("menu input: logo, Gold rate and Maps link are validated", () => {
  const check = validateVendorMenuInput({
    business: "Awadh Kitchen",
    city: "Lucknow",
    priceFrom: 899,
    goldRate: 1299,
    logo: "/api/vendor/photo/abc-1",
    googlePlaceUrl: "https://maps.app.goo.gl/x",
    menu: [],
  });
  assert.ok(check.ok);
  assert.equal(check.value.goldRate, 1299);
  assert.equal(check.value.logo, "/api/vendor/photo/abc-1");
  assert.equal(check.value.googlePlaceUrl, "https://maps.app.goo.gl/x");
  const bad = validateVendorMenuInput({
    business: "Awadh Kitchen",
    city: "Lucknow",
    priceFrom: 0,
    logo: "javascript:alert(1)",
    googlePlaceUrl: "https://example.com",
    menu: [],
  });
  assert.ok(bad.ok);
  assert.equal(bad.value.logo, undefined);
  assert.equal(bad.value.googlePlaceUrl, undefined);
});

/* ── Storefront booking links ──────────────────────────────────────────── */

const profile = (patch: Record<string, unknown> = {}) => ({
  id: "VEN-1",
  city: "Lucknow",
  business: "Awadh Kitchen",
  serviceCategories: [] as { id: string }[],
  bainaBoxes: [] as unknown[],
  essentialService: null as unknown,
  counters: [] as unknown[],
  ...patch,
});

test("storefront: Book Feast pre-picks this caterer", () => {
  const p = profile({ serviceCategories: [{ id: "full-catering" }] });
  const cta = profileCta(p, null);
  assert.equal(cta.kind, "feast");
  assert.equal(cta.href, catererFeastHref(p));
  assert.match(cta.href, /^\/book\?caterer=VEN-1&/);
});

test("storefront: Book Essentials books THIS vendor's crew on its own, or asks them for a quote", () => {
  const priced = profile({
    serviceCategories: [{ id: "single-stall" }, { id: "essential" }],
    essentialService: { perGuest: 60, includes: ["Stewards"] },
  });
  // Priced per guest → the standalone service booking, stall or no stall.
  const withStall = profileBookOptions(priced, { fromPerPlate: 170 });
  const svc = withStall.find((o) => o.kind === "service");
  assert.ok(svc);
  assert.match(svc.href, /^\/book\/service\?vendor=VEN-1/);
  const pricedCrewOnly = profile({
    serviceCategories: [{ id: "essential" }],
    essentialService: { perGuest: 60, includes: ["Stewards"] },
  });
  const booked = profileCta(pricedCrewOnly, null);
  assert.equal(booked.kind, "service");
  assert.match(booked.href, /^\/book\/service\?vendor=VEN-1/);

  // On request → a quote request naming the vendor, never the generic
  // platform packages.
  const crewOnly = profile({
    serviceCategories: [{ id: "essential" }],
    essentialService: { perGuest: 0, includes: ["Stewards"], onRequest: true },
  });
  const cta = profileCta(crewOnly, null);
  assert.equal(cta.kind, "enquire");
  assert.match(cta.href, /^\/contact\?topic=essentials&item=Awadh%20Kitchen/);
});
