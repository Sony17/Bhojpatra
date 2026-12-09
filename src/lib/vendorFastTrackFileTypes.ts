/** Client-safe limits and labels for fast-track attachments (the form and
 *  the server share these; storage lives in `vendorFastTrackFiles.ts`). */
export const FAST_TRACK_MAX_FILES = 10;
export const FAST_TRACK_MAX_BYTES = 5 * 1024 * 1024; // per file

/** What the file is about — chosen per file on the form. */
export const FAST_TRACK_FILE_KINDS = ["menu", "venue", "gift-box", "other"] as const;
/** One logo + one cover photo, outside the {@link FAST_TRACK_MAX_FILES} limit. */
export const FAST_TRACK_BRAND_KINDS = ["logo", "cover"] as const;
export type FastTrackFileKind =
  | (typeof FAST_TRACK_FILE_KINDS)[number]
  | (typeof FAST_TRACK_BRAND_KINDS)[number];
export const FAST_TRACK_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const FAST_TRACK_FILE_KIND_LABELS: Record<FastTrackFileKind, string> = {
  logo: "Logo",
  cover: "Cover photo",
  menu: "Menu",
  venue: "Venue",
  "gift-box": "Gift box",
  other: "Other",
};

/** Accepted types → extension. Checked against the file's magic bytes. */
export const FAST_TRACK_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

