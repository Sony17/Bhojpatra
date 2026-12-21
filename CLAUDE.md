@AGENTS.md

# Brand Colors

The Bhojpatra brand uses **exactly four colors**. These are the ONLY colors
allowed anywhere in the UI — do not introduce any other hue.

| Color | Hex       | RGB           | Use                                   |
| ----- | --------- | ------------- | ------------------------------------- |
| Red   | `#B92025` | 185 32 37     | Primary brand / accents / CTAs        |
| Cream | `#F0D09E` | 240 208 158   | Light-on-red, surfaces, accents       |
| Black | `#000000` | 0 0 0         | Body & heading text, ink              |
| White | `#FFFFFF` | 255 255 255   | Surfaces, text-on-red                 |

Rules:
- Use **only** these four exact hex codes. Nothing else — no tints, no shades,
  no in-between hues. No darker/lighter reds, no beiges, no greys, no greens,
  no blues, no browns. Do not use any `gray-*`, `green-*`, `slate-*`, etc.
  Tailwind palette, and do not hand-pick a "slightly deeper" version of a
  brand color.
- The ONLY permitted variation is **alpha (opacity) applied to one of these
  four exact colors** — and only for shadows/overlays where transparency is
  structurally required. The RGB must still be one of the four brand colors
  (`185,32,37` / `240,208,158` / `0,0,0` / `255,255,255`). Never introduce a
  new RGB.
- For semantic states (status, veg/non-veg, success), express meaning with the
  brand colors (red vs black vs cream) — do not reach for green/red/amber.
- All color tokens live in `src/app/globals.css` (`@theme`) and every one
  resolves to a single brand hex. Use those tokens; never hard-code a color
  that isn't one of the four.

# Brand Typography

The Bhojpatra brand uses two fonts. Use these consistently across the UI.

- **Ananda Neptouch 2** (Regular) — the **branding font**. Used for the logo/wordmark
  ("bhojpatra") and for display/brand headings. Decorative; use sparingly.
- **Open Sans** (Regular, full family) — the **primary UI/body font**. Use for all
  body copy, paragraphs, UI labels, buttons, and form text.

Guidelines:
- Default everything to Open Sans. Reserve Ananda Neptouch 2 for brand moments (logo,
  hero/section display headings).
- Both fonts use the Regular weight as the base.
- Support full character set: A–Z, a–z, 0–9, and `!? (),.`

# Project

**Bhojpatra** is a catering aggregator. Three user types:

- **Customers** — find and book caterers, stalls, venues and event essentials.
- **Vendors / caterers** — manage menus, availability and orders. Many are not
  tech-savvy, use mobile phones, and often prefer Hindi.
- **Admin** — approves vendors, manages commissions, monitors bookings and payouts.

**Business model:** the platform earns a commission on every booking. Anything
that blocks a customer from paying, or skips commission capture, costs revenue.

Stack: Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind v4,
Postgres on AWS RDS. Shared UI primitives live in `src/components/ui` — reuse them.
Brand/design guideline: `DESIGN-SYSTEM.md` (tokens in `src/app/globals.css`).
Bilingual text: `const { t } = useLang()` from `src/lib/i18n.tsx`, then
`t("English", "हिंदी")` — there is no i18n library; never hard-code
English-only user-facing text in new UI.

# Commands

| Task | Command |
| ---- | ------- |
| Install | `npm install` — after ANY dependency change also run `npx -y pnpm@10 install --lockfile-only` (Vercel installs from `pnpm-lock.yaml`) |
| Dev server | `npm run dev` (only ONE per checkout — Next 16 locks `.next/dev/lock`; read it for the port, never assume :3000) |
| Unit tests | `npm test` (node:test via tsx, every `src/**/*.test.ts`) |
| E2E tests | `npm run test:e2e` (Playwright, system Chrome; reuses the running dev server, else starts one on :3100). Admin tests need `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` in the shell, else they skip |
| Lint | `npm run lint` (full) · `node harness-dashboard/lint-check.mjs` (gate: no NEW errors in changed files vs `.claude/lint-baseline.json`) |
| Typecheck | `npm run typecheck` |
| Build | `npm run build` |
| Harness dashboard | `npm run dashboard` → http://127.0.0.1:4545 |
| Ready for main? | `npm run ready -- <slug>` (see "Local first" below) |

Database: there is ONE database — AWS RDS (live). Locally, run
`node scripts/aws/db-tunnel.mjs` (private tunnel) and point `.env.local` at it;
the old Neon DB is disconnected (a `*.neon.tech` URL is refused). Local work
and tests write LIVE rows, so every account a test creates must use an
`e2e+…@bhojpatra-e2e.test` email: test data then shows only in the admin's
Test view (header switch), never in Prod.

# Coding rules

- Small, focused changes. No unrelated refactors.
- Never commit secrets. Never read out, edit or add values in `.env*` files.
- Mobile-first UI (390px wide first), tap targets ≥ 44px.
- Every user-facing string you add gets Hindi via `t(en, hi)`.
- Follow the brand rules above and `DESIGN-SYSTEM.md` — 4 colours, 2 fonts.
- Never delete, skip or weaken an existing test to make something pass.
- `reports/` and `specs/` are git-ignored (the GitHub repo is PUBLIC): client
  notes, business analysis and screenshots stay local. Never commit them.

# Definition of Done

A feature is done only when ALL of these hold:
1. `npm test` passes (and new tests cover the acceptance criteria).
2. Relevant `npm run test:e2e` specs pass (skips must be explained).
3. `npm run typecheck` passes and `node harness-dashboard/lint-check.mjs` passes.
4. `npm run build` passes.
5. Every KPI in the spec is met (target vs actual recorded).
6. ui-judge, business-judge and final-judge all approve.

**Loop rule:** at most **5** build→test→judge iterations per feature. If it
still fails, STOP and write a clear blocking report with options.

# Human-in-the-loop checkpoints (Sony)

The harness must pause and wait for Sony at:
1. **Spec approval** — after `specs/<slug>.md` is written. No code before "approve".
2. **Installs / config** — before adding a dependency or changing CI, hooks,
   env handling or the database schema.
3. **Risky changes** — before touching payments, commissions, authentication,
   user-data deletion or database migrations.
4. **Loop limit** — after 5 failed iterations: report blockers + options.
5. **Final review** — never push, never merge. Sony reviews `SUMMARY.md` and
   the screenshots; after her approval the ready-for-main check runs, and
   only a passing `ready/<slug>` is pushed to main — by Sony herself.
**Analysis:** Sony picks which of the business-analyst's 10 ideas get built
(checkpoint `pick-ideas`); each then runs through `/feature` with its own spec approval.
UX track only: Sony approves the design-system changes before any screen is
redesigned, and each area's before/after before it is committed.

Every pending checkpoint is recorded with
`node harness-dashboard/status.mjs wait <slug> <checkpoint> "<summary>"` so it
shows in the dashboard under **Your turn**, where Sony can Approve / Reject
for ANY run. In an interactive session ask in chat and also run
`node harness-dashboard/status.mjs await <slug>` in the background so a
dashboard click resumes the chat; in a headless run (`HARNESS_HEADLESS=1`) end the turn with
`WAITING FOR SONY: <checkpoint>` — the dashboard resumes the session with her
decision.

# Agent harness

- `/feature <request>` — spec → (approval) → build → test → judges → final, ≤5 loops.
- `/audit` — 9 parallel read-only auditors + release-judge → `reports/audit/MARKET-READINESS.md`.
- `/ux` — UI/UX excellence track inside the brand rules → `reports/ux/`.
- `/analyze [focus]` — business-analyst proposes the 10 highest-impact things to
  build (`reports/analysis/TOP-10.md`); Sony ticks which ones run as `/feature`.
- Agents live in `.claude/agents/`, commands in `.claude/commands/`.
- Status: every agent records progress with `harness-dashboard/status.mjs`
  (per-run `reports/<slug>/status.json`, combined `reports/status.json`).
  Reports/specs always go to the MAIN checkout (`node harness-dashboard/status.mjs home`),
  even from a worktree.
- Hooks (`.claude/settings.json`): after each edit → `eslint --fix` + incremental
  typecheck; on stop (if code changed) → `npm test` + typecheck.

# Local first, main only when ready

The harness and all work-in-progress stay **local** — never pushed:
`chore/agent-harness` (the local base, `git config harness.base`), and every
`feature/*`, `audit/*`, `ux/*`, `analysis/*` branch. New feature branches start
from the local base, not from main.

A feature goes to main only after it passes the **ready-for-main check**:

```bash
node harness-dashboard/ready-check.mjs <slug>    # or "Check ready for main" in the dashboard
```

It needs final-judge PASS + Sony's final approval, then builds `ready/<slug>`
= fresh `origin/main` + ONLY the feature's own changes (no `.claude/`,
`harness-dashboard/`, `e2e/`, `playwright.config.ts`) in
`../bhojpatra-ready/<slug>`, and re-runs unit tests, typecheck, no-new-lint,
secret scan and the production build on it. Report: `reports/<slug>/READY.md`.
Then Sony tries it locally (`cd ../bhojpatra-ready/<slug> && npx next dev -p 3105`)
and pushes it herself: `git push origin ready/<slug>:main`.

**Pre-push guard** (`.git/hooks/pre-push`, install/update with
`node harness-dashboard/install-guard.mjs`): blocks pushing local-only branches,
blocks harness files reaching main, and runs unit tests + typecheck on any
other push to main (skipped for a commit that already passed ready-check).
Bypass only on purpose: `git push --no-verify`.

# Parallel work with git worktrees

One worktree + one Claude Code session per feature:

```bash
git worktree add ../bhojpatra-vendor-menu -b feature/vendor-menu chore/agent-harness   # local base, never main
cd ../bhojpatra-vendor-menu
cp -cR ../bhojpatra/node_modules .      # APFS clone: instant, no extra disk
cp ../bhojpatra/.env.local .             # copy only — never edit values
claude                                   # then: /feature Vendor menu upload …
# dev server here: npx next dev -p 3101  (each worktree its own port)
# when merged/abandoned:
git worktree remove ../bhojpatra-vendor-menu
```

The dashboard does exactly this for each run it starts (under
`../bhojpatra-runs/<slug>`), max 3 in parallel. Delete a worktree's `.next/`
when done — the dev cache can grow to tens of GB.
