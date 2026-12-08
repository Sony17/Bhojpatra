/**
 * Admin / catalog display helpers from the 4 Dec 2026 QA audit (vendor
 * "QA Flow Caterers 0412", booking BHJ-QJG2LH3973):
 *   • one canonical vendor display id (B9)
 *   • admin bookings: vendor acceptance chip + KPIs that add up (A07)
 *   • approvals summary: stall dishes not under Feast menu, live counters only
 *   • menu moderation: KPI and list share one bucket rule
 *   • /vendors card: every assigned tier + the feast starting rate
 *
 * Run with `npx tsx --test src/lib/adminVendorDisplay.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { applicationDisplayId, sameVendorId, vendorDisplayId } from "@/lib/vendorDisplayId";
import {
  bookingBucket,
  bookingKpis,
  paymentStateOf,
  vendorResponseOf,
  VENDOR_RESPONSE_LABEL,
} from "@/lib/admin/bookingStatusDisplay";
import { buildOfferSummary } from "@/lib/admin/offerSummary";
import { liveCounters, feastExtraCounters } from "@/lib/vendorCounterKinds";
import { moderationBucket, moderationCounts } from "@/lib/admin/menuModeration";
import { cardFeastFrom, cardTiers } from "@/lib/vendorCardSummary";
import type { LiveVendorRecord } from "@/lib/vendorMenus";
import type { VendorListing } from "@/lib/data";

/* ── B9: one vendor id ─────────────────────────────────────────────────── */

test("vendor display id is the record id verbatim — never a shortened or re-prefixed variant", () => {
  const recordId = "VEN-1B7459F6"; // what /book/stall?vendor= carries
  assert.equal(vendorDisplayId(recordId), "VEN-1B7459F6");
  assert.equal(vendorDisplayId(" ven-1b7459f6 "), "VEN-1B7459F6");
  assert.notEqual(vendorDisplayId(recordId), "VEN-7459F6");
  assert.notEqual(vendorDisplayId(recordId), "VND-7459F6");
  assert.ok(sameVendorId("ven-1b7459f6", recordId));
  assert.equal(vendorDisplayId(undefined), "");
  // Curated seed slugs are their own URL ids — untouched.
  assert.equal(vendorDisplayId("awadhi-royal"), "awadhi-royal");
  // The application id is a different record, labelled separately.
  assert.equal(applicationDisplayId("vnd-b344aa"), "VND-B344AA");
  assert.ok(!sameVendorId("VND-B344AA", recordId));
});

/* ── A07: admin bookings ───────────────────────────────────────────────── */

test("vendor-accepted Pending booking shows 'Vendor accepted' while status stays Pending", () => {
  const qa = { status: "Pending", amount: 29900, paid: 0, vendorAcknowledged: true };
  assert.equal(vendorResponseOf(qa), "accepted");
  assert.equal(VENDOR_RESPONSE_LABEL.accepted, "Vendor accepted");
  assert.equal(bookingBucket(qa), "pending");
  assert.equal(paymentStateOf(qa), "unpaid");
  assert.equal(vendorResponseOf({ status: "Pending" }), "awaiting");
  assert.equal(vendorResponseOf({ status: "Confirmed", vendorDeclined: true, vendorAcknowledged: true }), "declined");
  assert.equal(vendorResponseOf({ status: "Cancelled", vendorDeclined: true }), null);
  assert.equal(vendorResponseOf({ status: "Pending", awaitingPayment: true }), null);
  assert.equal(paymentStateOf({ status: "Pending", awaitingPayment: true, amount: 100 }), "checkout-open");
  assert.equal(paymentStateOf({ status: "Confirmed", amount: 100, paid: 30 }), "part-paid");
  assert.equal(paymentStateOf({ status: "Confirmed", amount: 100, paid: 100 }), "paid");
});

test("booking KPIs cover every status and add up to the total", () => {
  // The audit's 10 bookings: 1 confirmed, 3 pending, the rest elsewhere.
  const rows = [
    { status: "Confirmed", amount: 1 },
    { status: "Pending", amount: 1, vendorAcknowledged: true },
    { status: "Pending", amount: 1 },
    { status: "Pending", amount: 1, vendorDeclined: true },
    { status: "Pending", amount: 1, awaitingPayment: true },
    { status: "Pending", amount: 1, awaitingPayment: true },
    { status: "Completed", amount: 1 },
    { status: "Cancelled", amount: 1 },
    { status: "Cancelled", amount: 1, vendorDeclined: true },
    { status: "Weird-legacy", amount: 1 },
  ];
  const k = bookingKpis(rows);
  assert.equal(k.total, 10);
  assert.equal(k.checkoutOpen + k.pending + k.confirmed + k.completed + k.cancelled, k.total);
  assert.equal(k.confirmed, 1);
  assert.equal(k.pending, 4); // incl. the unknown legacy value — never dropped
  assert.equal(k.checkoutOpen, 2);
  assert.equal(k.completed, 1);
  assert.equal(k.cancelled, 2);
  assert.equal(k.pendingVendorAccepted, 1);
  assert.equal(k.vendorDeclined, 1);
  assert.equal(k.grossValue, 10);
});

/* ── Approvals summary ─────────────────────────────────────────────────── */

const QA_VENDOR = {
  id: "VEN-1B7459F6",
  serviceCategories: ["full-catering", "single-stall", "baina-box"],
  priceFrom: 799,
  goldRate: 1299,
  dietaryOffering: "veg",
  serviceCities: ["Lucknow"],
  menu: [
    { categoryId: "starters", perPlate: 0, items: [{ name: "Paneer Tikka", diet: "veg" }] },
    { categoryId: "main", perPlate: 0, items: [{ name: "Dal Makhani", diet: "veg" }] },
    // The Chaat stall's dish, mirrored into menu[] for the stall wizard.
    { categoryId: "chaat", perPlate: 199, items: [{ name: "Suji Golgappa", diet: "veg", price: 120 }] },
  ],
  stallConfig: {
    categories: ["chaat"],
    categoryPricing: { chaat: { fixedPerPlate: 199, minPaxGuarantee: 0 } },
    menus: { chaat: [{ name: "Suji Golgappa", diet: "veg", price: 120 }] },
  },
  bainaBoxes: [
    { name: "Baina Box", sizeLabel: "1/2 kg", price: 450, contents: [] },
    { name: "Baina Box", sizeLabel: "1 kg", price: 850, contents: [] },
  ],
  counters: [
    { id: "chaat", name: "Chaat Station", price: 80 },
    { id: "mocktail", price: 65 },
  ],
  moderation: "Approved",
} as unknown as LiveVendorRecord;

test("approvals summary keeps the stall dish out of FEAST MENU and lists it under its stall", () => {
  const s = buildOfferSummary(QA_VENDOR, 0);
  assert.ok(!s.courses.some((c) => /chaat/i.test(c.name)), "no Chaat under Feast menu");
  assert.equal(s.courses.length, 2);
  assert.equal(s.stalls.length, 1);
  assert.equal(s.stalls[0].name, "Chaat");
  assert.equal(s.stalls[0].perPlate, 199);
  assert.deepEqual(s.stalls[0].dishNames, ["Suji Golgappa"]);
  assert.equal(s.vendorId, "VEN-1B7459F6");
});

test("approvals summary counts live counters only — a Feast Extra is not a counter", () => {
  const s = buildOfferSummary(QA_VENDOR, 0);
  assert.equal(s.counters, 1);
  assert.deepEqual(s.feastExtras, ["Mocktail & Juice Bar"]);
  assert.equal(liveCounters(QA_VENDOR.counters).length, 1);
  assert.equal(feastExtraCounters(QA_VENDOR.counters).length, 1);
  assert.equal(liveCounters([{ id: "staff" }, { id: "tableware" }]).length, 0);
});

test("a stall-only vendor has no Feast courses at all", () => {
  const s = buildOfferSummary(
    { ...QA_VENDOR, serviceCategories: ["single-stall"] } as LiveVendorRecord,
    0,
  );
  assert.equal(s.courses.length, 0);
});

/* ── Menu moderation ───────────────────────────────────────────────────── */

test("menu moderation: Pending Review KPI equals the rows its filter lists", () => {
  const rows = [
    { moderation: "Approved", applicationStatus: "Verified" },
    // A half-onboarded draft: Pending, KYC not verified — not approvable here.
    { moderation: "Pending", applicationStatus: null },
    { moderation: "Pending", applicationStatus: "Pending" },
    { moderation: "Pending", applicationStatus: "Verified" },
    { moderation: "Hidden", applicationStatus: "Verified" },
  ];
  const c = moderationCounts(rows);
  assert.equal(c["Pending Review"], rows.filter((r) => moderationBucket(r) === "Pending Review").length);
  assert.equal(c["Pending Review"], 1);
  assert.equal(c["Awaiting KYC"], 2);
  assert.equal(c["Pending Review"] + c["Awaiting KYC"] + c.Approved + c.Hidden, c.total);
});

/* ── /vendors card ─────────────────────────────────────────────────────── */

const CARD: VendorListing = {
  id: "VEN-1B7459F6",
  name: "QA Flow Caterers 0412",
  tiers: ["Silver", "Gold"],
  rating: 0,
  reviews: 0,
  city: "Lucknow",
  state: "Uttar Pradesh",
  cuisines: [],
  mealTypes: ["Main Course"],
  diet: "Veg",
  priceFrom: 799,
  verified: true,
  image: "",
  serviceCategories: ["full-catering", "single-stall", "baina-box"],
  stall: { fromPerPlate: 199 } as VendorListing["stall"],
};

test("catalog card shows every admin-assigned tier when browsing without a lens", () => {
  assert.deepEqual(cardTiers(CARD, ""), ["Silver", "Gold"]);
  assert.deepEqual(cardTiers(CARD, "Gold"), ["Gold"]);
  assert.deepEqual(cardTiers(CARD, "Platinum"), []);
  assert.deepEqual(cardTiers(CARD, "single-stall"), []);
  assert.deepEqual(cardTiers({ tiers: ["Gold", "Silver"] }, ""), ["Silver", "Gold"]);
});

test("catalog card adds 'Feast from ₹799' beside the Single Stall price", () => {
  assert.equal(cardFeastFrom(CARD, "stall"), 799);
  // A feast CTA already prints it as the main price.
  assert.equal(cardFeastFrom(CARD, "feast"), null);
  // No Feast offered → nothing.
  assert.equal(cardFeastFrom({ ...CARD, tiers: [], serviceCategories: ["single-stall"] }, "stall"), null);
});
