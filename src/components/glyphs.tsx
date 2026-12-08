import type { ReactNode } from "react";

/**
 * Brand line-icon set (1.6 stroke, currentColor) shared by the tile rows and by
 * every place that used to show a multicolour emoji. Bhojpatra shows NO colour
 * emoji anywhere: data that carries an `icon` stores one of these keys, and
 * {@link LineIcon} maps any legacy emoji (e.g. vendor-entered values still in
 * the database) onto the nearest key so a raw emoji never reaches the screen.
 *
 * No "use client": pure SVG, safe in server and client components.
 */
export type TileIcon =
  | "rings" | "house" | "briefcase" | "people" | "lotus"
  | "cloche" | "bowl" | "gift" | "cart" | "cupcake"
  | "hall" | "lawn" | "resort" | "columns" | "fort"
  | "chef" | "cutlery" | "glass" | "cake" | "nuts" | "mithai" | "store" | "award" | "grid" | "sprout" | "heart" | "flame" | "dosa" | "nogluten" | "nosugar"
  | "dome" | "leaf" | "noodles" | "gem" | "sliders"
  | "alert" | "camera" | "image" | "lock" | "search" | "tag" | "pin" | "eye" | "shield" | "headset"
  | "doc" | "idcard" | "bank" | "phone" | "chart" | "bell" | "calendar" | "wallet" | "megaphone" | "target"
  | "star" | "cup" | "upload" | "download" | "trash" | "folder" | "plus" | "check" | "scale" | "sparkle"
  | "diya" | "crown" | "speaker" | "chat" | "bulb";

const GLYPHS: Record<TileIcon, ReactNode> = {
  rings: (
    <>
      <circle cx="9" cy="15" r="5" />
      <circle cx="15" cy="15" r="5" />
      <path d="M7.5 6.5 9 4h6l1.5 2.5L12 9Z" />
    </>
  ),
  house: <path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20" />,
  briefcase: (
    <>
      <rect x="3.5" y="7" width="17" height="12.5" rx="2" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12.5h17M10.5 12.5v2h3v-2" />
    </>
  ),
  people: (
    <>
      <circle cx="12" cy="7.5" r="2.8" />
      <circle cx="5.8" cy="9.5" r="2.2" />
      <circle cx="18.2" cy="9.5" r="2.2" />
      <path d="M7.2 19.5a4.8 4.8 0 0 1 9.6 0M2.5 18.5a3.6 3.6 0 0 1 4.3-3.5M21.5 18.5a3.6 3.6 0 0 0-4.3-3.5" />
    </>
  ),
  lotus: <path d="M12 19c-3-2-4.5-5-4.5-8.5C9.5 11.5 11 13 12 15c1-2 2.5-3.5 4.5-4.5 0 3.5-1.5 6.5-4.5 8.5ZM12 15c-.8-3.5-.4-6.8 0-9.5.4 2.7.8 6 0 9.5ZM7.5 12.5C5.3 12 3.6 12.3 2.5 13c1 3.5 4.5 6 9.5 6M16.5 12.5c2.2-.5 3.9-.2 5 .5-1 3.5-4.5 6-9.5 6" />,
  cloche: <path d="M3 17.5h18M4.5 17.5a7.5 7.5 0 0 1 15 0M12 10V8M10.5 8h3M4 20h16" />,
  bowl: <path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0ZM8 20h8M9 8c0-1.5 1.5-1.5 1.5-3M12.5 8c0-1.5 1.5-1.5 1.5-3" />,
  gift: (
    <>
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v8h14v-8M12 8v12M12 8c-1-3-5-4-5-1.5S10 8 12 8Zm0 0c1-3 5-4 5-1.5S14 8 12 8Z" />
    </>
  ),
  cart: (
    <>
      <path d="M3 5h2.5l2 9.5h10l2-7H7" />
      <path d="M6 3.5h12" />
      <circle cx="9" cy="18.5" r="1.6" />
      <circle cx="16" cy="18.5" r="1.6" />
    </>
  ),
  cupcake: <path d="M6 12h12l-1.5 8h-9ZM5.5 12a3 3 0 0 1 1.5-5.5A5 5 0 0 1 17 6.5a3 3 0 0 1 1.5 5.5M12 4.5V3M10 12l.5 8M14 12l-.5 8" />,
  hall: <path d="M3 20.5h18M4.5 20.5V9.5L12 4l7.5 5.5v11M9.5 20.5v-6h5v6M7 12h1.5M15.5 12H17" />,
  lawn: <path d="M3 20h18M12 20v-5M12 15c-3.5 0-5.5-2.2-5.5-5S9 4 12 4s5.5 3 5.5 6-2 5-5.5 5ZM4 20l1-3M20 20l-1-3" />,
  resort: <path d="M12 20V9M12 9C10 6 6.5 5.5 4 7c2.7.2 5.3 1 8 2Zm0 0c2-3 5.5-3.5 8-2-2.7.2-5.3 1-8 2Zm0 0c-1.5-2.5-1-5 .5-6.5.5 2.2.2 4.4-.5 6.5ZM3 20.5h18" />,
  columns: <path d="M3 20.5h18M4 9h16M12 3.5 4 9M12 3.5 20 9M6.5 9v9M10 9v9M14 9v9M17.5 9v9M4.5 18h15" />,
  fort: <path d="M3 20.5h18M4 20.5V9h3v2h2.5V9h5v2H17V9h3v11.5M10 20.5v-4.5a2 2 0 0 1 4 0v4.5M4 9V6.5M20 9V6.5" />,
  chef: <path d="M7 14.5V20h10v-5.5M7 14.5A3.8 3.8 0 0 1 6.2 7a5 5 0 0 1 11.6 0 3.8 3.8 0 0 1-.8 7.5ZM7 17h10" />,
  cutlery: <path d="M7 3.5v4.5a2 2 0 0 0 4 0V3.5M9 3.5V20.5M16.5 20.5V3.5c-2 1-3 3.5-3 6.5 0 1.5.8 2.5 3 2.5" />,
  glass: <path d="M6.5 7h11l-1.5 13.5h-8ZM6.8 10.5h10.4M14 7l1.5-4h2.5" />,
  cake: <path d="M4 20.5h16M5 20.5v-6.5h14v6.5M7 14v-3.5h10V14M5 17c1.2 1 2.3 1 3.5 0s2.3-1 3.5 0 2.3 1 3.5 0 2.3-1 3.5 0M12 10.5V8M12 6.5c-.7-.8-.7-1.7 0-3 .7 1.3.7 2.2 0 3Z" />,
  nuts: <path d="M12 20c-3.5 0-5-2.5-5-5.5 0-2.5 2-4 5-4s5 1.5 5 4c0 3-1.5 5.5-5 5.5ZM12 10.5V8M9 8c-2.5 0-4-1.5-4.5-4 2.5 0 4 1.5 4.5 4Zm6 0c2.5 0 4-1.5 4.5-4-2.5 0-4 1.5-4.5 4Z" />,
  mithai: (
    <>
      <circle cx="8" cy="15.5" r="3.3" />
      <circle cx="16" cy="15.5" r="3.3" />
      <circle cx="12" cy="9" r="3.3" />
      <path d="M3 20.5h18" />
    </>
  ),
  store: <path d="M4 10v10.5h16V10M3 10l1.5-5.5h15L21 10c0 1.4-1.1 2.5-2.5 2.5S16 11.4 16 10c0 1.4-1.1 2.5-2.5 2.5h-3C9.1 12.5 8 11.4 8 10c0 1.4-1.1 2.5-2.5 2.5S3 11.4 3 10ZM10 20.5v-4.5h4v4.5" />,
  sprout: <path d="M12 20.5V11M12 11c0-3.5-2.5-6-7-6 0 4 2.8 6 7 6Zm0 0c0-3 2-5.5 6.5-5.5 0 3.8-2.5 5.5-6.5 5.5ZM7 20.5h10" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10C19.5 15.4 12 20 12 20ZM6.5 12.5h3l1.3-2.5 2 4.5 1.4-2h3.3" />,
  flame: <path d="M12 21c-3.6 0-6-2.4-6-5.8 0-3.6 3-5.4 3.6-9.2 2.5 1.6 3.4 4 3.2 6 1-.6 1.7-1.7 1.8-3 1.9 1.6 3.4 3.8 3.4 6.4 0 3.3-2.4 5.6-6 5.6ZM10 18.5c0-1.6 1-2.4 2-3.7 1 1.3 2 2.1 2 3.7" />,
  dosa: <path d="M3.5 15.5 16 5a3.5 3.5 0 0 1 4.5 5.3L8.5 21a3.5 3.5 0 0 1-5-5.5ZM11 9.2l3.8 4.3M7.5 12.2l3.8 4.3" />,
  nogluten: <path d="M12 20.5V8M12 11c-2.2 0-3.5-1.4-3.5-3.5C10.7 7.5 12 9 12 11Zm0 0c2.2 0 3.5-1.4 3.5-3.5-2.2 0-3.5 1.5-3.5 3.5Zm0 4c-2.2 0-3.5-1.4-3.5-3.5 2.2 0 3.5 1.5 3.5 3.5Zm0 0c2.2 0 3.5-1.4 3.5-3.5-2.2 0-3.5 1.5-3.5 3.5ZM12 8c-.8-1.3-.8-2.7 0-4.5.8 1.8.8 3.2 0 4.5ZM4.5 4.5l15 15" />,
  nosugar: (
    <>
      <rect x="5" y="9" width="7" height="7" rx="1" />
      <rect x="11" y="5" width="7" height="7" rx="1" />
      <path d="M4 4l16 16" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="M8.5 13.3 7 21l5-2.5 5 2.5-1.5-7.7M12 6.5l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2Z" />
    </>
  ),
  dome: <path d="M3 20.5h18M6 20.5V12h12v8.5M6 12c0-3.6 2.7-6.3 6-7 3.3.7 6 3.4 6 7M12 5V3M10 20.5v-4a2 2 0 0 1 4 0v4M3.5 20.5V14h2.5M18 14h2.5v6.5" />,
  leaf: <path d="M5 19C5 10 10 5 19.5 4.5 19 14 14 19 5 19ZM5 19l9-9M9.5 14.5h3.5M12 12V8.8" />,
  gem: <path d="M6.5 4.5h11L21 9.5l-9 10-9-10ZM3 9.5h18M9.5 4.5 8 9.5l4 10 4-10-1.5-5" />,
  sliders: <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1M15 5v4M9 10v4M17 15v4" />,
  noodles: <path d="M3.5 12.5h17a8.5 8.5 0 0 1-17 0ZM8 20.5h8M8 12.5c0-3 1.5-5 1.5-7M11 12.5c0-3 1-5 1-7M14 12.5V9M15.5 3.5l5 6M18.5 3l1.5 7" />,
  /* ── UI glyphs that replace colour emoji (2026-12 "no emoji" pass) ── */
  alert: <path d="M12 4 2.8 19.5h18.4ZM12 10v4.2M12 16.9v.1" />,
  camera: <path d="M3.5 8h3.8L9 5.5h6L16.7 8h3.8v11h-17ZM12 16.3a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6Z" />,
  image: <path d="M4 5h16v14H4ZM4 16l4.5-4.5 4 4 2.5-2.5L20 18M15.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />,
  lock: <path d="M6 11h12v9.5H6ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5" />,
  search: <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.2 15.2 20 20" />,
  tag: <path d="M3.5 12.3V4h8.3l8.7 8.7-8 8ZM8 8.3v.1" />,
  pin: <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />,
  eye: <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />,
  shield: <path d="M12 3.5 19.5 6v6c0 4.5-3.2 7.6-7.5 8.5-4.3-.9-7.5-4-7.5-8.5V6ZM8.8 12l2.2 2.2 4.2-4.4" />,
  headset: <path d="M4.5 15v-3a7.5 7.5 0 0 1 15 0v3M4.5 14h3v5h-3ZM16.5 14h3v5h-3ZM19.5 19c0 1.2-1.5 2-4 2h-2" />,
  doc: <path d="M6 3.5h8l4 4v13H6ZM14 3.5v4h4M9 12h6M9 15.5h6" />,
  idcard: <path d="M3.5 6h17v12h-17ZM9 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6 15.5c.6-1.3 1.6-2 3-2s2.4.7 3 2M14 10h4M14 13h4" />,
  bank: <path d="M3 9.5 12 4l9 5.5M4 20.5h16M5.5 10v8M9.5 10v8M14.5 10v8M18.5 10v8M3.5 18h17" />,
  phone: <path d="M7.5 3h9v18h-9ZM11 18h2" />,
  chart: <path d="M4 20.5h16M7 17v-4M11.5 17v-6M16 17V9M5.5 10.5 10 6.5l3.5 3L19 4" />,
  bell: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15ZM10 20.5h4" />,
  calendar: <path d="M4 6h16v14.5H4ZM4 10h16M8.5 3.5v4M15.5 3.5v4" />,
  wallet: <path d="M4 7h14.5A1.5 1.5 0 0 1 20 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5ZM4 7l11-3v3M15.5 13.5H20" />,
  megaphone: <path d="M4 10v4h3l8 4.5v-13L7 10ZM7 14l1.5 5.5H11L10 15M18 9.5a3.5 3.5 0 0 1 0 5" />,
  target: <path d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 12v.1" />,
  star: <path d="m12 3 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.2l1-5.8L3.5 9.2l5.9-.9L12 3Z" />,
  cup: <path d="M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5ZM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c-.6 1 .6 2 0 3M11 3.5c-.6 1 .6 2 0 3" />,
  upload: <path d="M12 15.5V4M7.5 8.5 12 4l4.5 4.5M4.5 15v5h15v-5" />,
  download: <path d="M12 4v11.5M7.5 11 12 15.5l4.5-4.5M4.5 15v5h15v-5" />,
  trash: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13.5h9l1-13.5M10 11v6M14 11v6" />,
  folder: <path d="M3.5 6.5h6l2 2h9v11h-17Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM8.5 12.2l2.4 2.4 4.6-4.8" />,
  scale: <path d="M12 4v16.5M8 20.5h8M5 7.5h14M5 7.5 2.5 13a2.5 2.5 0 0 0 5 0ZM19 7.5 16.5 13a2.5 2.5 0 0 0 5 0Z" />,
  sparkle: <path d="M12 3c.6 3.8 1.7 4.9 5.5 5.5C13.7 9.1 12.6 10.2 12 14c-.6-3.8-1.7-4.9-5.5-5.5C10.3 7.9 11.4 6.8 12 3ZM18 14.5c.3 1.7.8 2.2 2.5 2.5-1.7.3-2.2.8-2.5 2.5-.3-1.7-.8-2.2-2.5-2.5 1.7-.3 2.2-.8 2.5-2.5Z" />,
  diya: <path d="M12 5.5c1.6 1.8 2.4 3.1 2.4 4.6a2.4 2.4 0 0 1-4.8 0c0-1.5.8-2.8 2.4-4.6ZM3.5 14h17M5 14c.5 2.6 3.4 4 7 4s6.5-1.4 7-4" />,
  crown: <path d="M4 18.5h16M4.5 18.5 3.5 7.5l5 4L12 5l3.5 6.5 5-4-1 11" />,
  speaker: <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />,
  chat: <path d="M4 5.5h16v11H9.5L5 20v-3.5H4Z" />,
  bulb: <path d="M9 17.5h6M10 20.5h4M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1 1.5-1 3h-5c0-1.5-.2-2.4-1-3Z" />,
};

export function Glyph({ name, className = "" }: { name: TileIcon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {GLYPHS[name]}
    </svg>
  );
}

/** Every glyph key, for admin pickers. */
export const GLYPH_NAMES = Object.keys(GLYPHS) as TileIcon[];

export function isGlyphName(value: unknown): value is TileIcon {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(GLYPHS, value);
}

/** Legacy emoji → line-icon key. Covers every emoji the app (and its seed data) ever stored. */
const EMOJI_GLYPH: Record<string, TileIcon> = {
  "\u{1F372}": "bowl", "\u{1F35B}": "bowl", "\u{1F958}": "bowl", "\u{1F963}": "bowl", "\u{1F35A}": "bowl", "\u{1F35C}": "noodles", "\u{1F35D}": "noodles", "\u{1F961}": "noodles",
  "\u{1F362}": "flame", "\u{1F525}": "flame", "\u{1F356}": "flame", "\u{1F357}": "flame", "\u{1F336}": "flame",
  "\u{1F373}": "chef", "\u{1F468}\u{200D}\u{1F373}": "chef", "\u{1F9D1}\u{200D}\u{1F373}": "chef", "\u{1F469}\u{200D}\u{1F373}": "chef",
  "\u{1F37D}": "cutlery", "\u{1F944}": "cutlery", "\u{1F374}": "cutlery",
  "\u{1F381}": "gift", "\u{1F380}": "gift",
  "\u{1F36C}": "mithai", "\u{1F361}": "mithai", "\u{1F36E}": "mithai", "\u{1F36D}": "mithai",
  "\u{1F368}": "cupcake", "\u{1F366}": "cupcake", "\u{1F9C1}": "cupcake", "\u{1F9C7}": "cupcake", "\u{1F95E}": "dosa", "\u{1FAD3}": "dosa", "\u{1F959}": "dosa", "\u{1F32F}": "dosa",
  "\u{1F382}": "cake", "\u{1F370}": "cake",
  "\u{1F964}": "glass", "\u{1F379}": "glass", "\u{1F942}": "glass", "\u{1F9C3}": "glass", "\u{1F95B}": "glass", "\u{1F34B}": "glass",
  "\u{2615}": "cup", "\u{1FAD6}": "cup", "\u{1F375}": "cup",
  "\u{1F965}": "leaf", "\u{1F343}": "leaf", "\u{1F33F}": "leaf", "\u{1F957}": "leaf", "\u{1F331}": "sprout", "\u{1F33C}": "lotus", "\u{1F490}": "lotus", "\u{1F3F5}": "lotus", "\u{1F338}": "lotus",
  "\u{1F95C}": "nuts", "\u{1F9C8}": "bowl", "\u{1F9C0}": "bowl", "\u{1F41F}": "bowl", "\u{1F954}": "bowl", "\u{1F95F}": "dosa", "\u{1F355}": "flame", "\u{1F96A}": "cart",
  "\u{1F48D}": "rings", "\u{1FA94}": "diya", "\u{1F3EE}": "diya", "\u{1F389}": "sparkle", "\u{2728}": "sparkle", "\u{1F38A}": "sparkle",
  "\u{1F3E2}": "briefcase", "\u{1F4BC}": "briefcase", "\u{1F3DB}": "columns", "\u{1F3F0}": "fort", "\u{1F307}": "dome", "\u{1F3E8}": "hall", "\u{1F6CF}": "house", "\u{1F3E0}": "house", "\u{1F3E1}": "house",
  "\u{1F3FA}": "store", "\u{1F3F7}": "tag", "\u{1F4C2}": "folder", "\u{1F4C1}": "folder", "\u{1F4F7}": "camera", "\u{1F4F8}": "camera", "\u{1F5BC}": "image",
  "\u{26A0}": "alert", "\u{1F512}": "lock", "\u{1F50D}": "search", "\u{1F50E}": "search", "\u{1F4CD}": "pin", "\u{1F441}": "eye", "\u{1F6E1}": "shield", "\u{1F3A7}": "headset",
  "\u{1F4C4}": "doc", "\u{1F4CB}": "doc", "\u{1F9FE}": "doc", "\u{1F4D6}": "doc", "\u{1FAAA}": "idcard", "\u{1F4B3}": "idcard", "\u{1F3E6}": "bank", "\u{1F4F1}": "phone",
  "\u{1F4C8}": "chart", "\u{1F4CA}": "chart", "\u{1F514}": "bell", "\u{1F4C5}": "calendar", "\u{1F4B0}": "wallet", "\u{1F4E3}": "megaphone", "\u{1F3AF}": "target",
  "\u{2B50}": "star", "\u{1F31F}": "star", "\u{1F3C5}": "award", "\u{1F396}": "award", "\u{1F451}": "crown", "\u{1F48E}": "gem", "\u{2705}": "check", "\u{2696}": "scale",
  "\u{1F91D}": "people", "\u{1F465}": "people", "\u{1F64B}": "people", "\u{1F50A}": "speaker", "\u{1F4AC}": "chat", "\u{1F4A1}": "bulb", "\u{2795}": "plus",
  "\u{2B06}": "upload", "\u{2B07}": "download", "\u{1F5D1}": "trash", "\u{1F97B}": "gem", "\u{1F680}": "sparkle",
};

/** Resolves any stored icon value (a glyph key, a legacy emoji, or junk) to a line-icon key. */
export function glyphFor(value: unknown, fallback: TileIcon = "cloche"): TileIcon {
  if (isGlyphName(value)) return value;
  if (typeof value !== "string") return fallback;
  const bare = value.replace(/[\uFE0E\uFE0F]/g, "").trim();
  return EMOJI_GLYPH[bare] ?? EMOJI_GLYPH[Array.from(bare)[0] ?? ""] ?? fallback;
}

/**
 * Renders a stored `icon` value as a brand line icon. Accepts glyph keys and
 * legacy emoji alike — the emoji itself is never rendered.
 */
export function LineIcon({
  name,
  className = "h-[1em] w-[1em]",
  fallback = "cloche",
}: {
  name?: unknown;
  className?: string;
  fallback?: TileIcon;
}) {
  return <Glyph name={glyphFor(name, fallback)} className={className} />;
}
