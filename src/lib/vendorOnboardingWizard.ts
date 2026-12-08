/**
 * Pure helpers behind the vendor onboarding wizard (`/vendor/register`) —
 * kept free of React so the rules are unit-tested
 * (`vendorOnboardingWizard.test.ts`).
 */
import { normalizePhone, PHONE_RE } from "@/lib/validate";

/* ── Phone (signup → onboarding → submit) ─────────────────────────────── */

/** True for a number that normalises to a valid 10-digit Indian mobile. */
export function isValidMobile(raw: string | undefined | null): boolean {
  return PHONE_RE.test(normalizePhone(raw ?? ""));
}

/**
 * The WhatsApp number the wizard should start from: the first candidate
 * (saved draft → registration application → signup hand-over) that is a valid
 * mobile, normalised to 10 digits. When none is valid the first non-empty one
 * is returned AS TYPED — never cut down — so Identity shows it for correction
 * instead of a truncated "+91 78".
 */
export function pickStoredPhone(
  ...candidates: (string | undefined | null)[]
): string {
  for (const c of candidates) {
    if (c && isValidMobile(c)) return normalizePhone(c);
  }
  return candidates.find((c): c is string => Boolean(c && c.trim()))?.trim() ?? "";
}

/** What the wizard stores / submits for a typed number: the normalised 10
 *  digits when valid, else the input unchanged (the strict check on Submit
 *  then names the field). */
export function phoneForSave(raw: string): string {
  return isValidMobile(raw) ? normalizePhone(raw) : raw.trim();
}

/* ── Multi-select chips ───────────────────────────────────────────────── */

/**
 * Toggle `value` in `list` (legacy `aliases` of the same option count as on,
 * and are folded away). Apply it to the LATEST list (a functional state
 * update) — building it from a render's props drops quick earlier taps.
 */
export function toggleWithAliases(
  list: readonly string[],
  value: string,
  aliases: readonly string[] = [],
): string[] {
  const on = list.includes(value) || aliases.some((a) => list.includes(a));
  const without = list.filter((i) => i !== value && !aliases.includes(i));
  return on ? without : [...without, value];
}

/** A next value, or an updater run against the latest stored value. */
export type Update<T> = T | ((prev: T) => T);

export function applyUpdate<T>(prev: T, next: Update<T>): T {
  return typeof next === "function" ? (next as (p: T) => T)(prev) : next;
}

/* ── Field errors ─────────────────────────────────────────────────────── */

/**
 * The first field with an error in ON-SCREEN order (`order`), so Continue
 * scrolls to the topmost problem rather than whichever check ran last. Keys
 * not in `order` come after, in insertion order.
 */
export function firstErrorKey(
  errors: Record<string, string | undefined>,
  order: readonly string[],
): string | undefined {
  const failing = Object.keys(errors).filter((k) => errors[k]);
  if (!failing.length) return undefined;
  const ranked = order.find((k) => failing.includes(k));
  return ranked ?? failing[0];
}

/* ── Navigation ───────────────────────────────────────────────────────── */

/**
 * Whether stepper phase `idx` shows as completed. Phases before the furthest
 * one reached stay completed while the vendor goes back to edit an earlier
 * one — editing Identity from Review must not "un-complete" everything after.
 */
export function isPhaseCompleted(idx: number, phase: number, maxReached: number): boolean {
  if (idx === phase) return false;
  return idx < phase || idx < maxReached;
}

/**
 * Where Continue on a core step (1 Identity · 2 KYC · 3 Offerings) goes.
 * Editing from Review returns to Review (step 5) — unless the services
 * changed so a builder must now be filled (`branchesChanged`), in which case
 * the normal next step runs.
 */
export function continueTarget(opts: {
  step: 1 | 2 | 3;
  returnToReview: boolean;
  branchesChanged?: boolean;
}): "review" | "next" {
  if (!opts.returnToReview) return "next";
  if (opts.step === 3 && opts.branchesChanged) return "next";
  return "review";
}

/**
 * Single-flight gate for wizard navigation saves. A second Continue while a
 * save is in flight is ignored — it must never queue a second save whose
 * late result navigates the vendor again (the "bounce back a step"). Every
 * other way to move (stepper, pills, Back, Edit) checks `busy` first and is
 * ignored while it is set, so nothing can move the view under a save that
 * will move it again.
 */
export function createSaveGate() {
  let busy = false;
  return {
    get busy() {
      return busy;
    },
    /** Run `fn` unless a run is already in flight; resolves `undefined`
     *  when ignored. */
    async run<T>(fn: () => Promise<T>): Promise<T | undefined> {
      if (busy) return undefined;
      busy = true;
      try {
        return await fn();
      } finally {
        busy = false;
      }
    },
  };
}

/** Saved resume point (onboarding.step/branch/section). */
export interface ResumePoint {
  step: number;
  branch?: string;
  section?: string;
}

/**
 * The resume point a save should record. A navigation save records where the
 * vendor is headed; a background autosave only persists CONTENT and keeps the
 * last recorded point — an autosave that lands after "Continue to Review"
 * must not drag the resume point back into a builder.
 */
export function resumePointForSave(opts: {
  quiet: boolean;
  requested: ResumePoint;
  lastRecorded: ResumePoint | null;
}): ResumePoint {
  if (opts.quiet && opts.lastRecorded) return opts.lastRecorded;
  return opts.requested;
}
