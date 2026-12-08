"use client";

import { LineIcon } from "@/components/glyphs";
import { useState } from "react";
import { logout, refreshSession, useSessionStatus } from "@/lib/session";
import VendorOnboarding from "./VendorOnboarding";
import { writeDraft } from "./draft";
import { normalizePhone } from "@/lib/validate";
import { isValidMobile } from "@/lib/vendorOnboardingWizard";
import PublicShell from "@/components/app/PublicShell";
import { Button } from "@/components/ui";
import { useLang } from "@/lib/i18n";

export default function RegistrationGateway() {
  const session = useSessionStatus();
  const { t } = useLang();
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");
  /** Customer → vendor conversion needs an explicit second click. */
  const [confirmUpgrade, setConfirmUpgrade] = useState(false);

  // Form states for signup / login
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    // Same rule as the onboarding Identity step and the final Submit, so a
    // number accepted here is never rejected (or cut down) later.
    if (!isValidMobile(phone)) {
      setAuthError(
        t(
          "Mobile / WhatsApp: enter a valid 10-digit Indian mobile number.",
          "मोबाइल / व्हाट्सएप: सही 10-अंकों का भारतीय मोबाइल नंबर डालें।",
        ),
      );
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          role: "vendor",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.user) {
        setAuthError(data.error || t("Failed to create vendor account.", "वेंडर खाता नहीं बन सका।"));
        return;
      }

      // Accounts don't store a phone — hand the number to the onboarding
      // wizard so Step 1's WhatsApp field arrives filled.
      // Normalised to the 10-digit mobile (a +91 / 0 prefix is dropped only
      // when the number is longer than 10 digits — never a blind slice).
      writeDraft(email, { phone: normalizePhone(phone) });

      await refreshSession();
    } catch {
      setAuthError(t("Network error. Please try again.", "नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.user) {
        setAuthError(data.error || t("Invalid email or password.", "ईमेल या पासवर्ड गलत है।"));
        return;
      }

      await refreshSession();
    } catch {
      setAuthError(t("Network error. Please try again.", "नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpgradeCustomerToVendor = async () => {
    setSubmitting(true);
    setAuthError("");

    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "vendor", confirm: true }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(data.error || t("Failed to upgrade account.", "खाता बदला नहीं जा सका।"));
        setConfirmUpgrade(false);
        return;
      }

      await refreshSession();
    } catch {
      setAuthError(t("Network error. Please try again.", "नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।"));
    } finally {
      setSubmitting(false);
    }
  };

  // 1. Session is still loading
  if (session === undefined) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-maroon border-t-transparent" />
        <p className="text-sm text-ink-soft">{t("Loading registration gateway...", "रजिस्ट्रेशन पेज लोड हो रहा है...")}</p>
      </div>
    );
  }

  // 2. Authenticated as a Vendor -> Render the V2 Onboarding Flow directly!
  if (session && session.type === "vendor") {
    return (
      <PublicShell footer={false} chat={false} mainClassName="vob-main">
        <VendorOnboarding />
      </PublicShell>
    );
  }

  // Sign out (the logout route only accepts POST) and return to the signup form.
  const useDifferentEmail = async () => {
    setSubmitting(true);
    await logout();
    setSubmitting(false);
    setConfirmUpgrade(false);
    setAuthError("");
  };

  // 3. Authenticated as a referral partner — one email holds one role.
  if (session && session.type === "partner") {
    return (
      <PublicShell>
        <div className="mx-auto max-w-xl py-12 px-4 sm:px-6">
          <div className="rounded-card border border-cream-3 bg-white p-6 sm:p-8 shadow-md text-center">
            <h2 className="text-xl sm:text-2xl font-bold text-ink">{t("Register a Catering Kitchen", "कैटरिंग किचन रजिस्टर करें")}</h2>
            <p className="mt-2 text-sm text-ink-soft leading-relaxed">
              {t("You're signed in as ", "आप ")}
              <strong className="text-ink">{session.email}</strong>
              {t(
                ", a Bhojpatra partner account. Each email holds one account type, so a vendor account needs a different email address.",
                " से साइन इन हैं, जो एक भोजपत्र पार्टनर खाता है। एक ईमेल पर एक ही तरह का खाता बन सकता है, इसलिए वेंडर खाते के लिए दूसरा ईमेल चाहिए।",
              )}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <Button type="button" size="lg" fullWidth disabled={submitting} onClick={useDifferentEmail}>
                {t("Sign out & register with another email", "साइन आउट करें और दूसरे ईमेल से रजिस्टर करें")}
              </Button>
              <Button href="/partner/dashboard" variant="secondary" size="sm" fullWidth>
                {t("Back to Partner Dashboard", "पार्टनर डैशबोर्ड पर वापस जाएं")}
              </Button>
            </div>
          </div>
        </div>
      </PublicShell>
    );
  }

  // 4. Authenticated as a Customer
  if (session && session.type === "customer") {
    return (
      <PublicShell>
        <div className="mx-auto max-w-xl py-12 px-4 sm:px-6">
          <div className="rounded-card border border-cream-3 bg-white p-6 sm:p-8 shadow-md text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-maroon/10 text-2xl text-maroon">
              <LineIcon name="chef" className="h-[1em] w-[1em]" />
            </div>
            <h2 className="mt-4 text-xl sm:text-2xl font-bold text-ink">
              {t("Register as a Catering Vendor", "कैटरिंग वेंडर के रूप में रजिस्टर करें")}
            </h2>
            <p className="mt-2 text-sm text-ink-soft leading-relaxed">
              {t("You are signed in as ", "आप ")}
              <strong className="text-ink">{session.name || t("Customer", "ग्राहक")}</strong> ({session.email})
              {t(
                ". You can register your catering business with this existing Bhojpatra account.",
                " के रूप में साइन इन हैं। आप इसी भोजपत्र खाते से अपना कैटरिंग बिज़नेस रजिस्टर कर सकते हैं।",
              )}
            </p>
  
            <div className="mt-6 rounded-control bg-cream-2/70 p-4 text-left text-xs text-ink-soft space-y-1.5">
              <p className="font-semibold text-ink">{t("Benefits of registering:", "रजिस्टर करने के फ़ायदे:")}</p>
              <ul className="space-y-1 list-disc list-inside">
                <li>{t("Direct booking leads for weddings, corporate galas & private dawats", "शादियों, कॉर्पोरेट इवेंट और निजी दावतों के लिए सीधी बुकिंग")}</li>
                <li>{t("Free verified listing in the Bhojpatra catering catalog", "भोजपत्र कैटरिंग कैटलॉग में मुफ़्त वेरिफ़ाइड लिस्टिंग")}</li>
                <li>{t("Protected milestone advance payments", "तय चरणों में सुरक्षित एडवांस भुगतान")}</li>
              </ul>
            </div>
  
            {confirmUpgrade && (
              <div className="mt-4 rounded-control border border-maroon/30 bg-maroon/5 p-4 text-left text-xs text-ink">
                <p className="font-semibold text-maroon">{t("This converts your account to a vendor account.", "इससे आपका खाता वेंडर खाते में बदल जाएगा।")}</p>
                <p className="mt-1 leading-relaxed">
                  {t(
                    "One email holds one account type: your customer dashboard will be replaced by the vendor portal. Accounts with bookings can't be converted — use a different email for your kitchen instead.",
                    "एक ईमेल पर एक ही तरह का खाता होता है: आपके ग्राहक डैशबोर्ड की जगह वेंडर पोर्टल आ जाएगा। जिन खातों में बुकिंग है, उन्हें बदला नहीं जा सकता — अपने किचन के लिए दूसरा ईमेल इस्तेमाल करें।",
                  )}
                </p>
              </div>
            )}

            {authError && (
              <p className="mt-4 text-xs text-maroon font-medium">{authError}</p>
            )}
  
            <div className="mt-6 flex flex-col gap-3">
              <Button
                type="button"
                size="lg"
                disabled={submitting}
                onClick={confirmUpgrade ? handleUpgradeCustomerToVendor : () => setConfirmUpgrade(true)}
                fullWidth
              >
                {submitting
                  ? t("Setting up vendor account...", "वेंडर खाता तैयार हो रहा है...")
                  : confirmUpgrade
                    ? t("Yes, convert to a vendor account", "हाँ, वेंडर खाते में बदलें")
                    : t("Continue with this Account →", "इसी खाते से आगे बढ़ें →")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                fullWidth
                disabled={submitting}
                onClick={useDifferentEmail}
              >
                {t("Use a different email", "दूसरा ईमेल इस्तेमाल करें")}
              </Button>
            </div>
          </div>
        </div>
      </PublicShell>
    );
  }

  // 5. Signed-out visitor -> Render the Vendor Registration Gateway
  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl py-8 px-4 sm:px-6 animate-in fade-in duration-200">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* Left Column: Value Proposition & Social Proof */}
          <div className="md:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-maroon/20 bg-maroon/5 px-3 py-1 text-xs font-semibold text-maroon">
              <LineIcon name="sparkle" className="h-3.5 w-3.5 shrink-0" />
              <span>{t("Bhojpatra Vendor Partner Network", "भोजपत्र वेंडर पार्टनर नेटवर्क")}</span>
            </div>
  
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink leading-tight">
              {t(
                "Grow your catering business with verified high-value bookings.",
                "वेरिफ़ाइड और बड़ी बुकिंग के साथ अपना कैटरिंग बिज़नेस बढ़ाएं।",
              )}
            </h1>
  
            <p className="text-sm text-ink-soft leading-relaxed">
              {t(
                "Join premier Awadhi, North Indian, and regional caterers serving weddings, corporate galas, and festive dawats across India.",
                "देश भर में शादियों, कॉर्पोरेट इवेंट और त्योहारों की दावतों में खाना परोसने वाले बेहतरीन अवधी, उत्तर भारतीय और क्षेत्रीय कैटरर्स से जुड़ें।",
              )}
            </p>
  
            <div className="space-y-3 pt-2">
              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cream/30 text-xs font-bold text-ink">
                  ✓
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-ink">{t("Zero Listing Fees", "लिस्टिंग की कोई फ़ीस नहीं")}</h4>
                  <p className="text-xs text-ink-soft">
                    {t(
                      "Free to onboard and list. Build your digital menu, stalls, and Baina boxes.",
                      "जुड़ना और लिस्ट होना मुफ़्त है। अपना डिजिटल मेन्यू, स्टॉल और बैना बॉक्स बनाएं।",
                    )}
                  </p>
                </div>
              </div>
  
              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cream/30 text-xs font-bold text-ink">
                  ✓
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-ink">{t("Guaranteed Milestones", "तय चरणों में पक्का भुगतान")}</h4>
                  <p className="text-xs text-ink-soft">
                    {t(
                      "Advance deposits secured via Razorpay escrow with timely kitchen settlements.",
                      "एडवांस राशि Razorpay एस्क्रो में सुरक्षित रहती है और किचन को समय पर भुगतान मिलता है।",
                    )}
                  </p>
                </div>
              </div>
  
              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cream/30 text-xs font-bold text-ink">
                  ✓
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-ink">{t("Diet-Split Smart Menus", "वेज/नॉन-वेज स्मार्ट मेन्यू")}</h4>
                  <p className="text-xs text-ink-soft">
                    {t(
                      "Automatic vegetarian and non-vegetarian guest headcount split calculations.",
                      "वेज और नॉन-वेज मेहमानों की गिनती अपने-आप अलग-अलग हो जाती है।",
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
  
          {/* Right Column: Seamless Auth Form */}
          <div className="md:col-span-6">
            <div className="rounded-card border border-cream-3 bg-white p-6 sm:p-8 shadow-md">
              {/* Tabs */}
              <div className="flex rounded-control bg-cream-2/70 p-1 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthError("");
                  }}
                  className={`flex-1 rounded-sm py-2 text-xs font-bold transition-all ${
                    authMode === "signup"
                      ? "bg-white text-maroon shadow-xs"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {t("Create Vendor Account", "वेंडर खाता बनाएं")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError("");
                  }}
                  className={`flex-1 rounded-sm py-2 text-xs font-bold transition-all ${
                    authMode === "login"
                      ? "bg-white text-maroon shadow-xs"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {t("Sign In to Existing", "पुराने खाते से साइन इन")}
                </button>
              </div>
  
              {authError && (
                <div className="mb-4 rounded-control bg-maroon/5 border border-maroon/30 p-3 text-xs text-maroon">
                  {authError}
                </div>
              )}
  
              {authMode === "signup" ? (
                <form onSubmit={handleSignup} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      {t("Full Name", "पूरा नाम")} <span className="text-maroon">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t("e.g. Master Chef Kabir", "उदा. मास्टर शेफ़ कबीर")}
                      className="w-full rounded-control border border-cream-3 bg-cream/40 px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 outline-none focus:border-maroon focus:ring-1 focus:ring-maroon/30"
                    />
                  </div>
  
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      {t("Mobile / WhatsApp", "मोबाइल / व्हाट्सएप")} <span className="text-maroon">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t("10-digit mobile number", "10-अंकों का मोबाइल नंबर")}
                      className="w-full rounded-control border border-cream-3 bg-cream/40 px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 outline-none focus:border-maroon focus:ring-1 focus:ring-maroon/30"
                    />
                  </div>
  
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      {t("Email Address", "ईमेल पता")} <span className="text-maroon">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="chef@example.com"
                      className="w-full rounded-control border border-cream-3 bg-cream/40 px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 outline-none focus:border-maroon focus:ring-1 focus:ring-maroon/30"
                    />
                  </div>
  
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      {t("Set Account Password", "खाते का पासवर्ड बनाएं")} <span className="text-maroon">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("Minimum 8 characters", "कम से कम 8 अक्षर")}
                      className="w-full rounded-control border border-cream-3 bg-cream/40 px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 outline-none focus:border-maroon focus:ring-1 focus:ring-maroon/30"
                    />
                  </div>
  
                  <div className="pt-2">
                    <Button type="submit" size="lg" fullWidth disabled={submitting}>
                      {submitting
                        ? t("Creating Account...", "खाता बन रहा है...")
                        : t("Create Account & Start Onboarding →", "खाता बनाएं और रजिस्ट्रेशन शुरू करें →")}
                    </Button>
                  </div>
  
                  <p className="text-[11px] text-ink-soft text-center leading-normal">
                    {t(
                      "By registering, you agree to Bhojpatra's Vendor Terms of Service and Privacy Policy.",
                      "रजिस्टर करके आप भोजपत्र की वेंडर सेवा शर्तों और गोपनीयता नीति से सहमत होते हैं।",
                    )}
                  </p>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      {t("Email Address", "ईमेल पता")} <span className="text-maroon">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your-email@example.com"
                      className="w-full rounded-control border border-cream-3 bg-cream/40 px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 outline-none focus:border-maroon focus:ring-1 focus:ring-maroon/30"
                    />
                  </div>
  
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      {t("Password", "पासवर्ड")} <span className="text-maroon">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("Enter your password", "अपना पासवर्ड डालें")}
                      className="w-full rounded-control border border-cream-3 bg-cream/40 px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 outline-none focus:border-maroon focus:ring-1 focus:ring-maroon/30"
                    />
                  </div>
  
                  <div className="pt-2">
                    <Button type="submit" size="lg" fullWidth disabled={submitting}>
                      {submitting
                        ? t("Signing in...", "साइन इन हो रहा है...")
                        : t("Sign In & Continue Onboarding →", "साइन इन करें और रजिस्ट्रेशन जारी रखें →")}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
