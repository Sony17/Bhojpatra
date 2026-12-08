"use client";

/**
 * "Log in with mobile OTP" panel. Firebase Phone Auth sends + checks the SMS
 * (no DLT registration on our side); the resulting Firebase ID token is traded
 * for a normal Bhojpatra session at /api/auth/phone-login. The Firebase session
 * itself is discarded straight away — our cookie is the only login.
 *
 * Loaded lazily (next/dynamic) so the Firebase SDK never weighs down the
 * password login page.
 */
import { useEffect, useRef, useState } from "react";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
  type ConfirmationResult,
} from "firebase/auth";
import { firebaseAuth } from "@/lib/firebaseClient";
import { useLang } from "@/lib/i18n";
import { isValidPhone, normalizePhone } from "@/lib/validate";
import { Button, controlClass } from "@/components/ui";
import type { AccountType } from "@/lib/session";

const RESEND_AFTER_SEC = 30;

type T = (en: string, hi: string) => string;

/** Firebase error code → friendly message. */
function firebaseMessage(code: string, t: T): string {
  switch (code) {
    case "auth/invalid-phone-number":
      return t("Please enter a valid 10-digit mobile number.", "कृपया एक मान्य 10-अंकों का मोबाइल नंबर दर्ज करें।");
    case "auth/too-many-requests":
    case "auth/quota-exceeded":
      return t(
        "Too many attempts. Please wait a while, or log in with email.",
        "बहुत सारे प्रयास। कृपया कुछ देर रुकें, या ईमेल से लॉग इन करें।",
      );
    case "auth/invalid-verification-code":
      return t("That code is not correct. Please check and try again.", "यह कोड सही नहीं है। कृपया जांचकर पुनः प्रयास करें।");
    case "auth/code-expired":
      return t("This code has expired. Please request a new one.", "यह कोड समाप्त हो गया है। कृपया नया कोड मंगवाएं।");
    case "auth/network-request-failed":
      return t("No internet connection. Please try again.", "इंटरनेट कनेक्शन नहीं है। कृपया पुनः प्रयास करें।");
    default:
      return t("Couldn't send the code. Please try again.", "कोड नहीं भेजा जा सका। कृपया पुनः प्रयास करें।");
  }
}

export default function PhoneOtpLogin({
  onBack,
  onSignedIn,
}: {
  onBack: () => void;
  onSignedIn: (user: { role: AccountType | "admin" }) => void;
}) {
  const { t } = useLang();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const confirmation = useRef<ConfirmationResult | null>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);
  const recaptchaBox = useRef<HTMLDivElement>(null);

  // Resend countdown.
  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  // Tear down the invisible reCAPTCHA when the panel closes.
  useEffect(
    () => () => {
      verifier.current?.clear();
      verifier.current = null;
    },
    [],
  );

  async function sendCode() {
    setError("");
    if (!isValidPhone(phone)) {
      setError(t("Please enter a valid 10-digit mobile number.", "कृपया एक मान्य 10-अंकों का मोबाइल नंबर दर्ज करें।"));
      return;
    }
    setBusy(true);
    try {
      const auth = firebaseAuth();
      if (!verifier.current && recaptchaBox.current) {
        verifier.current = new RecaptchaVerifier(auth, recaptchaBox.current, {
          size: "invisible",
        });
      }
      confirmation.current = await signInWithPhoneNumber(
        auth,
        `+91${normalizePhone(phone.trim())}`,
        verifier.current ?? undefined,
      );
      setStep("code");
      setCode("");
      setResendIn(RESEND_AFTER_SEC);
    } catch (err) {
      // A failed reCAPTCHA can't be reused — build a fresh one next time.
      verifier.current?.clear();
      verifier.current = null;
      setError(firebaseMessage((err as { code?: string }).code ?? "", t));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (step === "phone") {
      await sendCode();
      return;
    }
    setError("");
    if (!/^\d{6}$/.test(code)) {
      setError(t("Enter the 6-digit code from the SMS.", "SMS में आया 6-अंकों का कोड दर्ज करें।"));
      return;
    }
    if (!confirmation.current) return;
    setBusy(true);
    try {
      const cred = await confirmation.current.confirm(code);
      const idToken = await cred.user.getIdToken();
      // Our cookie is the session; drop Firebase's straight away.
      void signOut(firebaseAuth()).catch(() => {});
      const res = await fetch("/api/auth/phone-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const json = (await res.json().catch(() => null)) as
        | { user?: { role: AccountType | "admin" }; error?: string }
        | null;
      if (!res.ok || !json?.user) {
        setError(json?.error ?? t("Couldn't sign in. Please try again.", "साइन इन नहीं हो सका। कृपया पुनः प्रयास करें।"));
        return;
      }
      onSignedIn(json.user);
    } catch (err) {
      setError(firebaseMessage((err as { code?: string }).code ?? "", t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={verifyCode} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="otp-phone" className="text-sm text-ink-soft">
          {t("Mobile Number", "मोबाइल नंबर")}
        </label>
        <div className="flex gap-2">
          <span className={`${controlClass} w-auto shrink-0 select-none`} aria-hidden>
            +91
          </span>
          <input
            id="otp-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            required
            disabled={step === "code"}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
            placeholder={t("10-digit mobile number", "10 अंकों का मोबाइल नंबर")}
            className={controlClass}
          />
        </div>
        {step === "code" && (
          <button
            type="button"
            onClick={() => {
              setStep("phone");
              setError("");
            }}
            className="self-start text-sm font-medium text-maroon hover:underline"
          >
            {t("Change number", "नंबर बदलें")}
          </button>
        )}
      </div>

      {step === "code" && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="otp-code" className="text-sm text-ink-soft">
            {t("6-digit code sent by SMS", "SMS से भेजा गया 6-अंकों का कोड")}
          </label>
          <input
            id="otp-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="••••••"
            className={`${controlClass} tracking-[0.4em]`}
          />
          <div className="text-sm text-ink-soft">
            {resendIn > 0 ? (
              t(`Resend code in ${resendIn}s`, `${resendIn} सेकंड में कोड दोबारा भेजें`)
            ) : (
              <button
                type="button"
                onClick={sendCode}
                disabled={busy}
                className="font-medium text-maroon hover:underline"
              >
                {t("Resend code", "कोड दोबारा भेजें")}
              </button>
            )}
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-control border border-maroon bg-maroon/10 px-3 py-2 text-sm font-medium text-maroon">
          {error}
        </p>
      )}

      <Button type="submit" loading={busy} size="lg" fullWidth className="mt-1">
        {busy
          ? t("Please wait…", "कृपया प्रतीक्षा करें…")
          : step === "phone"
            ? t("Send OTP", "OTP भेजें")
            : t("Verify & Log In", "सत्यापित करें और लॉग इन करें")}
      </Button>

      <button
        type="button"
        onClick={onBack}
        className="text-center text-sm font-semibold text-maroon hover:underline"
      >
        {t("← Log in with email instead", "← इसके बजाय ईमेल से लॉग इन करें")}
      </button>

      {/* Invisible reCAPTCHA anchor (Firebase's bot check before sending SMS). */}
      <div ref={recaptchaBox} />
    </form>
  );
}
