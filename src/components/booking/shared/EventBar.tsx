"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, Drawer } from "@/components/ui";
import ThemedSelect from "@/components/ThemedSelect";
import DatePicker from "@/components/DatePicker";
import {
  bookingMealTimes,
  bookingTimeSlots,
  bookingFoodPreferences,
  formatClockTime,
} from "@/lib/data";
import {
  OTHER_LOCATION_ID,
  type LocationOption,
} from "@/lib/locations";
import { useDetectedLocation } from "@/lib/detectedLocation";
import {
  OTHER_OCCASION_ID,
  type OccasionOption,
} from "@/lib/occasions";
import { inr } from "@/lib/money";
import { formatEventDate } from "@/lib/bookingPricing";
import {
  PREF_BOTH,
  foodPreferenceForSplit,
  splitSummary,
  vegCount,
  type NonVegCount,
} from "@/lib/dietSplit";

type Lang = "en" | "hi";

/* ─── Veg / non-veg count box ────────────────────────────────────────────
 * Buffered numeric input for one side of the veg / non-veg split, so a guest
 * can clear the box and type freely (same pattern as the head-count field);
 * the committed value is clamped into 0..guests on blur.
 */
function SplitCountInput({
  value,
  max,
  onCommit,
  ariaLabel,
}: {
  value: number;
  max: number;
  onCommit: (n: number) => void;
  ariaLabel: string;
}) {
  // Buffer the keystrokes, but re-sync when the committed value changes
  // underneath us (slider, the other box, a head-count change). Adjusting
  // state during render — rather than in an effect — is React's own pattern
  // for this and avoids a second render pass.
  const [text, setText] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(String(value));
  }
  const commit = (raw: string) => {
    const n = Math.round(Number(raw.replace(/[^0-9]/g, "")));
    onCommit(Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : value);
  };
  return (
    <input
      type="number"
      inputMode="numeric"
      value={text}
      min={0}
      max={max}
      onChange={(e) => setText(e.target.value.replace(/[^0-9]/g, ""))}
      onBlur={() => commit(text)}
      aria-label={ariaLabel}
      className="h-7 w-12 shrink-0 rounded-full border border-cream bg-white text-center text-xs font-bold tabular-nums text-ink shadow-soft outline-none transition focus:border-maroon [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
    />
  );
}


/* ─── "Other" free-text field ─────────────────────────────────────────────
 * Replaces a select once the guest picks "Other" — a text box with a Change
 * pill that drops them back to the list.
 */
function OtherField({
  value,
  onChange,
  onReset,
  placeholder,
  changeLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  onReset: () => void;
  placeholder: string;
  changeLabel: string;
}) {
  return (
    <div className="relative mt-1.5">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-h-12 w-full rounded-control border border-maroon/40 bg-white py-2.5 pl-3.5 pr-[4.75rem] text-sm text-ink shadow-soft outline-none transition focus:border-maroon focus:shadow-card"
      />
      <button
        type="button"
        onClick={onReset}
        aria-label={changeLabel}
        className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center rounded-full border border-cream bg-cream/40 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-maroon transition hover:bg-cream active:scale-95"
      >
        {changeLabel}
      </button>
    </div>
  );
}

/** A brief field a "Before you continue" blocker can jump the guest to. */
export type EventField = "occasion" | "date" | "city" | "guests" | "meal";

/* ─── Event brief ─────────────────────────────────────────────────────────
 * Occasion / date / city / guests / serving time / food preference, editable on
 * every step of either booking wizard. Shared by /book and /book/stall so the
 * brief is gathered once, the same way, whichever plan the guest is on.
 */
export default function EventBar({
  lang,
  t,
  occasionId,
  setOccasionId,
  customOccasion,
  setCustomOccasion,
  occasionList,
  eventDate,
  setEventDate,
  mealTime,
  setMealTime,
  eventTime,
  setEventTime,
  foodPreference,
  setFoodPreference,
  nonVegGuests,
  setNonVegMix,
  cityId,
  setCityId,
  customCity,
  setCustomCity,
  locations,
  guests,
  setGuests,
  paxMin,
  paxMax,
  leadWarning,
  bookedDates,
  offDates,
  takenMeals,
  availabilityWarning = "",
  onCheckAvailability,
  minDaysAhead = 1,
  showGuests = true,
  mealRequired = false,
  flush = false,
  collapsible = false,
  collapseAt = "lg",
  embedded = false,
  chipSummary = false,
  dense = false,
  mini = false,
  focusRequest = null,
  showFood = true,
  mealLabel: mealFieldLabel,
}: {
  lang: Lang;
  t: (en: string, hi: string) => string;
  occasionId: string;
  setOccasionId: (v: string) => void;
  customOccasion: string;
  setCustomOccasion: (v: string) => void;
  occasionList: OccasionOption[];
  eventDate: string;
  setEventDate: (v: string) => void;
  mealTime: string;
  setMealTime: (v: string) => void;
  eventTime: string;
  setEventTime: (v: string) => void;
  foodPreference: string;
  setFoodPreference: (v: string) => void;
  /** Veg / non-veg guest split — how many of `guests` eat non-veg, ALREADY
   *  DERIVED by the parent via `resolveNonVeg` from the food preference plus
   *  the dialled-in mix. `null` = not declared, and nothing downstream gets
   *  diet-filtered. Read-only here. */
  nonVegGuests: NonVegCount;
  /** Writes the guest's dialled-in non-veg count (the "Both" mix). Editing the
   *  split always writes this AND `setFoodPreference` together, so the label
   *  and the counts are one decision rather than two states to reconcile. */
  setNonVegMix: (v: NonVegCount) => void;
  cityId: string;
  setCityId: (v: string) => void;
  customCity: string;
  setCustomCity: (v: string) => void;
  locations: LocationOption[];
  guests: number;
  setGuests: (v: number) => void;
  paxMin: number;
  paxMax: number;
  leadWarning: string;
  /** Days the chosen vendor can't take (YYYY-MM-DD) — painted red in the
   *  date picker, not pickable. */
  bookedDates?: string[];
  /** Days the vendor isn't taking orders — painted apart from booked ones. */
  offDates?: string[];
  /** Meal periods the chosen vendor already has booked on `eventDate`. */
  takenMeals?: string[];
  /** The vendor can't take this date / meal — shown under the date. */
  availabilityWarning?: string;
  /** Opens the chosen vendor's availability calendar (a link beside Date). */
  onCheckAvailability?: () => void;
  /** The date picker's floor in days — tomorrow by default; 0 opens today
   *  (a same-day Single Stall). Any longer lead is surfaced by `leadWarning`. */
  minDaysAhead?: number;
  /** The headcount is fixed and echoed in the order summary by the Confirm
   *  step, so the editable field is hidden there to avoid a redundant control. */
  showGuests?: boolean;
  /** The meal period must be picked (Single Stall: an order without one
   *  would hold the vendor's whole day). */
  mealRequired?: boolean;
  /** Drops the card's top margin so it can sit inside a grid whose gap already
   *  supplies the spacing (used when the event brief is reordered on mobile). */
  flush?: boolean;
  /** On mobile only, collapse to a one-line summary (all values shown inline)
   *  that expands on tap. Desktop always renders the full editable card. */
  collapsible?: boolean;
  /** Breakpoint above which the full editable card is always shown. `"lg"` (the
   *  default) collapses on phones + small tablets; `"sm"` collapses on phones
   *  only, leaving every larger view (tablet / desktop) exactly as-is. */
  collapseAt?: "sm" | "lg";
  /** Render bare (no card chrome) as one row of a shared summary card — the
   *  collapsed line gets a pencil affordance and expands to the full editor.
   *  Used by the combined mobile brief + package card on the builder steps. */
  embedded?: boolean;
  /** Phones: the collapsed line as an app-style chip — calendar icon, the
   *  "YOUR EVENT" label stacked over the summary, tinted card. Same content
   *  and the same tap-to-expand editor; used by the Single Stall flow. */
  chipSummary?: boolean;
  /** Desktop (lg+) only: a slim brief — no "YOUR EVENT" header row, tighter card
   *  padding and 36px controls (vs 48px), "Check availability" moved up beside
   *  the Date label. Phones and tablets are untouched. Used by Single Stall. */
  dense?: boolean;
  /** With `dense`: the slimmest brief, used by /book — desktop controls 30px,
   *  12px text, 9.5px labels and a tight card; phones get a slim one-line
   *  summary. Tablet keeps its card, a little tighter. */
  mini?: boolean;
  /** Bump `nonce` to expand the brief, scroll `field` into view and open its
   *  picker — how a tapped blocker takes the guest straight to the fix. */
  focusRequest?: { field: EventField; nonce: number } | null;
  /** Ask for the food preference and the veg / non-veg split. Off for a
   *  booking with no food on it (a vendor's service booked on its own). */
  showFood?: boolean;
  /** The meal-period field's label, already translated — "Meal" by default;
   *  a service booking calls it the event's session. */
  mealLabel?: string;
}) {
  // Trigger styling for the themed dropdowns — matches the other field boxes
  // (bordered, cream, shadowed) so the select reads as one of the inputs.
  const selectButtonClass =
    (mini ? "lg:h-[30px] lg:px-2.5 lg:text-[12.5px] lg:rounded-lg " : dense ? "lg:h-9 " : "") +
    "h-12 w-full rounded-control border border-cream bg-white px-3.5 text-sm shadow-soft outline-none transition focus:border-maroon focus:shadow-card";
  // Every field shares one fixed-height label line, so the controls below
  // line up across the row whether or not a label carries an action.
  const labelRowClass =
    "flex h-4 items-center justify-between gap-2" + (mini ? " lg:h-3" : "");
  const labelClass =
    "truncate text-xs font-bold uppercase tracking-[0.08em] text-ink/60" +
    (mini ? " lg:text-[9.5px]" : "");
  // Gap between a label line and its control.
  const ctrlGap = mini ? "mt-1.5 lg:mt-1" : "mt-1.5";
  // Field-box height for the non-select controls (date, guests, diet split).
  const boxH = mini ? " lg:h-[30px] lg:rounded-lg" : dense ? " lg:h-9" : "";

  // GPS "use my location" for the City field. autoDetect is off — the header
  // bar already runs the silent IP pre-fill, and detecting here persists to the
  // same shared store, so the header mirrors it (and the parent's location
  // listener folds the result back into `cityId`).
  const { status: geoStatus, detect: detectLocation } = useDetectedLocation(
    locations,
    { autoDetect: false },
  );
  const detecting = geoStatus === "detecting";
  const geoMessage =
    geoStatus === "denied"
      ? t(
          "Location permission blocked — pick your city below.",
          "लोकेशन की अनुमति नहीं मिली — नीचे अपना शहर चुनें।",
        )
      : geoStatus === "failed" || geoStatus === "unsupported"
        ? t(
            "Couldn't detect your location — pick your city below.",
            "आपकी लोकेशन नहीं मिल पाई — नीचे अपना शहर चुनें।",
          )
        : "";

  // Local editing buffer for the typed headcount, so a guest can clear the box
  // and type an explicit number without every keystroke snapping to the package
  // minimum. Re-synced whenever the committed value changes (slider / +/−).
  const [guestsText, setGuestsText] = useState(String(guests));
  useEffect(() => setGuestsText(String(guests)), [guests]);
  const clampGuests = (n: number) => Math.max(paxMin, Math.min(paxMax, n));
  // While typing we only push *in-range* values up to the parent, so a partial
  // entry like "2" (below the 150 minimum) isn't snapped up mid-keystroke — it's
  // held in the text buffer and only clamped into range when the field blurs.
  // An out-of-range count is never corrected silently: while typing the field
  // says what the range is, and if blur pulls the count back into range it says
  // what it was set to (announced via role="alert").
  const [guestsSnapNote, setGuestsSnapNote] = useState("");
  const guestsHintId = useId();
  const rangeLabel = `${inr.format(paxMin)}–${inr.format(paxMax)}`;
  const typedGuests = Math.round(Number(guestsText));
  const guestsOutOfRange =
    guestsText !== "" &&
    Number.isFinite(typedGuests) &&
    typedGuests > 0 &&
    (typedGuests < paxMin || typedGuests > paxMax);
  const guestsHint = guestsOutOfRange
    ? typedGuests < paxMin
      ? t(
          `Minimum ${inr.format(paxMin)} guests (${rangeLabel}).`,
          `कम से कम ${inr.format(paxMin)} मेहमान (${rangeLabel})।`,
        )
      : t(
          `Maximum ${inr.format(paxMax)} guests (${rangeLabel}).`,
          `अधिकतम ${inr.format(paxMax)} मेहमान (${rangeLabel})।`,
        )
    : guestsSnapNote;
  const commitGuestsText = (raw: string) => {
    // Keep digits only and drop any leading zero(s) so the field never shows a
    // stray "0" in front of the count (e.g. "0150" → "150", "0" → "0").
    const cleaned = raw.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "");
    setGuestsText(cleaned);
    setGuestsSnapNote("");
    const n = Math.round(Number(cleaned));
    if (Number.isFinite(n) && n >= paxMin && n <= paxMax) setGuests(n);
  };
  const blurGuests = () => {
    const n = Math.round(Number(guestsText.replace(/[^0-9]/g, "")));
    const next = !Number.isFinite(n) || n <= 0 ? guests : clampGuests(n);
    if (Number.isFinite(n) && n > 0 && next !== n) {
      const fmt = inr.format(next);
      setGuestsSnapNote(
        n < paxMin
          ? t(
              `Minimum ${fmt} guests — we've set ${fmt}.`,
              `कम से कम ${fmt} मेहमान — हमने ${fmt} कर दिया है।`,
            )
          : t(
              `Maximum ${fmt} guests — we've set ${fmt}.`,
              `अधिकतम ${fmt} मेहमान — हमने ${fmt} कर दिया है।`,
            ),
      );
    }
    setGuests(next);
    setGuestsText(String(next));
  };
  const stepGuests = (delta: number) => {
    setGuestsSnapNote("");
    setGuests(clampGuests(guests + delta));
  };

  // `nonVegGuests` arrives already derived from the preference + the guest's
  // dialled-in mix (see `resolveNonVeg`) — a split edit writes both halves of
  // the source state at once: the mix, and the preference it derives to.
  const commitNonVeg = (nv: number) => {
    const clamped = Math.max(0, Math.min(guests, Math.round(nv)));
    setNonVegMix(clamped);
    setFoodPreference(foodPreferenceForSplit(clamped, guests));
  };
  const vegGuests = vegCount(nonVegGuests, guests);
  const splitSet = nonVegGuests !== null;
  const vegPct = guests > 0 ? Math.round((vegGuests / guests) * 100) : 0;

  // Collapsed one-line summary (mobile only) — every set value is shown inline
  // so the guest sees their whole event brief without expanding the card.
  const [open, setOpen] = useState(false);
  // The chip summary edits in a bottom-sheet popup on phones rather than
  // expanding in place; tablet and up keep the full inline card.
  const popup = chipSummary && collapsible && !embedded && collapseAt === "sm";
  // A new focus request expands the collapsed brief during render, so the
  // effect below finds the field already laid out. In popup mode only phones
  // open the sheet — wider screens already show the fields inline.
  const [seenFocus, setSeenFocus] = useState(0);
  if (focusRequest && focusRequest.nonce !== seenFocus) {
    setSeenFocus(focusRequest.nonce);
    setOpen(!popup || window.matchMedia("(max-width: 639px)").matches);
  }
  const rootRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusRequest) return;
    const box = (sheetRef.current ?? rootRef.current)?.querySelector<HTMLElement>(
      `[data-event-field="${focusRequest.field}"]`,
    );
    if (!box) return;
    box.scrollIntoView({ behavior: "smooth", block: "center" });
    // The control sits under the label row (which can carry its own action,
    // like City's "Locate"), so search from the field's second child.
    const sel = focusRequest.field === "guests" ? "input" : "button, input";
    const wrap = box.querySelector<HTMLElement>(":scope > :nth-child(2)");
    const control = wrap?.matches(sel)
      ? wrap
      : wrap?.querySelector<HTMLElement>(sel);
    // Open the picker once the scroll settles — the date popup dismisses
    // itself while its trigger is still off-screen.
    const id = window.setTimeout(() => {
      control?.focus({ preventScroll: true });
      if (control instanceof HTMLButtonElement) control.click();
    }, 450);
    return () => window.clearTimeout(id);
  }, [focusRequest]);
  const occasionName =
    occasionId === OTHER_OCCASION_ID
      ? customOccasion.trim()
      : (occasionList.find((x) => x.id === occasionId) &&
          (lang === "hi"
            ? occasionList.find((x) => x.id === occasionId)!.nameHi
            : occasionList.find((x) => x.id === occasionId)!.name)) || "";
  const cityName =
    cityId === OTHER_LOCATION_ID
      ? customCity.trim()
      : (locations.find((x) => x.id === cityId) &&
          (lang === "hi"
            ? locations.find((x) => x.id === cityId)!.nameHi
            : locations.find((x) => x.id === cityId)!.name)) || "";
  const dateName = eventDate ? formatEventDate(eventDate) : "";
  // Serving time for the collapsed summary — the meal's localized name plus the
  // clock slot (the stored `mealTime` id is English, so we look up its label).
  const mealObj = bookingMealTimes.find((m) => m.id === mealTime);
  const mealLabel = mealObj ? (lang === "hi" ? mealObj.nameHi : mealObj.name) : "";
  const servingName = [mealLabel, formatClockTime(eventTime)]
    .filter(Boolean)
    .join(" · ");
  // Food preference for the collapsed summary — the stored value is the English
  // label, so map it to the Hindi one for the HI locale.
  const foodObj = bookingFoodPreferences.find((f) => f.value === foodPreference);
  // "Both" alone says little — carry the actual plate mix into the summary.
  const splitText =
    foodPreference === PREF_BOTH ? splitSummary(nonVegGuests, guests, t) : "";
  const foodName = foodObj && showFood
    ? (lang === "hi" ? foodObj.nameHi : foodObj.value) +
      (splitText ? ` (${splitText})` : "")
    : "";
  const summaryParts = [
    occasionName,
    dateName,
    servingName,
    foodName,
    cityName,
    showGuests ? `${guests} ${t("guests", "मेहमान")}` : "",
  ].filter(Boolean);
  const summaryLine =
    summaryParts.length > 0
      ? summaryParts.join(" · ")
      : t("Add your event details", "अपने इवेंट की जानकारी जोड़ें");

  // The must-have fields still empty. The chip flow (Single Stall) calls them
  // out — a red chip naming what to add, and each field flagged in the editor —
  // so a missing occasion / date / city is seen before Continue, not after.
  type Missing = { field: EventField; label: string };
  const missingCandidates: (Missing | null)[] = [
    occasionId === "" ||
    (occasionId === OTHER_OCCASION_ID && customOccasion.trim() === "")
      ? { field: "occasion", label: t("occasion", "अवसर") }
      : null,
    eventDate === "" ? { field: "date", label: t("date", "तारीख") } : null,
    cityId === "" || (cityId === OTHER_LOCATION_ID && customCity.trim() === "")
      ? { field: "city", label: t("city", "शहर") }
      : null,
  ];
  const missing: Missing[] = chipSummary
    ? missingCandidates.filter((m): m is Missing => m !== null)
    : [];
  const isMissing = (f: EventField) => missing.some((m) => m.field === f);
  /** A field label, turned red with a "Required" note while it's empty. */
  const fieldLabel = (f: EventField, text: string) => (
    <span className={labelClass + (isMissing(f) ? " !text-maroon" : "")}>
      {text}
      {isMissing(f) && (
        <span className="ml-1.5 normal-case tracking-normal">
          · {t("Required", "ज़रूरी")}
        </span>
      )}
    </span>
  );
  const missingSelectClass = selectButtonClass.replace("border-cream", "border-maroon");

  // The editable fields — inline in the card, or (phones, Single Stall) in a
  // bottom-sheet popup opened from the summary chip.
  const renderFields = (className: string) => (
    <div className={className}>
        <label className="block min-w-0" data-event-field="occasion">
          <span className={labelRowClass}>
            {fieldLabel("occasion", t("Occasion", "अवसर"))}
          </span>
          {occasionId === OTHER_OCCASION_ID ? (
            <OtherField
              value={customOccasion}
              onChange={setCustomOccasion}
              onReset={() => {
                setOccasionId("");
                setCustomOccasion("");
              }}
              placeholder={t("Type your occasion", "अपना अवसर लिखें")}
              changeLabel={t("Change", "बदलें")}
            />
          ) : (
            <ThemedSelect
              value={occasionId}
              onChange={setOccasionId}
              ariaLabel={t("Occasion", "अवसर")}
              placeholder={t("Choose occasion", "अवसर चुनें")}
              className={ctrlGap}
              buttonClassName={isMissing("occasion") ? missingSelectClass : selectButtonClass}
              options={[
                ...occasionList.map((o) => ({
                  value: o.id,
                  label: lang === "hi" ? o.nameHi : o.name,
                })),
                { value: OTHER_OCCASION_ID, label: t("Other", "अन्य") },
              ]}
            />
          )}
        </label>

        <div className="block min-w-0" data-event-field="date">
          <span className={labelRowClass}>
            {fieldLabel("date", t("Date", "तारीख"))}
            {dense && onCheckAvailability && (
              <button
                type="button"
                onClick={onCheckAvailability}
                aria-label={t("Check availability", "उपलब्धता देखें")}
                title={t("Check availability", "उपलब्धता देखें")}
                className="hidden shrink-0 rounded-full text-maroon transition hover:bg-cream/60 lg:inline-flex"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
                  <path d="M3 9.5h18M8 2.5v4M16 2.5v4M9 15l2 2 4-4" />
                </svg>
              </button>
            )}
          </span>
          {/* Branded calendar (same on-brand popup as the Hero booking bar).
              The floor is tomorrow, or today for a same-day stall
              (`minDaysAhead`) — any longer lead-time shortfall is surfaced
              softly by `leadWarning` below. */}
          <DatePicker
            className={
              ctrlGap + " h-12 w-full rounded-control border bg-white shadow-soft transition focus-within:shadow-card" +
              boxH + " " +
              (leadWarning || availabilityWarning || isMissing("date") ? "border-maroon" : "border-cream focus-within:border-maroon")
            }
            buttonClassName={
              "h-12 w-full px-3.5 pr-11 text-sm" +
              (mini ? " lg:h-[28px] lg:pl-2.5 lg:pr-8 lg:text-[12.5px]" : dense ? " lg:h-9" : "")
            }
            iconClassName={mini ? "right-3.5 lg:right-2.5" : "right-3.5"}
            placeholder={t("Pick a date", "तारीख चुनें")}
            ariaLabel={t("Event date", "इवेंट की तारीख")}
            direction="down"
            align="left"
            minDaysAhead={minDaysAhead}
            bookedDates={bookedDates}
            offDates={offDates}
            valueIso={eventDate}
            onChange={(d) => {
              const y = d.getFullYear();
              const m = String(d.getMonth() + 1).padStart(2, "0");
              const day = String(d.getDate()).padStart(2, "0");
              setEventDate(`${y}-${m}-${day}`);
            }}
          />
          {leadWarning && (
            <span className="mt-1.5 flex items-start gap-1.5 text-xs text-maroon">
              <span aria-hidden="true">★</span>
              <span>{leadWarning}</span>
            </span>
          )}
          {onCheckAvailability && (
            <button
              type="button"
              onClick={onCheckAvailability}
              className={
                "mt-1 inline-flex min-h-[28px] items-center gap-1 text-[11px] font-bold text-maroon underline-offset-2 hover:underline" +
                (dense ? " lg:hidden" : "")
              }
            >
              {t("Check availability", "उपलब्धता देखें")}
            </button>
          )}
          {availabilityWarning && (
            <span role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-maroon">
              <span aria-hidden="true">★</span>
              <span>{availabilityWarning}</span>
            </span>
          )}
        </div>

        <div className="block min-w-0" data-event-field="city">
          <span className={labelRowClass}>
            {fieldLabel("city", t("City", "शहर"))}
            <button
              type="button"
              onClick={() => void detectLocation()}
              disabled={detecting}
              aria-label={t("Use my location", "मेरी लोकेशन")}
              title={t("Use my location", "मेरी लोकेशन")}
              className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.06em] text-maroon transition hover:underline disabled:opacity-60"
            >
              <svg
                viewBox="0 0 24 24"
                className={"h-3.5 w-3.5 " + (detecting ? "animate-spin" : "")}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
              {t("Locate", "लोकेट")}
            </button>
          </span>
          {cityId === OTHER_LOCATION_ID ? (
            <OtherField
              value={customCity}
              onChange={setCustomCity}
              onReset={() => {
                setCityId("");
                setCustomCity("");
              }}
              placeholder={t("Type your city or state", "अपना शहर या राज्य लिखें")}
              changeLabel={t("Change", "बदलें")}
            />
          ) : (
            <ThemedSelect
              value={cityId}
              onChange={setCityId}
              ariaLabel={t("City / Location", "शहर / लोकेशन")}
              placeholder={t("Choose city", "शहर चुनें")}
              className={ctrlGap}
              buttonClassName={isMissing("city") ? missingSelectClass : selectButtonClass}
              options={[
                ...locations.map((c) => ({
                  value: c.id,
                  label: lang === "hi" ? c.nameHi : c.name,
                })),
                { value: OTHER_LOCATION_ID, label: t("Other", "अन्य") },
              ]}
            />
          )}
          {geoMessage && (
            <span className="mt-1.5 block text-[11px] text-maroon/80">
              {geoMessage}
            </span>
          )}
        </div>

        {showGuests && (
          <div className="block min-w-0" data-event-field="guests">
            <span className={labelRowClass}>
              <span className={labelClass}>{t("Guests", "मेहमान")}</span>
              <span className="shrink-0 text-[10px] tabular-nums text-ink/40">
                {inr.format(paxMin)}–{inr.format(paxMax)}
              </span>
            </span>
            {/* Inline stepper in a field-height box: − [count] + */}
            <div className={ctrlGap + " flex h-12 items-center justify-between gap-1 rounded-control border border-cream bg-white px-1.5 shadow-soft transition focus-within:border-maroon focus-within:shadow-card" + boxH + (mini ? " lg:px-1" : "")}>
              <button
                type="button"
                onClick={() => stepGuests(-10)}
                disabled={guests <= paxMin}
                aria-label={t("Decrease guests", "मेहमान घटाएं")}
                className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg leading-none text-maroon transition hover:bg-cream/40 active:scale-95 disabled:opacity-30" + (mini ? " lg:h-6 lg:w-6 lg:text-base" : "")}
              >
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                value={guestsText}
                min={paxMin}
                max={paxMax}
                onChange={(e) => commitGuestsText(e.target.value)}
                onBlur={blurGuests}
                aria-label={t("Number of guests", "मेहमानों की संख्या")}
                aria-invalid={guestsOutOfRange || undefined}
                aria-describedby={guestsHint ? guestsHintId : undefined}
                className={"h-full w-full min-w-0 bg-transparent text-center text-sm font-bold tabular-nums" + (mini ? " lg:text-[12.5px]" : "") + " text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"}
              />
              <button
                type="button"
                onClick={() => stepGuests(10)}
                disabled={guests >= paxMax}
                aria-label={t("Increase guests", "मेहमान बढ़ाएं")}
                className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg leading-none text-maroon transition hover:bg-cream/40 active:scale-95 disabled:opacity-30" + (mini ? " lg:h-6 lg:w-6 lg:text-base" : "")}
              >
                +
              </button>
            </div>
            <p
              id={guestsHintId}
              role="alert"
              aria-live="assertive"
              className={guestsHint ? "mt-1.5 text-xs font-medium text-maroon" : "sr-only"}
            >
              {guestsHint}
            </p>
          </div>
        )}

        {/* Veg / non-veg split of the head-count — menus and stall rosters
            filter STRICTLY off it. Undeclared, three chips set the preference;
            once set, the veg count, a cream(veg) / red(non-veg) slider and the
            non-veg count tune the exact mix — all inside one field-height box
            so it lines up with the rest of the row. */}
        {showGuests && showFood && (
          <div className="block min-w-0">
            <span className={labelRowClass}>
              <span className={labelClass}>
                {t("Who eats what?", "कौन क्या खाएगा?")}
              </span>
              {splitSet && (
                <button
                  type="button"
                  onClick={() => {
                    setFoodPreference("");
                    setNonVegMix(null);
                  }}
                  className="shrink-0 text-[10px] font-bold uppercase tracking-[0.06em] text-ink/50 transition hover:text-maroon hover:underline"
                >
                  {t("Clear", "हटाएं")}
                </button>
              )}
            </span>
            <div className={ctrlGap + " flex h-12 items-center gap-1.5 rounded-control border border-cream bg-white px-2 shadow-soft" + boxH + (mini ? " lg:gap-1 lg:px-1" : "")}>
              {!splitSet ? (
                bookingFoodPreferences.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setFoodPreference(f.value)}
                    className={"min-w-0 flex-1 whitespace-nowrap rounded-full border border-cream bg-white px-1.5 py-1.5 text-xs font-bold text-maroon transition hover:bg-cream/40 active:scale-95" + (mini ? " lg:px-1 lg:py-0.5 lg:text-[10px]" : "")}
                  >
                    {lang === "hi" ? f.nameHi : f.value}
                  </button>
                ))
              ) : (
                <>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm border border-maroon/40 bg-cream"
                    title={t("Veg", "वेज")}
                    aria-hidden="true"
                  />
                  <SplitCountInput
                    value={vegGuests}
                    max={guests}
                    onCommit={(n) => commitNonVeg(guests - n)}
                    ariaLabel={t("Vegetarian guests", "शाकाहारी मेहमान")}
                  />
                  <input
                    type="range"
                    min={0}
                    max={guests}
                    step={1}
                    value={vegGuests}
                    onChange={(e) => commitNonVeg(guests - Number(e.target.value))}
                    aria-label={t("Vegetarian guests", "शाकाहारी मेहमान")}
                    aria-valuetext={`${vegGuests} ${t("veg", "वेज")}, ${guests - vegGuests} ${t("non-veg", "नॉन-वेज")}`}
                    style={{
                      // Track = the plate itself: cream share eats veg, red
                      // share eats non-veg. Both stops are brand hexes.
                      background: `linear-gradient(to right, #f0d09e 0%, #f0d09e ${vegPct}%, #b92025 ${vegPct}%, #b92025 100%)`,
                    }}
                    className="h-2 min-w-0 flex-1 cursor-pointer appearance-none rounded-full outline-none [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-maroon [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-maroon [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-soft"
                  />
                  <SplitCountInput
                    value={guests - vegGuests}
                    max={guests}
                    onCommit={commitNonVeg}
                    ariaLabel={t("Non-veg guests", "मांसाहारी मेहमान")}
                  />
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm bg-maroon"
                    title={t("Non-veg", "नॉन-वेज")}
                    aria-hidden="true"
                  />
                </>
              )}
            </div>
          </div>
        )}

        {/* Serving time — the meal period plus a clock slot within it.
            Optional unless `mealRequired`; when set it rides onto the order,
            invoice ("Serving time") and admin/My-Bookings via `servingTimeLabel`. */}
        <div className="block min-w-0" data-event-field="meal">
          <span className={labelRowClass}>
            <span className={labelClass}>{mealFieldLabel ?? t("Meal", "भोजन")}</span>
          </span>
          <ThemedSelect
            value={mealTime}
            onChange={(v) => {
              setMealTime(v);
              // Clock slots are scoped to the meal, so drop a slot that no
              // longer falls within the newly chosen period.
              if (!(bookingTimeSlots[v] ?? []).includes(eventTime))
                setEventTime("");
            }}
            ariaLabel={t("Meal period", "भोजन अवधि")}
            placeholder={
              mealRequired
                ? t("Choose a meal", "भोजन चुनें")
                : t("Optional", "वैकल्पिक")
            }
            className={ctrlGap}
            buttonClassName={selectButtonClass}
            options={bookingMealTimes.map((m) => ({
              value: m.id,
              label:
                (lang === "hi" ? m.nameHi : m.name) +
                (takenMeals?.some((x) => x.toLowerCase() === m.id.toLowerCase())
                  ? ` · ${t("booked", "बुक")}`
                  : ""),
            }))}
          />
        </div>

        <div className="block min-w-0">
          <span className={labelRowClass}>
            <span className={labelClass}>{t("Time", "समय")}</span>
          </span>
          {/* Time slot within the chosen meal — enabled once a meal is picked. */}
          <ThemedSelect
            value={eventTime}
            onChange={setEventTime}
            disabled={!mealTime}
            ariaLabel={t("Time slot", "समय स्लॉट")}
            placeholder={
              mealTime
                ? t("Pick a time", "समय चुनें")
                : t("After meal", "भोजन के बाद")
            }
            className={ctrlGap}
            buttonClassName={selectButtonClass}
            options={(bookingTimeSlots[mealTime] ?? []).map((hhmm) => ({
              value: hhmm,
              label: formatClockTime(hhmm),
            }))}
          />
        </div>

        {/* Food preference — Pure Veg / Non-veg / Both. Optional; rides onto the
            order, invoice ("Food preference") and admin / My-Bookings. */}
        {showFood && (
        <div className="block min-w-0">
          <span className={labelRowClass}>
            <span className={labelClass}>{t("Food", "खाना")}</span>
          </span>
          <ThemedSelect
            value={foodPreference}
            onChange={setFoodPreference}
            ariaLabel={t("Food preference", "खाने की पसंद")}
            placeholder={t("Optional", "वैकल्पिक")}
            className={ctrlGap}
            buttonClassName={selectButtonClass}
            options={bookingFoodPreferences.map((f) => ({
              value: f.value,
              label: lang === "hi" ? f.nameHi : f.value,
            }))}
          />
        </div>
        )}
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={
        embedded
          ? "relative"
          : (chipSummary
              ? "relative rounded-2xl border bg-white px-3 py-2 sm:rounded-[1.5rem] sm:border-cream sm:p-6 sm:shadow-card " +
                (missing.length > 0 ? "border-maroon shadow-soft " : "border-cream ") +
                (mini
                  ? "sm:rounded-2xl sm:p-4 lg:rounded-xl lg:px-3 lg:py-2 lg:shadow-none "
                  : dense ? "lg:rounded-2xl lg:p-3 lg:shadow-soft " : "")
              : (mini
                  ? "relative rounded-xl border border-cream bg-white px-3 py-2 shadow-soft sm:rounded-2xl sm:p-4 lg:rounded-xl lg:px-3 lg:py-2 lg:shadow-none "
                  : "relative rounded-[1.5rem] border border-cream bg-white p-4 shadow-card sm:p-6 " +
                    (dense ? "lg:rounded-2xl lg:p-3 lg:shadow-soft " : ""))) +
            (flush
              ? ""
              : chipSummary
                ? mini
                  ? "mt-2 sm:mt-4 lg:mt-1.5"
                  : "mt-2.5 sm:mt-7" + (dense ? " lg:mt-2" : "")
                : mini
                  ? "mt-2 sm:mt-4 lg:mt-1.5"
                  : "mt-5 sm:mt-7" + (dense ? " lg:mt-2" : ""))
      }
    >
      {Boolean(leadWarning || availabilityWarning) && !embedded && (
        <span
          className="absolute inset-y-0 left-0 w-1 rounded-l-[1.5rem] bg-maroon"
          aria-hidden="true"
        />
      )}
      {/* Mobile collapsed summary — the whole brief on one tappable line; hidden
          on desktop, where the full card is always shown. Embedded rows keep it
          at every width and swap the chevron for a pencil edit cue. */}
      {(collapsible || embedded) && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup={popup ? "dialog" : undefined}
          className={
            "flex w-full items-center justify-between gap-3 text-left " +
            (embedded ? "" : collapseAt === "sm" ? "sm:hidden" : "lg:hidden")
          }
        >
          {chipSummary && !embedded ? (
            <span className="flex min-w-0 items-center gap-3">
              <span
                className={
                  "grid h-8 w-8 shrink-0 place-items-center " +
                  (missing.length > 0 ? "rounded-lg bg-cream/60 text-maroon" : "text-ink/55")
                }
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
                  <path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
                </svg>
              </span>
              <span className="min-w-0">
                <span
                  className={
                    "eyebrow block text-[10px] font-bold " +
                    (missing.length > 0 ? "text-maroon" : "text-ink/50")
                  }
                >
                  {missing.length > 0
                    ? t("COMPLETE YOUR EVENT", "इवेंट पूरा करें")
                    : t("YOUR EVENT", "आपका इवेंट")}
                </span>
                <span className="line-clamp-2 text-[13px] font-medium leading-snug text-ink">
                  {missing.length > 0 ? (
                    <>
                      <span className="font-semibold text-maroon">
                        {t("Add ", "जोड़ें: ")}
                        {missing.map((m) => m.label).join(", ")}
                      </span>
                      {summaryParts.length > 0 && (
                        <span className="text-ink/60"> · {summaryParts.join(" · ")}</span>
                      )}
                    </>
                  ) : (
                    summaryLine
                  )}
                </span>
              </span>
            </span>
          ) : (
            <span className="flex min-w-0 items-baseline gap-2">
              <span className={"eyebrow shrink-0 font-bold text-maroon " + (mini ? "text-[9px]" : "text-[10px]")}>
                {t("YOUR EVENT", "आपका इवेंट")}
              </span>
              <span className={"min-w-0 text-ink/70 line-clamp-2 sm:line-clamp-none break-words " + (mini ? "text-[11px] line-clamp-1!" : "text-xs")}>
                {summaryLine}
              </span>
            </span>
          )}
          {embedded ? (
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0 text-maroon"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
            </svg>
          ) : missing.length > 0 && chipSummary ? (
            <span className="shrink-0 rounded-full bg-maroon px-3 py-1 text-[11px] font-semibold text-white">
              {t("Add", "जोड़ें")}
            </span>
          ) : (
            <svg
              viewBox="0 0 24 24"
              className={
                "h-4 w-4 shrink-0 text-maroon transition-transform " +
                (open && !popup ? "rotate-180" : "")
              }
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          )}
        </button>
      )}
      <div
        className={
          "flex items-baseline gap-3 " +
          (embedded
            ? "hidden"
            : collapsible
              ? collapseAt === "sm"
                ? "hidden sm:flex"
                : "hidden lg:flex"
              : "") +
          (dense ? " lg:hidden" : "")
        }
      >
        <p className="eyebrow shrink-0 text-[10px] font-bold text-maroon sm:text-xs">
          {t("YOUR EVENT", "आपका इवेंट")}
        </p>
        <span className="h-px flex-1 self-center bg-cream" aria-hidden="true" />
        <p className="shrink-0 text-caption text-ink/50">
          {t("Editable anytime", "कभी भी बदलें")}
        </p>
      </div>
      {renderFields(
          "mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:gap-3 " +
          (mini ? "sm:mt-3 sm:gap-3 lg:mt-0 lg:gap-2 xl:gap-1.5 " : dense ? "lg:mt-0 lg:gap-2.5 xl:gap-2 " : "") +
          // Wide screens: every field is a label line over a 48px control, so
          // the boxes share a baseline and a height. With guests that's eight
          // fields — two rows of four, because one row of eight cut values to
          // "Pure V…" / "Choose …" / "After m…". Without guests, two rows of 3.
          (showGuests ? "lg:grid-cols-4 " : "lg:grid-cols-3 ") +
          (embedded
            ? open
              ? ""
              : "hidden"
            : collapsible && (popup || !open)
              ? collapseAt === "sm"
                ? "hidden sm:grid"
                : "hidden lg:grid"
              : "")
      )}
      {popup &&
        open &&
        createPortal(
          <div className="sm:hidden">
            <Drawer
              open
              onClose={() => setOpen(false)}
              title={t("Your event", "आपका इवेंट")}
            >
              <div ref={sheetRef}>
                {renderFields("grid gap-3")}
                <Button
                  fullWidth
                  className="mt-5"
                  onClick={() => setOpen(false)}
                >
                  {t("Done", "हो गया")}
                </Button>
              </div>
            </Drawer>
          </div>,
          document.body,
        )}
    </div>
  );
}
