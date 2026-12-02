import type { Transition, Variants } from "framer-motion";

/**
 * Motion tokens (Hero Upgrade + Motion Spec §1). Use these instead of ad-hoc
 * numbers so every entrance, exit and tap on the site feels like one family.
 *
 * Guardrails: animate only transform / opacity (clip-path, filter sparingly);
 * entrances ease-out, exits ease-in and faster, moves ease-in-out, tactile
 * feedback springs. `<MotionProvider>` (root layout) makes framer-motion honour
 * the OS reduced-motion setting; CSS animations are gated in globals.css.
 *
 * The `framer-motion` package is the same library the spec calls `motion`
 * (`motion/react` re-exports it), so import from "framer-motion".
 */
export const ease = {
  /** Entrances (easeOutQuint-ish). */
  out: [0.22, 1, 0.36, 1] as const,
  /** Exits. */
  in: [0.64, 0, 0.78, 0] as const,
  /** Moves and crossfades. */
  inOut: [0.65, 0, 0.35, 1] as const,
  /** Buttons, tabs, anything tactile. */
  spring: { type: "spring", stiffness: 380, damping: 30 } satisfies Transition,
};

/** Durations in seconds. */
export const dur = { micro: 0.12, fast: 0.2, base: 0.32, slow: 0.5, hero: 0.8 };

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: dur.slow, ease: ease.out } },
};

export const stagger = (s = 0.08, d = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: s, delayChildren: d } },
});
