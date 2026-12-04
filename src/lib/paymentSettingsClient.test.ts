/**
 * Checkout payment settings loader — one request per page, failures not
 * cached, and the placeholder UPI ID never comes back as a usable VPA.
 *
 * Run with `npx tsx --test src/lib/paymentSettingsClient.test.ts`.
 */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_MERCHANT } from "@/lib/upi";
import {
  loadPaymentSettings,
  normalisePaymentSettings,
  peekPaymentSettings,
  resetPaymentSettings,
} from "@/lib/paymentSettingsClient";

const okResponse = (body: unknown) => ({
  ok: true,
  status: 200,
  json: async () => body,
});

beforeEach(() => resetPaymentSettings());

test("two concurrent loads share one request", async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    return okResponse({ vpa: "shop@hdfcbank", payeeName: "Shop", razorpayKeyId: "rzp_test_1" });
  };
  const [a, b] = await Promise.all([
    loadPaymentSettings(fetcher),
    loadPaymentSettings(fetcher),
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(a, b);
  assert.equal(a.vpa, "shop@hdfcbank");
  assert.equal(a.razorpayKeyId, "rzp_test_1");
});

test("a settled result is reused by later loads (remount) without a new request", async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    return okResponse({ vpa: "shop@hdfcbank" });
  };
  await loadPaymentSettings(fetcher);
  assert.ok(peekPaymentSettings());
  await loadPaymentSettings(fetcher);
  await loadPaymentSettings(fetcher);
  assert.equal(calls, 1);
});

test("a failure is not cached — the retry makes exactly one new request", async () => {
  let calls = 0;
  const failing = async () => {
    calls += 1;
    return { ok: false, status: 500, json: async () => ({}) };
  };
  await assert.rejects(loadPaymentSettings(failing));
  assert.equal(peekPaymentSettings(), null);
  const working = async () => {
    calls += 1;
    return okResponse({ vpa: "shop@hdfcbank" });
  };
  const [x, y] = await Promise.all([
    loadPaymentSettings(working),
    loadPaymentSettings(working),
  ]);
  assert.equal(calls, 2);
  assert.equal(x.vpa, "shop@hdfcbank");
  assert.equal(y.vpa, "shop@hdfcbank");
});

test("a network error rejects and is not cached", async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    throw new Error("offline");
  };
  await assert.rejects(loadPaymentSettings(fetcher));
  await assert.rejects(loadPaymentSettings(fetcher));
  assert.equal(calls, 2);
});

test("a slow request is aborted after the timeout and treated as a failure", async () => {
  const fetcher = (_url: string, init?: { signal?: AbortSignal }) =>
    new Promise<never>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    });
  await assert.rejects(loadPaymentSettings(fetcher, 10));
  assert.equal(peekPaymentSettings(), null);
});

test("resetPaymentSettings forces a fresh request", async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    return okResponse({ vpa: "shop@hdfcbank" });
  };
  await loadPaymentSettings(fetcher);
  resetPaymentSettings();
  await loadPaymentSettings(fetcher);
  assert.equal(calls, 2);
});

test("the placeholder UPI ID is never a usable VPA", () => {
  const s = normalisePaymentSettings({
    vpa: DEFAULT_MERCHANT.vpa,
    payeeName: DEFAULT_MERCHANT.payeeName,
    qrImage: "data:image/png;base64,AAAA",
  });
  assert.equal(s.vpa, null);
  assert.equal(s.qrImage, undefined);
  assert.equal(s.razorpayKeyId, "");
});

test("missing, non-string or invalid vpa means no UPI configured", () => {
  assert.equal(normalisePaymentSettings(null).vpa, null);
  assert.equal(normalisePaymentSettings({}).vpa, null);
  assert.equal(normalisePaymentSettings({ vpa: 42 }).vpa, null);
  assert.equal(normalisePaymentSettings({ vpa: "not a vpa" }).vpa, null);
  assert.equal(normalisePaymentSettings({ vpa: `  ${DEFAULT_MERCHANT.vpa} ` }).vpa, null);
});

test("a real saved UPI ID and QR pass through", () => {
  const s = normalisePaymentSettings({
    vpa: "yourreal@hdfcbank",
    payeeName: "Bhojpatra",
    qrImage: "data:image/png;base64,AAAA",
  });
  assert.equal(s.vpa, "yourreal@hdfcbank");
  assert.equal(s.payeeName, "Bhojpatra");
  assert.equal(s.qrImage, "data:image/png;base64,AAAA");
});

test("the loader never yields the placeholder VPA", async () => {
  const s = await loadPaymentSettings(async () =>
    okResponse({ vpa: DEFAULT_MERCHANT.vpa, payeeName: DEFAULT_MERCHANT.payeeName }),
  );
  assert.equal(s.vpa, null);
});
