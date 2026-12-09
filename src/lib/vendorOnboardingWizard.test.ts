/**
 * Vendor onboarding wizard helpers + the shared Indian-mobile normaliser —
 * regressions from the 4 Dec 2026 QA audit (B1, B3/B4, B5, B6, B7, KYC).
 *
 * Run with `npx tsx --test src/lib/vendorOnboardingWizard.test.ts`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidPhone, normalizePhone, PHONE_RE } from "@/lib/validate";
import {
  applyUpdate,
  continueTarget,
  createSaveGate,
  firstErrorKey,
  isPhaseCompleted,
  isValidMobile,
  phoneForSave,
  pickStoredPhone,
  resumePointForSave,
  toggleWithAliases,
} from "@/lib/vendorOnboardingWizard";

/* ── B1 / B5: phone ───────────────────────────────────────────────────── */

test("normalizePhone keeps a 10-digit mobile that starts with 91 (B1)", () => {
  assert.equal(normalizePhone("9123412040"), "9123412040");
  assert.ok(PHONE_RE.test(normalizePhone("9123412040")));
  assert.ok(isValidPhone("9123412040"));
  assert.equal(normalizePhone("9812341204"), "9812341204");
  // A 10-digit number starting 0 isn't a mobile — it is NOT shortened to 9.
  assert.equal(normalizePhone("0123456789"), "0123456789");
});

test("normalizePhone strips a country / trunk prefix only from longer input", () => {
  assert.equal(normalizePhone("+91 91234 12040"), "9123412040");
  assert.equal(normalizePhone("+91-98765-43210"), "9876543210");
  assert.equal(normalizePhone("919123412040"), "9123412040");
  assert.equal(normalizePhone("00919123412040"), "9123412040");
  assert.equal(normalizePhone("09123412040"), "9123412040");
  assert.equal(normalizePhone("(+91) 98765 43210"), "9876543210");
});

test("normalizePhone never truncates an invalid number into a valid one", () => {
  assert.equal(normalizePhone("78"), "78");
  assert.equal(PHONE_RE.test(normalizePhone("912341204")), false); // 9 digits
  assert.equal(PHONE_RE.test(normalizePhone("91234120401")), false); // 11 digits, no 0
  assert.equal(PHONE_RE.test(normalizePhone("+1 555 123 4567")), false);
  assert.equal(isValidPhone("abc"), false);
});

test("pickStoredPhone prefers the first VALID candidate and never shortens (B5)", () => {
  // A broken saved draft ("78") must not win over the signup number.
  assert.equal(pickStoredPhone("78", undefined, "+91 91234 12040"), "9123412040");
  assert.equal(pickStoredPhone("9123412040", "9812341204"), "9123412040");
  // Nothing valid: keep the first non-empty value AS TYPED for correction.
  assert.equal(pickStoredPhone("", "78", "5"), "78");
  assert.equal(pickStoredPhone(undefined, null, ""), "");
});

test("phoneForSave stores 10 digits when valid, else the input unchanged", () => {
  assert.equal(phoneForSave("+91 91234 12040"), "9123412040");
  assert.equal(phoneForSave(" 9123412040 "), "9123412040");
  assert.equal(phoneForSave("91234"), "91234");
  assert.ok(isValidMobile("919123412040"));
  assert.equal(isValidMobile(undefined), false);
});

/* ── B6: multi-select chips ───────────────────────────────────────────── */

test("toggleWithAliases applied as functional updates keeps every quick pick (B6)", () => {
  // Four taps before any re-render: each runs on the LATEST list.
  let includes: string[] = [];
  const picks = [
    "Uniformed Stewards & Service Captain",
    "Designer Buffet Tables & Linens",
    "Handwash Station & Sanitizers",
    "Dustbins & Waste Management Crew",
  ];
  for (const p of picks) includes = applyUpdate(includes, (prev) => toggleWithAliases(prev, p));
  assert.deepEqual(includes, picks);
  // Toggling one off; a legacy alias counts as "on" and is folded away.
  assert.deepEqual(toggleWithAliases(picks, picks[1]), [picks[0], picks[2], picks[3]]);
  assert.deepEqual(
    toggleWithAliases(["Waste Bins"], "Dustbins & Waste Management Crew", ["Waste Bins"]),
    [],
  );
  assert.deepEqual(applyUpdate(["x"], ["y"]), ["y"]);
});

/* ── KYC / Identity: first error ──────────────────────────────────────── */

test("firstErrorKey follows on-screen order, not check order", () => {
  const order = ["gstNumber", "panNumber", "aadhaarNumber", "fssaiNumber", "gstRate", "payout.ifsc"];
  assert.equal(firstErrorKey({ "payout.ifsc": "x", aadhaarNumber: "y" }, order), "aadhaarNumber");
  assert.equal(firstErrorKey({ gstRate: "", fssaiNumber: "x" }, order), "fssaiNumber");
  assert.equal(firstErrorKey({ unknown: "x" }, order), "unknown");
  assert.equal(firstErrorKey({}, order), undefined);
});

/* ── B7: editing from Review ──────────────────────────────────────────── */

test("earlier-step edits keep later phases completed and return to Review (B7)", () => {
  // On Identity (phase 0) after reaching Review (phase 4).
  assert.equal(isPhaseCompleted(0, 0, 4), false);
  for (const idx of [1, 2, 3]) assert.equal(isPhaseCompleted(idx, 0, 4), true);
  assert.equal(isPhaseCompleted(4, 0, 4), false); // Review itself isn't "done"
  // First time through: only earlier phases are done.
  assert.equal(isPhaseCompleted(2, 1, 1), false);
  assert.equal(isPhaseCompleted(0, 1, 1), true);

  assert.equal(continueTarget({ step: 1, returnToReview: true }), "review");
  assert.equal(continueTarget({ step: 2, returnToReview: true }), "review");
  assert.equal(continueTarget({ step: 1, returnToReview: false }), "next");
  assert.equal(continueTarget({ step: 3, returnToReview: true, branchesChanged: false }), "review");
  // A newly added service needs its builder filled first.
  assert.equal(continueTarget({ step: 3, returnToReview: true, branchesChanged: true }), "next");
});

/* ── B3 / B4: slow saves ──────────────────────────────────────────────── */

test("the save gate ignores a second Continue while a save is in flight (B4)", async () => {
  const gate = createSaveGate();
  let release!: () => void;
  let navigations = 0;
  const slow = () =>
    new Promise<boolean>((resolve) => {
      release = () => resolve(true);
    }).then((ok) => {
      navigations += 1;
      return ok;
    });
  const first = gate.run(slow);
  assert.equal(gate.busy, true);
  const second = await gate.run(slow); // double click during the 6–8 s save
  assert.equal(second, undefined);
  release();
  assert.equal(await first, true);
  assert.equal(navigations, 1);
  assert.equal(gate.busy, false);
  // A failed save frees the gate too.
  await assert.rejects(gate.run(() => Promise.reject(new Error("boom"))));
  assert.equal(gate.busy, false);
});

test("stepper / pill / Back moves are ignored while a navigation save is in flight", async () => {
  // Continue on 5C (save in flight), then a 5A pill: the pill must not move
  // the view, and the save's own move to 5D is the only one that lands.
  const gate = createSaveGate();
  let section = "5C";
  // VendorOnboarding's stepper / pills / Back: `if (navBusy()) return;`.
  const pill = (id: string) => {
    if (!gate.busy) section = id;
  };
  let release!: () => void;
  const cont = (async () => {
    const ok = await gate.run(
      () => new Promise<boolean>((resolve) => (release = () => resolve(true))),
    );
    // The builder moves after the save resolves — the gate is free again.
    if (ok) pill("5D");
  })();
  pill("5A");
  assert.equal(section, "5C");
  release();
  await cont;
  assert.equal(section, "5D");
  // Idle again: a pill moves the view as usual.
  pill("5A");
  assert.equal(section, "5A");
});

test("a background autosave never moves the resume point (mobile refresh → Review)", () => {
  const review = { step: 5 };
  // Autosave captured while still in the Feast builder lands AFTER the
  // "Continue to Review" save: it keeps the recorded point.
  assert.deepEqual(
    resumePointForSave({ quiet: true, requested: { step: 4, branch: "catering", section: "5A" }, lastRecorded: review }),
    review,
  );
  // A navigation save records where the vendor is headed.
  assert.deepEqual(
    resumePointForSave({ quiet: false, requested: { step: 4, branch: "stall", section: "6A" }, lastRecorded: review }),
    { step: 4, branch: "stall", section: "6A" },
  );
  // Nothing recorded yet: the autosave records its own position.
  assert.deepEqual(resumePointForSave({ quiet: true, requested: { step: 2 }, lastRecorded: null }), { step: 2 });
});

test("isRepeatClick: only the 2nd+ click of a multi-click is swallowed", async () => {
  const { isRepeatClick } = await import("./vendorOnboardingWizard");
  assert.equal(isRepeatClick(0), false); // keyboard Enter / Space
  assert.equal(isRepeatClick(1), false); // an ordinary click, however soon
  assert.equal(isRepeatClick(2), true); // second click of a double-click
  assert.equal(isRepeatClick(3), true);
});
