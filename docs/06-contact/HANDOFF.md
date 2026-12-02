# 06 · Contact ( `/contact` ) — Handoff

Canvas: https://claude.ai/artifact/UVWSVhWtyK54toyHLUffiC (page "06 · Contact")
Design files: `design/ContactDesktop.dc.html` (1440, fluid) · `design/ContactMobile.dc.html` (390)

## Paste into Claude Code

```
Read redesign/DESIGN-SYSTEM.md and redesign/pages/06-contact/HANDOFF.md and look at
both files in redesign/pages/06-contact/design/. Redesign /contact to match, desktop
and mobile, one responsive component. Keep the current header/footer, the existing
form submit handler and field names (name, email, mobile, subject, message) and the
Google Maps embed. Show me the plan first.
```

## What changes
| Today | New |
|---|---|
| Title + long form left, big red info card right, separate hours card, full-width map | **Hero** with photo (`/hero-slides/table-service.jpg`), H1, "Open all days · 10 AM – 7 PM" green status pill, and **3 quick-action tiles**: WhatsApp (green, primary) · Call · Email |
| Form: 5 cream inputs + dropdown | White inputs with labels; Name + Mobile (+91 prefix) side by side; Email marked optional; **Occasion = chips** (Wedding, Birthday, Housewarming, Corporate, Festival, Other) → still posts to `subject`; message placeholder "Tell us about your event — date, guest count & city." |
| WhatsApp button under the form | Moved to the top as the first action |
| Emoji icons (📞 ✉️ 📍 🕒 📷 🌐) | Stroke icons in red-tint squares |
| Full-width map section | Compact map card with "Get directions" inside the right column (mobile: under the form) |
| — | "Caterer, sweet house or venue? Partner with us →" card |

## Must fix
- **Phone number is empty on the live page** (PHONE / WHATSAPP shows nothing). Fill `[PHONE NUMBER]` and the `tel:` / `wa.me` links from config.
- "Open all days" pill: compute open/closed from IST time (10:00–19:00) → "Open now" / "Closed · opens 10 AM".
- Mobile: no bottom nav on this page (top bar with back button), page ~1,200 px.
- **Bug seen on live page**: the green/red "Thanks! We'll reach out shortly." banner shows at the top of the form before anything is sent. Show it only after a successful submit — replace the form with a success state (tick, "Thanks! We'll reach out shortly.", "Chat on WhatsApp" button) and reset after 10 s.
- Remove the ~150 px empty cream band above "Contact us" on desktop.
- Keep the real Google Maps embed in the map card (cropped to 170 px desktop / 120 px mobile, "Open in Google Maps" stays as the Directions button).
- Remove the separate "Operating hours" card — hours now live in the status pill and the info card.
