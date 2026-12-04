import { DEFAULT_MERCHANT, isValidVpa } from "@/lib/upi";

/* ─── Checkout payment settings, loaded once per page ──────────────────
 * The payment step needs the admin's UPI payee + the Razorpay key id from
 * /api/admin/payment-settings. This loader shares ONE request per page load
 * across StrictMode's double effect and every remount (cart → pay → cart →
 * pay). A failure is never cached, so "Try again" makes exactly one new call.
 *
 * The route merges DEFAULT_MERCHANT in when nothing is stored, so a `vpa`
 * equal to the placeholder (`bhojpatra@upi`) means "no UPI configured" — it is
 * normalised to `null` and must never be shown or paid to.
 */

export type PaymentSettings = {
  /** The admin-saved UPI ID, or null when none is configured. */
  vpa: string | null;
  payeeName: string;
  qrImage?: string;
  /** Razorpay publishable key id; "" when the gateway is off. */
  razorpayKeyId: string;
};

export const PAYMENT_SETTINGS_TIMEOUT_MS = 15_000;

export function normalisePaymentSettings(cfg: unknown): PaymentSettings {
  const c = (cfg && typeof cfg === "object" ? cfg : {}) as Record<string, unknown>;
  const rawVpa = typeof c.vpa === "string" ? c.vpa.trim() : "";
  const vpa =
    rawVpa && rawVpa !== DEFAULT_MERCHANT.vpa && isValidVpa(rawVpa)
      ? rawVpa
      : null;
  return {
    vpa,
    payeeName:
      typeof c.payeeName === "string" && c.payeeName.trim()
        ? c.payeeName
        : DEFAULT_MERCHANT.payeeName,
    qrImage: vpa && typeof c.qrImage === "string" && c.qrImage ? c.qrImage : undefined,
    razorpayKeyId:
      typeof c.razorpayKeyId === "string" ? c.razorpayKeyId : "",
  };
}

type Fetcher = (input: string, init?: { signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

let pending: Promise<PaymentSettings> | null = null;
let settled: PaymentSettings | null = null;

/** The settled settings if already loaded this page, else null (no request). */
export function peekPaymentSettings(): PaymentSettings | null {
  return settled;
}

/** Load the settings — one shared request; failures are not cached. */
export function loadPaymentSettings(
  fetcher: Fetcher = (input, init) => fetch(input, init),
  timeoutMs: number = PAYMENT_SETTINGS_TIMEOUT_MS,
): Promise<PaymentSettings> {
  if (settled) return Promise.resolve(settled);
  if (pending) return pending;
  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const p = fetcher("/api/admin/payment-settings", {
    signal: controller?.signal,
  })
    .then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      return normalisePaymentSettings(await r.json());
    })
    .then(
      (s) => {
        if (pending === p) settled = s;
        return s;
      },
      (err: unknown) => {
        if (pending === p) pending = null;
        throw err;
      },
    )
    .finally(() => {
      if (timer) clearTimeout(timer);
    });
  pending = p;
  return p;
}

/** Forget any cached/in-flight result so the next load asks again (retry). */
export function resetPaymentSettings(): void {
  pending = null;
  settled = null;
}
