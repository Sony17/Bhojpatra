/**
 * Fast-track attachments — the menu / venue / gift-box files a vendor adds to
 * the public no-login form (/vendor/fast-track). PRIVATE: served only to
 * admins (GET /api/vendor/fast-track/file/[id]), unlike enquiry PDFs.
 *
 * Same storage pattern as `enquiryDocs.ts`: metadata in the `vendor_photos`
 * table under its own `kind: "fast-track"` (no new DDL), bytes in the object
 * store when it accepts them, otherwise base64 in a `settings` row keyed
 * `fast-track-file:<id>`.
 */
import { randomUUID } from "crypto";
import { getObject, objectStoreConfigured, putObject } from "@/lib/objectStore";
import { createStore, readSingleton, writeSingleton } from "@/lib/store";

import {
  FAST_TRACK_TYPES,
  type FastTrackFileKind,
} from "@/lib/vendorFastTrackFileTypes";

export * from "@/lib/vendorFastTrackFileTypes";

/** One attachment as listed on the application (client-safe). */
export interface FastTrackAttachment {
  id: string;
  kind: FastTrackFileKind;
  fileName: string;
  mimeType: string;
  size: number;
}

interface FastTrackFileRecord {
  id: string;
  /** Table discriminator (shared `vendor_photos` table, like enquiry docs). */
  kind: "fast-track";
  ownerUserId: "fast-track";
  fileKind: FastTrackFileKind;
  fileName: string;
  mimeType: string;
  size: number;
  storageRef?: string;
  inline?: boolean;
  uploadedAt: string;
}

const store = createStore<FastTrackFileRecord>({ table: "vendor_photos", idField: "id" });
const bytesKey = (id: string) => `fast-track-file:${id}`;

/** The real type of the bytes, or null when they aren't an accepted format. */
export function sniffType(bytes: Buffer): string | null {
  if (bytes.subarray(0, 1024).includes("%PDF-")) return "application/pdf";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

function sanitizeFileName(raw: string, ext: string): string {
  const cleaned = raw.replace(/[^\w .()-]+/g, "_").slice(0, 80).trim();
  return cleaned || `attachment.${ext}`;
}

/** Store one file (bytes + metadata) and return its attachment entry. */
export async function saveFastTrackFile(
  bytes: Buffer,
  fileName: string,
  kind: FastTrackFileKind,
  mimeType: string,
): Promise<FastTrackAttachment> {
  const ext = FAST_TRACK_TYPES[mimeType] ?? "bin";
  const id = `FTF-${randomUUID().slice(0, 12)}`;
  let storageRef: string | undefined;
  if (objectStoreConfigured()) {
    try {
      storageRef = await putObject(`fast-track/${id}.${ext}`, bytes, mimeType);
    } catch (err) {
      console.warn("Object store unavailable for fast-track file; storing in Postgres.", err);
    }
  }
  if (!storageRef) await writeSingleton(bytesKey(id), { base64: bytes.toString("base64") });

  const record: FastTrackFileRecord = {
    id,
    kind: "fast-track",
    ownerUserId: "fast-track",
    fileKind: kind,
    fileName: sanitizeFileName(fileName, ext),
    mimeType,
    size: bytes.length,
    ...(storageRef ? { storageRef } : { inline: true }),
    uploadedAt: new Date().toISOString(),
  };
  await store.upsert(record);
  return { id, kind, fileName: record.fileName, mimeType, size: record.size };
}

export async function getFastTrackFile(id: string): Promise<FastTrackFileRecord | null> {
  if (!id.startsWith("FTF-")) return null;
  const rec = await store.get(id);
  return rec && rec.kind === "fast-track" ? rec : null;
}

export async function readFastTrackFileBytes(rec: FastTrackFileRecord): Promise<BodyInit | null> {
  if (rec.storageRef) return await getObject(rec.storageRef);
  const row = await readSingleton<{ base64: string }>(bytesKey(rec.id));
  return row?.base64 ? Buffer.from(row.base64, "base64") : null;
}
