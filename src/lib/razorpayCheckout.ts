// Client-side Razorpay Checkout driver, shared by every surface that collects
// an online advance (the two booking wizards via PaymentBox today). Owns the
// full round trip: load checkout.js → create the order server-side → open the
// modal → verify the callback signature server-side (which also records the
// payment). Callers get back the verified paid amount + payment id, or a typed
// error they can translate for the customer.

export type RazorpayCheckoutErrorCode =
  // The customer closed the modal without paying — not a failure to shout about.
  | "dismissed"
  // checkout.js wouldn't load (offline / blocked).
  | "unavailable"
  // Order creation or the payment itself failed.
  | "failed"
  // The customer paid but our verify call didn't land — money may have moved,
  // so the message must say "don't pay again" (the webhook still records it).
  | "verify";

/** Where in the round trip it broke, and what the server said — lets the UI
 *  tell "never reached the gateway" (nothing charged) from "paid but unconfirmed". */
export interface RazorpayCheckoutErrorInfo {
  stage?: "script" | "order" | "payment" | "verify";
  /** HTTP status of the failing call (0 / undefined when it never answered). */
  status?: number;
  /** The call never got an answer — offline, DNS, dropped connection. */
  network?: boolean;
  /** The server's machine code (e.g. SLOT_TAKEN) when it sent one. */
  code?: string;
  /** Razorpay's payment id once the customer has paid — the reference to quote. */
  paymentId?: string;
}

export class RazorpayCheckoutError extends Error {
  constructor(
    public code: RazorpayCheckoutErrorCode,
    message: string,
    public info: RazorpayCheckoutErrorInfo = {},
  ) {
    super(message);
    this.name = "RazorpayCheckoutError";
  }
}

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstrument {
  method: string;
  flows?: string[];
}

interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string; method?: string };
  config?: {
    display: {
      blocks: Record<string, { name: string; instruments: RazorpayInstrument[] }>;
      sequence: string[];
      preferences: { show_default_blocks: boolean };
    };
  };
  notes?: Record<string, string>;
  theme?: { color?: string };
  modal?: { ondismiss?: () => void };
  handler: (response: RazorpayHandlerResponse) => void;
}

interface RazorpayFailedEvent {
  error?: { description?: string; reason?: string };
}

interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", cb: (resp: RazorpayFailedEvent) => void): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let scriptPromise: Promise<void> | null = null;

function loadCheckoutScript(): Promise<void> {
  if (typeof window !== "undefined" && window.Razorpay) {
    return Promise.resolve();
  }
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = CHECKOUT_SRC;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        // Allow a retry on the next attempt rather than caching the failure.
        scriptPromise = null;
        reject(
          new RazorpayCheckoutError(
            "unavailable",
            "Could not load the payment window.",
            { stage: "script", network: true },
          ),
        );
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/** The methods the customer picks from on our side before the modal opens. */
export type RazorpayMethod = "upi" | "card" | "netbanking" | "wallet";

/** Every method the modal lists when the customer hasn't picked one. */
const ALL_METHODS: RazorpayMethod[] = ["upi", "card", "netbanking", "wallet"];

// A custom display block replaces Razorpay's defaults, and a bare
// `{ method: "upi" }` drops the "Scan QR" card — list every UPI flow so the QR
// still shows (Razorpay renders it on desktop; phones get the UPI-app intents).
const instrumentFor = (method: RazorpayMethod): RazorpayInstrument =>
  method === "upi" ? { method, flows: ["qr", "intent", "collect"] } : { method };

const METHOD_BLOCK_NAMES: Record<RazorpayMethod, string> = {
  upi: "Pay using UPI",
  card: "Pay using Card",
  netbanking: "Pay using Net Banking",
  wallet: "Pay using Wallet",
};

export interface RazorpayCheckoutResult {
  /** Rupees actually captured, as recorded server-side from the gateway. */
  amountPaid: number;
  /** The Razorpay payment id — the customer-facing payment reference. */
  paymentId: string;
}

export async function startRazorpayCheckout(opts: {
  bookingId: string;
  /** Rupees. */
  amount: number;
  /** Shown in the checkout modal, e.g. "Bhojpatra BHJ-12345". */
  note: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  /** "advance" when the caller is collecting the booking advance — the server
   *  then answers "already paid" instead of charging the balance. "full" pays
   *  the whole remaining total of an existing booking at once (Baina Box). */
  purpose?: "advance" | "full";
  /** Open the modal on just this method — the customer already chose it, so
   *  Razorpay's own default (UPI expanded, Google Pay first) never shows. */
  method?: RazorpayMethod;
}): Promise<RazorpayCheckoutResult> {
  await loadCheckoutScript();
  if (!window.Razorpay) {
    throw new RazorpayCheckoutError(
      "unavailable",
      "Could not load the payment window.",
      { stage: "script", network: true },
    );
  }

  let orderRes: Response;
  try {
    orderRes = await fetch("/api/payments/razorpay/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId: opts.bookingId,
        amount: opts.amount,
        customer: opts.customerName,
        ...(opts.purpose ? { purpose: opts.purpose } : {}),
      }),
    });
  } catch {
    // No answer at all — the gateway was never opened, so nothing was charged.
    throw new RazorpayCheckoutError("failed", "Couldn't reach the server.", {
      stage: "order",
      network: true,
    });
  }
  const order = (await orderRes.json().catch(() => null)) as {
    ok?: boolean;
    orderId?: string;
    amount?: number;
    currency?: string;
    keyId?: string;
    error?: string;
    code?: string;
    alreadyPaid?: { amount?: number; paymentId?: string };
  } | null;
  if (!orderRes.ok || !order?.orderId || !order.keyId) {
    // The server found this booking's payment already in the ledger (a retry
    // after an earlier attempt that did charge). Don't open checkout again —
    // report the recorded payment as the success it was, so the caller
    // proceeds to confirm the booking instead of taking money twice.
    if (
      orderRes.status === 409 &&
      typeof order?.alreadyPaid?.amount === "number" &&
      order.alreadyPaid.amount > 0
    ) {
      return {
        amountPaid: order.alreadyPaid.amount,
        paymentId: order.alreadyPaid.paymentId ?? "",
      };
    }
    throw new RazorpayCheckoutError(
      "failed",
      order?.error ?? "Couldn't start the payment.",
      { stage: "order", status: orderRes.status, code: order?.code },
    );
  }

  // The modal resolves through exactly one of: the success handler, or the
  // customer dismissing it. Failed attempts inside the modal don't settle the
  // promise (Razorpay offers retry in place); the last failure is remembered so
  // a close-after-failure reports WHY rather than a bare "closed".
  const callback = await new Promise<RazorpayHandlerResponse>(
    (resolve, reject) => {
      let lastFailure = "";
      const rzp = new window.Razorpay!({
        key: order.keyId!,
        order_id: order.orderId!,
        amount: order.amount ?? Math.round(opts.amount) * 100,
        currency: order.currency ?? "INR",
        name: "Bhojpatra",
        description: opts.note,
        prefill: {
          name: opts.customerName,
          email: opts.customerEmail,
          contact: opts.customerPhone,
          ...(opts.method ? { method: opts.method } : {}),
        },
        // Open on the method list itself. Left to its defaults, Razorpay's
        // phone layout leads with one "recommended" UPI app and tucks every
        // other way to pay behind "More Options".
        config: {
          display: opts.method
            ? {
                blocks: {
                  chosen: {
                    name: METHOD_BLOCK_NAMES[opts.method],
                    instruments: [instrumentFor(opts.method)],
                  },
                },
                sequence: ["block.chosen"],
                preferences: { show_default_blocks: false },
              }
            : {
                blocks: {
                  all: {
                    name: "All payment options",
                    instruments: ALL_METHODS.map(instrumentFor),
                  },
                },
                sequence: ["block.all"],
                preferences: { show_default_blocks: false },
              },
        },
        notes: { bookingId: opts.bookingId },
        theme: { color: "#B92025" },
        modal: {
          ondismiss: () =>
            reject(
              lastFailure
                ? new RazorpayCheckoutError("failed", lastFailure, {
                    stage: "payment",
                  })
                : new RazorpayCheckoutError("dismissed", "Checkout was closed."),
            ),
        },
        handler: (response) => resolve(response),
      });
      rzp.on("payment.failed", (resp) => {
        lastFailure =
          resp.error?.description ?? resp.error?.reason ?? "Payment failed.";
      });
      rzp.open();
    },
  );

  let verifyRes: Response;
  try {
    verifyRes = await fetch("/api/payments/razorpay/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId: opts.bookingId,
        orderId: callback.razorpay_order_id,
        paymentId: callback.razorpay_payment_id,
        signature: callback.razorpay_signature,
        customer: opts.customerName,
      }),
    });
  } catch {
    // The customer HAS paid — only our confirm call was lost. Surface it as a
    // verify error (with the payment id) so the UI says "don't pay again"
    // instead of a generic "couldn't start the payment".
    throw new RazorpayCheckoutError("verify", "Couldn't confirm the payment.", {
      stage: "verify",
      network: true,
      paymentId: callback.razorpay_payment_id,
    });
  }
  const verified = (await verifyRes.json().catch(() => null)) as {
    ok?: boolean;
    payment?: { amount?: number };
    error?: string;
  } | null;
  if (!verifyRes.ok || !verified?.payment) {
    throw new RazorpayCheckoutError(
      "verify",
      verified?.error ?? "Couldn't confirm the payment.",
      {
        stage: "verify",
        status: verifyRes.status,
        paymentId: callback.razorpay_payment_id,
      },
    );
  }

  return {
    amountPaid: verified.payment.amount ?? Math.round(opts.amount),
    paymentId: callback.razorpay_payment_id,
  };
}
