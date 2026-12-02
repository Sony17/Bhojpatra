# Bhojpatra – Venue Detail Page (Compact Redesign) · Dev Handoff

Design canvas: https://claude.ai/artifact/UVWSVhWtyK54toyHLUffiC
Reference files in this folder:
- `design/Main.dc.html` – Venue detail screen (390 px mobile)
- `design/Book.dc.html` – Book this venue screen
- `assets/venue_hero.jpg` – placeholder hero photo

> The `.dc.html` files are design-canvas sources (they use `{{holes}}`, `<sc-for>`, `<sc-if>` and a `DCLogic` class).
> Treat them as a **visual + behaviour reference**, not production code. Rebuild them in the project's own stack and components.

---

## Paste this prompt into Claude Code

```
Read HANDOFF.md and the two files in design/. Rebuild the Bhojpatra venue detail
page and the booking page in this project's existing stack, reusing our current
components, routing, API calls and state. Match the layout, spacing, colours and
interactions described in HANDOFF.md. Keep it mobile-first (390px) and make it
work up to desktop. Do not hardcode venue data: wire it to the existing venue
API/props. Show me a plan first, then implement screen by screen.
```

---

## Design tokens

| Token | Value |
|---|---|
| Brand red | `#B3121B` (hover `#8E0E15`) |
| Ink | `#1C1C1C` |
| Body text | `#3A3A3A` |
| Muted text | `#5F5F5F` |
| Page bg | `#F5F3F0` |
| Soft surface | `#F7F5F2` |
| Red tint | `#FFF5F5`, dashed border `#E8A1A5` |
| Rating green | `#1E7B34`; success tint `#EEF7F0` / `#1E6B30` |
| Borders | `#EFEFEF`, inputs `#DADADA`, dashed `#E3E3E3` |
| Fonts | Inter 400–800 (UI), Playfair Display 700 (venue name only) |
| Radius | cards 12, inputs/buttons 10–12, chips 18–20, sheets 16–20 top |
| Section spacing | white sections on grey bg, 8 px gap between, 16 px inner padding |
| Touch targets | ≥ 44 px height on inputs and primary buttons |

---

## Screen 1 – Venue detail (`Main.dc.html`)

Order top to bottom:
1. **Hero** 250 px image, top & bottom dark gradient. Overlay: back (left), share + wishlist heart (right) in 36 px white circles. Bottom-left chips: `RESORT`, `1 / 8 photos` → opens gallery.
2. **Info card** overlaps hero by 18 px, 20 px top radius. Venue name (Playfair 22), `Type · Area, City`. Right: Zomato-style rating block (green, star, “New” when no reviews).
3. **3 quick-fact tiles** (grid of 3): Guests `100–500`, Spaces `Hall + 9 rooms`, Starts at `₹1.9 L`.
4. **Offer ticket** (dashed red): “Lock your date with 10% advance · Popular dates fill fast · Fee +18% GST”.
5. **Sticky tabs**: Spaces / About / Reviews – anchor scroll, active = red text + 3 px red underline. Stick under the top bar on scroll.
6. **Choose your spaces** (Swiggy menu-item pattern): each row = name, price, one-line description on the left; on the right a 92×36 **ADD** button (white, red text) → becomes **ADDED ✓** (red bg). Countable items (guest rooms) use a **− n +** stepper (min 0, max = available).
7. **Complete your event** – 2 cross-sell cards: Add catering, Baina & gifts (link to those flows filtered for this venue).
8. **About** – 2–3 line description, occasion chips, location row with “Directions”.
9. **Ratings & reviews** – green score block + “No written reviews yet” empty state with the trust line (verified bookings only).
10. **Rather talk first?** – WhatsApp / Call / Visit (3 equal tiles).
11. **Sticky bottom bar** (hide the app bottom nav on this page): green tick line “Pay only ₹X now to lock your date”, then a full-width red bar: left = selected summary + total incl. GST, right = “Book now ›” → booking screen.

### Logic
```
base    = (hallSelected ? hallPrice : 0) + rooms * roomPrice
total   = base * 1.18          // GST 18%
advance = total * 0.10
summary = "Banquet Hall + 2 rooms" | "Pick a space to continue"
format  = '₹' + Math.round(n).toLocaleString('en-IN')
```
Disable “Book now” when nothing is selected.

---

## Screen 2 – Book this venue (`Book.dc.html`)

1. **Header**: back button, “Book this venue”, venue name · area.
2. **Stepper**: 1 Details → 2 Pay & confirm.
3. **Your spaces** summary with “Edit” (back to screen 1, keep state).
4. **Event details**: Event date + Guests side by side; Occasion chips (Wedding, Reception, Engagement, Birthday, Corporate, Other – single select, selected = red border + tint); Full name; Phone with `+91` prefix.
5. **Bill details** (Zomato style): Spaces total, GST 18%, dashed divider, Grand total; green “Pay now · 10% to lock the date ₹X”; “Balance before the event ₹Y”.
6. Trust note: advance adjusted in final bill; date confirmed once venue accepts.
7. **Sticky pay bar**: “₹advance / Total ₹X incl. GST” on left, “Pay & lock date” on right.

Validation: date, guests (within venue capacity), name, 10-digit phone required before pay.

---

## Placeholders to replace with real data
- Photo count `1 / 8`, `BESTSELLER` tag, hall description, “usually within a few hours” confirmation copy.
- Hero image is a screenshot crop – use the venue's real photos.
