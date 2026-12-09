"use client";

import { vendorDisplayId } from "@/lib/vendorDisplayId";

/** Handover: "09. Registration successfully submitted!" (view-complete). */
export default function Step9Complete({
  vendorId,
  applicationId,
  onPreview,
  onBack,
  kycMissing = [],
  onFinishSetup,
}: {
  /** KYC still to add — approval waits for it. */
  kycMissing?: string[];
  /** Open the KYC "Finish setup" screen. */
  onFinishSetup?: () => void;
  /** The vendor record's real id (e.g. VEN-1A2B3C4D) — shown verbatim. */
  vendorId?: string;
  /** The submitted application's id, as admin support sees it. */
  applicationId?: string;
  onPreview: () => void;
  onBack: () => void;
}) {
  const needsKyc = kycMissing.length > 0 && Boolean(onFinishSetup);
  return (
    <div className="animate-in fade-in duration-200">
      {/* Desktop (prototype desktop article) */}
      <div className="content-card vob-d-flex" style={{ textAlign: "center", padding: "48px 24px", flexDirection: "column" }}>
        <div
          aria-hidden
          style={{
            width: 72,
            height: 72,
            background: "var(--color-red)",
            color: "var(--color-cream)",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 36,
            margin: "0 auto 16px auto",
            boxShadow: "var(--shadow-brand)",
          }}
        >
          ✓
        </div>
        <h1 className="step-heading" style={{ fontSize: 28 }}>
          Submitted! We&apos;re checking your listing.
        </h1>
        <p className="step-subtext" style={{ margin: "8px auto 20px auto" }}>
          {needsKyc
            ? "One last thing: add your KYC and payout details so we can approve you. It takes about 3 minutes."
            : "We review new kitchens within 24 hours and message you on WhatsApp when you're live."}
        </p>
        {needsKyc && (
          <div className="vob-finish-setup" role="status">
            <strong>Finish setup to get approved</strong>
            <span>Still needed: {kycMissing.join(", ")}. Add a bank account or UPI to get paid.</span>
            <button type="button" className="btn-next" onClick={onFinishSetup} data-testid="finish-setup">
              Finish setup →
            </button>
          </div>
        )}

        <div
          style={{
            background: "var(--bg-cream-tint)",
            border: "1px solid var(--color-cream)",
            borderRadius: "var(--radius-control)",
            padding: 14,
            maxWidth: 440,
            width: "100%",
            margin: "0 auto 24px auto",
          }}
        >
          {vendorId && (
            <>
              <div style={{ fontSize: 11, color: "var(--color-black-60)" }}>Assigned Bhojpatra Vendor ID</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: "var(--color-red)", letterSpacing: 1, marginTop: 2 }}>{vendorDisplayId(vendorId)}</div>
            </>
          )}
          {applicationId && (
            <div style={{ fontSize: 11, color: "var(--color-black-60)", marginTop: vendorId ? 6 : 0 }}>
              Application ID: <strong>{applicationId}</strong>
            </div>
          )}
          <div style={{ fontSize: 11, color: "var(--color-black-80)", marginTop: 6 }}>
            KYC: <strong style={{ color: needsKyc ? "var(--color-red)" : "var(--color-black)" }}>
              {needsKyc ? "Not added yet" : "Under review (12–24h)"}
            </strong>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
          <a
            href="/vendor/dashboard"
            className="btn-next"
            style={{ background: "var(--color-red)", color: "var(--color-cream)", fontWeight: 800, padding: "9px 22px", textDecoration: "none" }}
          >
            Enter Vendor Dashboard →
          </a>
          <button type="button" className="btn-back" onClick={onPreview}>
            Preview Live Storefront
          </button>
          <button type="button" className="btn-back" onClick={onBack}>
            ← Back
          </button>
        </div>
      </div>

      {/* Phone (prototype compact mobile article) */}
      <div className="content-card vob-m-flex" style={{ textAlign: "center", padding: "32px 14px", flexDirection: "column" }}>
        <div aria-hidden style={{ fontSize: 32, color: "var(--color-red)" }}>
          ✓
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800 }}>Submitted!</h2>
        {needsKyc && (
          <div className="vob-finish-setup" role="status" style={{ marginTop: 10 }}>
            <strong>Finish setup to get approved</strong>
            <span>Still needed: {kycMissing.join(", ")}.</span>
            <button type="button" className="btn-next" onClick={onFinishSetup} style={{ justifyContent: "center" }}>
              Finish setup →
            </button>
          </div>
        )}
        {vendorId && <p style={{ fontSize: 12, color: "var(--color-black-60)", marginTop: 6 }}>Vendor ID: {vendorDisplayId(vendorId)}</p>}
        {applicationId && (
          <p style={{ fontSize: 12, color: "var(--color-black-60)", marginTop: 2 }}>Application ID: {applicationId}</p>
        )}
        <a
          href="/vendor/dashboard"
          className="btn-next"
          style={{
            width: "100%",
            marginTop: 14,
            background: "var(--color-red)",
            color: "var(--color-cream)",
            fontWeight: 800,
            padding: 10,
            justifyContent: "center",
            textDecoration: "none",
          }}
        >
          Enter Vendor Dashboard →
        </a>
        <button type="button" className="btn-back" onClick={onPreview} style={{ width: "100%", marginTop: 10, justifyContent: "center" }}>
          Preview Live Storefront
        </button>
        <button type="button" className="btn-back" onClick={onBack} style={{ width: "100%", marginTop: 10, justifyContent: "center" }}>
          ← Back
        </button>
      </div>
    </div>
  );
}
