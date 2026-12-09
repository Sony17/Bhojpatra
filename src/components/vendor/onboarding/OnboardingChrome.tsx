"use client";

import { Fragment } from "react";
import Link from "next/link";
import { cn } from "@/components/ui/cn";
import { useLang } from "@/lib/i18n";
import { isPhaseCompleted, VISIBLE_STEPS } from "@/lib/vendorOnboardingWizard";

/* ── Top bar (.wizard-header): logo + "Vendor Partner Onboarding V2" + Sign In ── */
export function OnboardingAppBar({ onSignIn }: { onSignIn: () => void }) {
  const { t } = useLang();
  return (
    <header className="wizard-header">
      <Link href="/" className="wizard-brand" aria-label={t("Bhojpatra home", "भोजपत्र होम")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/bhojpatra-logo.png" alt="Bhojpatra" className="bhojpatra-header-logo" />
        <div className="brand-tagline">{t("Vendor Partner Onboarding V2", "वेंडर पार्टनर रजिस्ट्रेशन V2")}</div>
      </Link>
      <div className="wizard-header-help">
        <button type="button" className="btn-vendor-signin" onClick={onSignIn}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z" />
          </svg>
          <span>{t("Sign In", "साइन इन")}</span>
        </button>
        <Link className="help-link vob-m-flex" href="/contact" aria-label={t("Partner Helpdesk", "पार्टनर हेल्पडेस्क")}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 2C6.48 2 2 6.48 2 12c0 1.82.49 3.53 1.34 5L2 22l5.25-1.38c1.45.79 3.08 1.25 4.75 1.25 5.52 0 10-4.48 10-10S17.52 2 12 2zm1 14h-2v-2h2v2zm0-4h-2V7h2v5z" />
          </svg>
        </Link>
      </div>
    </header>
  );
}

/* ── 4-step stepper (.wizard-stepper-bar) ─────────────────────────────────── */
/** The steps a vendor sees; KYC is "Finish setup" after Submit. */
export const PHASES = VISIBLE_STEPS;

/** What the save-status line shows. */
export interface SaveState {
  saving: boolean;
  failed: boolean;
  /** The server's reason when it refused the save ("" = network failure). */
  reason?: string;
  /** Nothing can save yet (no business name) — say what starts saving. */
  waiting?: boolean;
  savedAt: string | null;
  dirty: boolean;
}

/** "Saved 10:42 — you can close this page and come back" (or Saving… / a
 *  retrying notice). Edits save on their own; nothing waits for Continue. */
export function SaveStatus({ state }: { state: SaveState }) {
  const { t } = useLang();
  const text = state.failed
    ? state.reason
      ? t(`Not saved yet: ${state.reason}`, `अभी सेव नहीं हुआ: ${state.reason}`)
      : t("Not saved yet: check your connection. We'll keep trying.", "अभी सेव नहीं हुआ: इंटरनेट देखें। हम फिर कोशिश करेंगे।")
    : state.saving
      ? t("Saving…", "सेव हो रहा है…")
      : state.savedAt && !state.dirty
        ? t(
            `Saved ${state.savedAt}. You can close this page and come back anytime.`,
            `${state.savedAt} पर सेव हुआ। आप पेज बंद करके कभी भी लौट सकते हैं।`,
          )
        : state.waiting
          ? t("Type your business name and we'll start saving as you go.", "बिज़नेस का नाम लिखें, फिर सब अपने आप सेव होगा।")
          : t("Your progress saves automatically.", "आपकी प्रगति अपने आप सेव होती है।");
  return (
    <p
      className="vob-save-status"
      role="status"
      aria-live="polite"
      data-state={state.failed ? "failed" : state.saving ? "saving" : "idle"}
    >
      {text}
    </p>
  );
}

export function PhaseStepper({
  phase,
  maxReached,
  onJump,
  disabled = false,
  saveState,
}: {
  /** 0-based active step (0–3). */
  phase: number;
  maxReached: number;
  onJump: (idx: number) => void;
  /** A Submit is in flight — no step is reachable until it lands. */
  disabled?: boolean;
  saveState?: SaveState;
}) {
  const { t } = useLang();
  const pct = Math.round((Math.min(phase, PHASES.length - 1) / (PHASES.length - 1)) * 100);
  const current = PHASES[Math.min(phase, PHASES.length - 1)];
  return (
    <nav className="wizard-stepper-bar" aria-label={t("Onboarding Steps", "रजिस्ट्रेशन के चरण")}>
      <p className="vob-step-count">
        {t(
          `Step ${Math.min(phase, 3) + 1} of ${PHASES.length}: ${current.en}`,
          `चरण ${Math.min(phase, 3) + 1} / ${PHASES.length}: ${current.hi}`,
        )}
      </p>
      <div className="stepper-track">
        {PHASES.map((p, idx) => {
          const label = t(p.en, p.hi);
          // Steps before the furthest one reached stay ✓ while the vendor
          // goes back to edit an earlier one.
          const done = isPhaseCompleted(idx, phase, maxReached);
          const active = idx === phase;
          const reachable = !disabled && idx <= maxReached;
          return (
            <Fragment key={p.en}>
              <div
                className={cn("step-node", active && "active", done && "completed")}
                role="button"
                tabIndex={reachable ? 0 : -1}
                aria-label={label}
                aria-current={active ? "step" : undefined}
                aria-disabled={!reachable || undefined}
                onClick={() => reachable && onJump(idx)}
                onKeyDown={(e) => {
                  if (reachable && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onJump(idx);
                  }
                }}
              >
                <div className="step-bullet">
                  <span className="step-bullet-icon">{done ? "✓" : idx + 1}</span>
                </div>
                <span>{label}</span>
              </div>
              {idx < PHASES.length - 1 && (
                <div className={cn("stepper-line", done && "completed")}>
                  <div className="stepper-line-fill" style={{ width: done ? "100%" : "0%" }} />
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
      <div className="stepper-overall-progress" aria-hidden>
        <div className="stepper-overall-fill" style={{ width: `${pct}%` }} />
      </div>
      {saveState && <SaveStatus state={saveState} />}
    </nav>
  );
}

/** Header after Submit (Done / Finish setup) — no stepper, just where the
 *  vendor is and the save status. */
export function FinishSetupBar({ title, saveState }: { title: string; saveState: SaveState }) {
  return (
    <nav className="wizard-stepper-bar" aria-label={title}>
      <p className="vob-step-count">{title}</p>
      <SaveStatus state={saveState} />
    </nav>
  );
}
