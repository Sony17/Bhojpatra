/**
 * Single Stall extras — the stall vendor's own counters at their own prices
 * (falling back to the platform list), as both the wizard and the server's
 * re-pricing (`stallOrderPricing`) bill them; plus the one-shot deep-link
 * params the wizard tidies from the URL so a return resumes the saved draft.
 *
 * Run with `npx tsx --test src/lib/stallExtras.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { addOns } from "@/lib/data";
import {
  readStallVendorExtras,
  stallExtrasFor,
  stallExtrasTotal,
} from "@/lib/stallExtras";
import {
  migrateStallDraft,
  STALL_DRAFT_VERSION,
  stripConsumedStallParams,
} from "@/lib/stallDraft";

// The QA vendor (4 Dec 2026): Chaat Station at ₹80 (platform ₹60) and the
// feast extra Mocktail & Juice Bar at ₹65, as resolveVendorCounters returns
// them for /api/vendors/[id] and the booking API alike.
const qaCounters = [
  { id: "chaat", name: "Chaat Station", nameHi: "Chaat Station", price: 80 },
  { id: "mocktail", name: "Mocktail & Juice Bar", nameHi: "मॉकटेल और जूस बार", price: 65 },
];

test("a vendor with its own counters is offered ONLY those, at its own prices", () => {
  const { items, own } = stallExtrasFor(qaCounters);
  assert.equal(own, true);
  assert.deepEqual(
    items.map((a) => [a.id, a.price]),
    [
      ["chaat", 80],
      ["mocktail", 65],
    ],
  );
  // Platform-only counters (pan, pizza…) are not on this stall's list.
  assert.equal(items.some((a) => a.id === "pan"), false);
  // The card keeps the platform photo / description / per-plate flag.
  const chaat = items.find((a) => a.id === "chaat")!;
  const platformChaat = addOns.find((a) => a.id === "chaat")!;
  assert.equal(chaat.image, platformChaat.image);
  assert.equal(chaat.perPlate, true);
  // …and never mutates the shared platform list.
  assert.equal(platformChaat.price, 60);
});

test("no counters of its own → the platform list at platform prices", () => {
  for (const none of [null, undefined, []]) {
    const { items, own } = stallExtrasFor(none);
    assert.equal(own, false);
    assert.equal(items, addOns);
  }
  // Only unknown ids is the same as none.
  assert.equal(stallExtrasFor([{ id: "not-a-counter", price: 5 }]).own, false);
});

test("vendor station names carry; a missing / bad price falls back to platform", () => {
  const { items } = stallExtrasFor([
    { id: "live", name: "Live Tandoor & Wok" },
    { id: "pan", price: Number.NaN },
    { id: "pan", price: 999 }, // duplicate id — first row wins
  ]);
  const live = items.find((a) => a.id === "live")!;
  assert.equal(live.name, "Live Tandoor & Wok");
  assert.equal(live.nameHi, "Live Tandoor & Wok");
  assert.equal(live.price, addOns.find((a) => a.id === "live")!.price);
  assert.equal(items.filter((a) => a.id === "pan").length, 1);
  assert.equal(items.find((a) => a.id === "pan")!.price, 40);
});

test("the extras line bills the vendor's price; ids not on offer count for nothing", () => {
  const { items } = stallExtrasFor(qaCounters);
  // 100 guests × (₹80 + ₹65) — not the platform ₹60 Chaat Station.
  assert.equal(stallExtrasTotal(items, ["chaat", "mocktail"], 100), 14500);
  // A platform pick saved before the stall was chosen (pizza) never bills.
  assert.equal(stallExtrasTotal(items, ["chaat", "pizza"], 100), 8000);
  // Flat (non per-plate) services bill once.
  const platform = stallExtrasFor(null).items;
  assert.equal(stallExtrasTotal(platform, ["staff"], 100), 8000);
});

test("one-shot deep-link params are tidied from the URL; the referral stays", () => {
  const sp = new URLSearchParams(
    "vendor=qa-flow-caterers&counter=chaat&occasion=birthday&date=2026-12-20&guests=100&city=lucknow&service=essential&addons=chaat&pick=1&ref=ABC123",
  );
  assert.equal(stripConsumedStallParams(sp), "ref=ABC123");
  // The input is left untouched.
  assert.equal(sp.get("vendor"), "qa-flow-caterers");
  assert.equal(stripConsumedStallParams(new URLSearchParams("")), "");
});

// ── /api/vendors/[id] answer → the extras list (B11: one rule, no silent switch)

test("a vendor profile's counters are the stall's extras list", () => {
  const load = readStallVendorExtras(200, { vendor: { counters: qaCounters } });
  assert.deepEqual(load, { state: "ready", counters: qaCounters });
  assert.equal(stallExtrasFor(load.state === "ready" ? load.counters : null).own, true);
});

test("a 404 (no public profile — the server's gate too) means the platform list", () => {
  const load = readStallVendorExtras(404, { error: "Vendor not found." });
  assert.deepEqual(load, { state: "ready", counters: [] });
  assert.equal(stallExtrasFor(load.state === "ready" ? load.counters : null).own, false);
});

test("a profile without counters means the platform list", () => {
  assert.deepEqual(readStallVendorExtras(200, { vendor: {} }), { state: "ready", counters: [] });
});

test("a failed or unreadable load is an error, never a silent platform fallback", () => {
  assert.deepEqual(readStallVendorExtras(500, { error: "x" }), { state: "error" });
  assert.deepEqual(readStallVendorExtras(502, null), { state: "error" });
  assert.deepEqual(readStallVendorExtras(200, null), { state: "error" });
  assert.deepEqual(readStallVendorExtras(200, { nope: true }), { state: "error" });
});

// ── Draft migration (B12: no auto-selected Essential Service on return)

test("a pre-versioning draft's automatic 'essential' service is dropped", () => {
  const d = migrateStallDraft({ stallId: "mc-awadhi", serviceId: "essential", guests: 80 });
  assert.equal(d?.serviceId, "");
  assert.equal(d?.guests, 80);
  assert.equal(d?.version, STALL_DRAFT_VERSION);
});

test("a pre-versioning draft's other service was an explicit pick and is kept", () => {
  assert.equal(migrateStallDraft({ serviceId: "premium" })?.serviceId, "premium");
  assert.equal(migrateStallDraft({ serviceId: "" })?.serviceId, "");
});

test("a current draft keeps an explicitly chosen 'essential'", () => {
  const d = migrateStallDraft({ serviceId: "essential", version: STALL_DRAFT_VERSION });
  assert.equal(d?.serviceId, "essential");
});

test("junk in storage reads as no draft", () => {
  assert.equal(migrateStallDraft(null), null);
  assert.equal(migrateStallDraft("x"), null);
  assert.equal(migrateStallDraft([1]), null);
});
