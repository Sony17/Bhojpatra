/**
 * Prod / Test data rules — which accounts are test, and that linked rows
 * follow their owner while admins, seed vendors and the "Always real" list are never test.
 *
 * Run with `npx tsx --test src/lib/testData.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildTestIndex,
  isTestEmailPattern,
  parseDataView,
  parseEmailList,
  type TestDataInputs,
} from "./testData";

test("test email patterns", () => {
  for (const e of [
    "e2e+swarm-123@bhojpatra-e2e.test",
    "client-demo-customer@bhojpatra-demo.test",
    "QA+vendor1003@Example.com",
    "someone@example.org",
    "x@foo.test",
    "admin@bhojpatra.local",
    "qa+abc@gmail.com",
    "e2e+run@gmail.com",
    "qa.app.customer@bhojpatra.co.in",
    "qa.vendor1@bhojpatra.co.in",
  ]) {
    assert.equal(isTestEmailPattern(e), true, e);
  }
  for (const e of [
    "shashankgupta712@gmail.com",
    "owner@bhojpatra.co.in",
    "testkitchen@gmail.com",
    "me@examples.com",
    "qa@gmail.com",
    "qamar@gmail.com",
    "",
    "not-an-email",
    undefined,
  ]) {
    assert.equal(isTestEmailPattern(e), false, String(e));
  }
});

test("data view cookie: only an explicit 'test' opens the Test view", () => {
  assert.equal(parseDataView("test"), "test");
  for (const v of ["prod", "TEST", "", undefined, null, "staging"]) {
    assert.equal(parseDataView(v), "prod", String(v));
  }
});

test("parseEmailList cleans pasted text", () => {
  assert.deepEqual(parseEmailList(" A@x.com\nb@y.com, a@x.com ;junk"), ["a@x.com", "b@y.com"]);
  assert.deepEqual(parseEmailList(["C@z.com"]), ["c@z.com"]);
  assert.deepEqual(parseEmailList(42), []);
});

const inputs: TestDataInputs = {
  users: [
    { id: "U-REAL", email: "real@gmail.com", role: "customer", codes: [] },
    { id: "U-E2E", email: "e2e+c1@bhojpatra-e2e.test", role: "customer", codes: [] },
    { id: "U-E2EV", email: "e2e+v1@bhojpatra-e2e.test", role: "vendor", codes: [] },
    { id: "U-PART", email: "qa+p@example.com", role: "partner", codes: ["REF-QAP"] },
    { id: "U-ADMIN", email: "admin@bhojpatra.local", role: "admin", codes: [] },
    { id: "U-TEAM", email: "team@bhojpatra.co.in", role: "vendor", codes: [] },
    { id: "U-KEPT", email: "qa+real-person@example.com", role: "customer", codes: [] },
  ],
  partners: [
    { code: "REF-QAP", email: "qa+p@example.com" },
    { code: "REF-REAL", email: "real-partner@gmail.com" },
  ],
  vendors: [
    { id: "VEN-REAL", ownerUserId: "U-REAL", ownerEmail: "real@gmail.com" },
    { id: "VEN-E2E", ownerUserId: "U-E2EV", ownerEmail: "" },
    { id: "VEN-TEAM", ownerUserId: "U-TEAM", ownerEmail: "team@bhojpatra.co.in" },
    { id: "wd-01", ownerUserId: "", ownerEmail: "" },
  ],
  venues: [
    { id: "V-QA", ownerCode: "ref-qap" },
    { id: "V-REAL", ownerCode: "REF-REAL" },
  ],
  bookings: [
    { id: "BHJ-1", userId: "U-REAL", email: "real@gmail.com" },
    { id: "BHJ-2", userId: "U-E2E", email: "" },
    { id: "BHJ-3", userId: "", email: "guest@example.com" },
  ],
};

test("index: test accounts and everything linked to them", () => {
  const t = buildTestIndex(inputs, {
    extraEmails: ["team@bhojpatra.co.in"],
    keepEmails: ["qa+real-person@example.com"],
  });
  assert.equal(t.userId("U-E2E"), true);
  assert.equal(t.userId("U-REAL"), false);
  assert.equal(t.vendorId("VEN-E2E"), true);
  assert.equal(t.vendorId("VEN-REAL"), false);
  // "Also hide" list
  assert.equal(t.vendorId("VEN-TEAM"), true);
  assert.equal(t.bookingId("BHJ-2"), true);
  assert.equal(t.bookingId("BHJ-3"), true, "guest booking on a test email");
  assert.equal(t.bookingId("BHJ-1"), false);
  assert.equal(t.partnerCode("REF-QAP"), true);
  assert.equal(t.partnerCode("REF-REAL"), false);
  assert.equal(t.venueId("V-QA"), true, "owner code matched case-insensitively");
  assert.equal(t.venueId("V-REAL"), false);
  assert.equal(t.contact({ email: "qa+lead@example.com" }), true);
  assert.equal(t.contact({ userId: "U-E2E" }), true);
  assert.equal(t.contact({ email: "real@gmail.com", userId: "U-REAL" }), false);
  assert.equal(t.application({ ownerUserId: "U-E2EV", email: "" }), true);
});

test("never hidden: admins, seed vendors, Keep list", () => {
  const t = buildTestIndex(inputs, { extraEmails: [], keepEmails: ["QA+real-person@example.com"] });
  assert.equal(t.userId("U-ADMIN"), false);
  assert.equal(t.email("admin@bhojpatra.local"), false);
  assert.equal(t.vendorId("wd-01"), false);
  assert.equal(t.vendor({ id: "wd-01" }), false);
  assert.equal(t.userId("U-KEPT"), false);
  assert.equal(t.email("qa+real-person@example.com"), false);
  // Without "Also hide", a real-looking team address stays visible.
  assert.equal(t.vendorId("VEN-TEAM"), false);
  assert.deepEqual(
    t.accounts.map((a) => a.id).sort(),
    ["U-E2E", "U-E2EV", "U-PART"],
  );
  assert.deepEqual(t.counts, { accounts: 3, vendors: 1, venues: 1, partners: 1, bookings: 2 });
});

test("a kept account's referral code stays visible", () => {
  const t = buildTestIndex(
    {
      ...inputs,
      users: [{ id: "U-K", email: "qa+k@example.com", role: "partner", codes: ["REF-K"] }],
      partners: [{ code: "REF-K", email: "qa+k@example.com" }],
      venues: [{ id: "V-K", ownerCode: "REF-K" }],
    },
    { extraEmails: [], keepEmails: ["qa+k@example.com"] },
  );
  assert.equal(t.partnerCode("REF-K"), false);
  assert.equal(t.venueId("V-K"), false);
});
