# Bhojpatra UI Handoff — UI-recreate

Dec 2, 2026 · @Sony Yadav

## Overview

The `UI-recreate` branch rebuilds the customer-facing site on the new reference designs: home, header and nav, catering, venues, Baina and contact. It is 66 commits ahead of `main` (27 Nov to 2 Dec 2026), with 199 files changed. It is pushed to `origin/UI-recreate` at `d8ae218` and is **not merged to `main`**.

| Area | What shipped | Latest commit |
| --- | --- | --- |
| Home (`/`) | Redesigned home is live at `/`; the old home is kept at `/ui-backup` | `dfd7464` |
| Header and nav | Home and four service menus with drop-downs, a phone menu, search, location, account | `8238f49` |
| Search assistant | AI and voice search overlay in the header (`/api/assistant`) | `b526642` |
| Cart and wishlist | `/cart`, `/wishlist`, `WishlistButton` on listing cards | `b526642` |
| Landing pages | `/landing/catering`, `/landing/venues`, `/landing/baina-gifts`, `/landing/partners`, plus `*-ad` routes | `e95807a` |
| Venues | `/venues` explorer redesign | `d8ae218` |
| Baina | Marketplace overview (`BainaBoxOverview`) | `d8ae218` |
| Contact | Contact page with a map | `d8ae218` |
| Motion | Site-wide motion provider and tokens | `e8bab5b` |

`src/app/page.tsx` just re-exports `src/app/home-recreate/page.tsx`, so `/` and `/home-recreate` show the same page. Make home changes in `home-recreate`.

## Brand foundations

The UI uses exactly four colours and two fonts. Every token in `src/app/globals.css` (`@theme`) resolves to one of the four hex codes, so build with tokens and never hard-code a colour.

| Colour | Hex | Main tokens | Use |
| --- | --- | --- | --- |
| Red | `#B92025` | `brand-red`, `primary`, `accent`, `error`, `maroon*` | Primary brand, accents, CTAs |
| Cream | `#F0D09E` | `brand-cream`, `secondary`, `cream*`, `border`, `success`, `warning` | Surfaces, light-on-red, borders |
| Black | `#000000` | `brand-black`, `ink`, `ink-soft`, `ink-muted` | All body and heading text |
| White | `#FFFFFF` | `brand-white`, `bg`, `surface`, `surface-raised` | Page and card surfaces, text on red |

Rules for anyone building on this:

- No tints, shades or Tailwind palette colours (`gray-*`, `green-*`, `slate-*`). Transparency is allowed only as alpha on one of the four RGBs, for shadows and overlays.
- Status and meaning use red, black and cream, never green or amber.
- One exception exists: `--color-diet-veg: #008a00`, the FSSAI veg-mark green used by `DietMark` and the "Recommended" pay tag. The code comment calls it the owner's decision.
- Dark mode swaps roles (black surfaces, white or cream ink) using the same four hex codes.

Other tokens:

- **Spacing:** 8-point scale, `bp-1` (8px) to `bp-8` (64px).
- **Radius:** `control` 12px (buttons, inputs), `card` 16px, `sheet` 20px, `hero` 24px.
- **Shadows:** `card`, `pop`, `modal`, `brand` (red alpha), `pop-up` (for sticky bars), `soft`.

**Typography.** Open Sans (`font-sans`, from `next/font/google`) is the default for body copy, labels, buttons and forms. Ananda Neptouch 2 (`font-display`, self-hosted with `next/font/local`) is only for the wordmark and hero or section display headings. Both fonts use Regular weight.

## Design system primitives

All shared UI is imported from one place, `@/components/ui` (`src/components/ui/index.ts`). Build new screens from these components and don't hand-roll buttons, cards or inputs.

```ts
import { Button, Card, ListingCard, WishlistButton } from "@/components/ui";
```

| Group | Components |
| --- | --- |
| Actions | `Button` (variants and sizes), `Pressable`, `QuantitySelector`, `StickyActionBar`, `FloatingCart` |
| Forms | `Input`, `Textarea`, `Field`, `Select`, `SegmentedControl`, `AddressSelector` |
| Display | `Card`, `ListingCard`, `ListingBadge`, `Badge`, `StatusBadge`, `Chip`, `CategoryChips`, `DietMark`, `ImageCarousel`, `EmptyState` |
| Layout and navigation | `Section`, `Container`, `AppBar`, `AppSearchBar`, `AppLocationBar`, `BackLink`, `Drawer`, `Stepper`, `ProgressBar` |
| Feedback | `Toast` (`useToast`), `ErrorDialog` (`useErrorDialog`), `Skeleton`, `SkeletonCard`, `Spinner`, `PullToRefresh` |
| Motion | `FadeIn`, `Pressable`, `motion`, `AnimatePresence` |

New on this branch:

- `WishlistButton`: a heart toggle that saves a caterer or venue to the device wishlist. Use `tone="photo"` on images and `tone="light"` on plain surfaces. It stops click propagation so the card link underneath doesn't open.
- `ListingCard` now has a slot for the wishlist heart.
- `AppLocationBar` was updated for the new mobile header.

The home sections live in `src/components/sections/`, and the landing pages live in `src/components/landing/`. Reusable building blocks there are `TileRow`, `TileCarousel`, `ServiceCards`, `GalleryCoverflow` and `LandingParts`.

## Page-by-page changes

**Home (`/`).** The page is wrapped in `PublicShell` on the cream "chandan" background (`chandan-page`). Sections appear in this order:

1. `Hero`: desktop and mobile slide sets, venue and gift-box shortcuts, service tabs, popular searches. Trust badges are off.
2. `ServiceCards`: the "Your Celebration, Our Responsibility." strip with Catering, Venues, Baina and Event Essentials cards.
3. `CateringOptions`: three ways to book. Multi-Brand opens `Packages`, and curated packages open the `CuratedEnquiry` popup.
4. `PromoBanner`
5. `ChooseOccasion`: "From Everyday Gatherings to Grand Celebrations" event tiles, ranked by booked revenue (`/api/content/top-occasions`).
6. `DiscoverOfferings`, `ExploreCuisines`, `ServiceStyles`, `LiveCounters`, `DietaryTypes`
7. `HomeVenues`
8. `GalleryCoverflow`: real event photos with drag and flick scrolling.
9. `BrandRibbon` and `Testimonials`: **hidden** behind `SHOW_BRANDS_AND_REVIEWS`.
10. `PromoLeadCapture`, `CampaignPopup`

**Header, nav and footer (site-wide).** The header has Home plus four service menus with drop-downs (Essentials included) and a "Venue" pin label. On phones it shows a menu, search, location and account. The phone tab bar matches the header and includes services. The footer has a three-part layout, skyline art, the website QR inside a phone frame and store badges; on phones its links open in two columns.

**Search assistant.** The header search opens an AI and voice overlay backed by `/api/assistant`. Without `ANTHROPIC_API_KEY` it falls back to scripted answers.

**Cart and wishlist.** `/cart` (`CartView`, `lib/cart.ts`) and `/wishlist` (`WishlistView`, `lib/wishlist.ts`) are saved on the device only, with no account sync.

**Landing and ad pages.** `/landing/catering` (full page after the new reference, with `CateringFinder`), `/landing/venues`, `/landing/baina-gifts` and `/landing/partners`. The ad routes `/catering-ad`, `/venue-ad`, `/baina-ad` and `/vendor-ad` are logo-only pages with a compact footer.

**Venues (`/venues`).** `VenueExplorer` was redesigned with a display-font title, filter selects (capacity, catering, date availability), new `VenueCard`s with a wishlist heart and skyline art. `VenueDetail` and the partner `VenuePanel` got small matching updates.

**Baina (`BainaBoxOverview`).** This is now a marketplace page with a banner, sweet-house cards in a scrolling rail with arrows, and a trust strip (verified, gift packing, delivery).

**Contact (`ContactPage`).** Adds an embedded Google Maps iframe and a "Get directions" link. Contact details are centred on phones.

**Old home.** The previous home is kept 1:1 at `/ui-backup` (`src/components/ui-backup/`) for comparison and rollback.

## Motion

All animation uses framer-motion with shared tokens, and every animation respects the OS "reduce motion" setting. `MotionProvider` (in `src/app/layout.tsx`) wraps the app in `MotionConfig reducedMotion="user"`. With reduce motion on, transforms are skipped and opacity fades still run.

**Tokens (`src/lib/motion.ts`).**

| Token | Value | Use for |
| --- | --- | --- |
| `ease.out` | `[0.22, 1, 0.36, 1]` | Entrances |
| `ease.in` | `[0.64, 0, 0.78, 0]` | Exits (shorter than entrances) |
| `ease.inOut` | `[0.65, 0, 0.35, 1]` | Moves and crossfades |
| `ease.spring` | stiffness 380, damping 30 | Buttons, tabs, anything you tap |
| `dur` | micro 0.12s, fast 0.2s, base 0.32s, slow 0.5s, hero 0.8s | Durations |
| `fadeUp`, `stagger()` | 24px rise, 0.08s stagger | Section and list entrances |

**Guardrails.** Animate only `transform` and `opacity` (use `clip-path` and `filter` sparingly). Don't add auto-scrolling card rows; they were removed site-wide on purpose.

**Components.** `FadeIn` (12px rise) and `Pressable` (scale 0.98 on tap) come from `@/components/ui`. `ScrollReveal` handles reveal-on-scroll on the home page.

**CSS animations.** The hero sequence (`bp-hero-*`: background in, wipe, word mask, glint, chip and bar entrances, Ken Burns) and shared helpers (`bp-rise`, `bp-fade`, `bp-shimmer`, `bp-marquee`, `bp-page-in`) are in `globals.css`. All of them sit behind `prefers-reduced-motion` media queries.

Note: `ui/Motion.tsx` reads its timing from `@/lib/design-tokens`, not `@/lib/motion`, so there are two token sources. Merging them is a good cleanup task.

## Responsive and mobile

The site is designed phone-first and uses Tailwind's default breakpoints: `sm` 640px, `md` 768px, `lg` 1024px. Test every change at 375px and at 1280px or wider.

- **App chrome.** Sticky bars read `--app-header-h` (5.25rem, or 5.75rem from `lg` up) and `--tab-bar-h` (4.5rem), plus the safe-area insets `--safe-top` and `--safe-bottom`. Use these variables instead of fixed pixel values.
- **Hero.** Phones get their own slide set (`HERO_SLIDES_MOBILE`, the `m-*` images). Hero text starts halfway down the screen so the top half shows the photo. The phone booking bar is about 20% smaller so the Essentials tab fits.
- **Chips and rails.** Popular-search chips stay on one line and scroll sideways. Card rows can be swiped but never scroll on their own.
- **Trust strips.** These use a 2×2 grid on phones and one row of four from `md` (or `sm`) up. The dividers come from `gap-px` over a cream fill.
- **Baina hero.** Tablet and desktop show the client's banner image (text is part of the image, with an `sr-only` h1). Phones get a coded version, because the banner text is unreadable at that size.
- **Footer.** Phones show the links in two open columns and the website QR inside a phone frame.
- **Contact.** Contact details are centred on phones.

## Assets and images

Static images live in `public/`, and admin-managed images come from Content Control. Don't hard-code an image that the admin is meant to change.

| Folder | Contents | Used by |
| --- | --- | --- |
| `public/hero-slides/` | 7 desktop slides and 7 phone slides (`m-*`) | `Hero` |
| `public/services/` | Catering, Baina, a venue photo, and a no-service placeholder | `ServiceCards` |
| `public/gallery/` | 5 real Bhojpatra event photos (`event-1..5.jpg`) | `GalleryCoverflow` |
| `public/landing/` | Catering, venues and gifts landing art; small catering tiles for cuisines, live counters, occasions and services | Landing pages, home sections |
| `public/` root | `footer-skyline-desktop.png`, `footer-skyline-mobile.png`, `qr-website.svg`, `bhojpatra-logo.png` (compressed from 99 KB to 28 KB), `watermark-pot.png` | Header, footer, loader |
| Content Control | The "Baina Box by Bhojpatra" poster (phone Baina hero), stall tiles and other admin-set photos | `settings` rows in the DB |

Guidelines:

- Use `next/image` with `sizes` set. Add `priority` only for above-the-fold heroes.
- Prefer `.webp` or `.jpg`. The uncommitted Baina banner swap replaces a 36 KB `.webp` with a 241 KB `.png`; convert it before committing (see below).
- Give decorative images `alt=""`. When text is part of an image, add a real heading for screen readers (`sr-only`).

## Open items

Two UI changes are still uncommitted on top of `d8ae218`. The rest are decisions or cleanups to settle before merging to `main`.

**Uncommitted work (local only)**

- [ ] `ServicePackagesShowcase` trust strip: 2×2 on phones with larger text and icons in cream circles, one row from `md` up.
- [ ] `BainaBoxOverview` hero: the desktop banner switches to `/baina-banner.png`, uses a fixed height and is left-anchored so the text is never cropped. Phones get a new coded hero with a Shop Now button and a faded admin poster. Category tiles change from 5:2 to 4:3.
- [ ] Convert `public/baina-banner.png` (241 KB) to `.webp` before committing, and commit the deletion of the old `.webp`.

**Decisions needed**

- [ ] Brand rule exceptions: the veg-mark green `#008a00` and the Google Play logo colours in `AdFooter.tsx` (`#00d7fe`, `#32bb5d`, `#f5363e`, `#fcc400`). Keep them as approved exceptions, or switch the store badge to a single brand colour?
- [ ] `BrandRibbon` and `Testimonials` are hidden behind `SHOW_BRANDS_AND_REVIEWS`. When should they come back?
- [ ] When to merge `UI-recreate` into `main`, and whether to remove `/ui-backup` and `/home-recreate` after that.

**Cleanups**

- [ ] Merge the two motion token sources (`lib/motion.ts` and `lib/design-tokens`).
- [ ] `npm run lint` has about 11 errors that existed before this branch (`react-hooks/set-state-in-effect`). They aren't regressions, but they hide new ones.

## Run and verify locally

The app runs on Next.js 16.2 (`next dev`) against the live Neon database, which has no local fallback. Read `node_modules/next/dist/docs/` before changing routing or config, because this Next version has breaking changes.

1. Check out the branch: `git checkout UI-recreate && git pull`.
2. Copy `.env.example` to `.env.local` and fill in `DATABASE_URL` and `SESSION_SECRET` (32 or more characters; `next build` fails without it). `ANTHROPIC_API_KEY` is optional; without it the search assistant gives scripted answers.
3. Install with `pnpm install`. Vercel builds from `pnpm-lock.yaml`, so if you add a dependency with npm, update the pnpm lockfile too.
4. Start the app with `npm run dev`, then open these pages at 375px and at 1280px: `/`, `/venues`, `/landing/catering`, `/landing/venues`, `/landing/baina-gifts`, the Baina page, `/contact`, `/cart`, `/wishlist`, and `/ui-backup` to compare with the old home.
5. Before pushing, run `npm run build`, `npm test` and `npm run lint` (expect about 11 errors that were already there before this branch).

If the dev server fills the disk, stop it and delete `.next/dev`. A phone that still shows removed UI is serving a cached service worker; hard-reload or clear site data.
