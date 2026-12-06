import { z } from "zod";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG } from "@/lib/photo-limits";
import type { Queryable } from "./db/types";
import { ValidationError } from "./errors";

/**
 * Photo storage: bytes live in Postgres (`photos.data`, bytea) next to their
 * entry and are served by GET /api/photos/<entryId> to the owner only.
 *
 * Why Postgres: one dependency for local dev and Vercel, private by default
 * (no public bucket URLs), and deleting an entry deletes its photo. The
 * browser downsizes photos before upload, and the 3 MiB cap keeps a
 * request under Vercel's 4.5 MB function body limit. If photos outgrow
 * Postgres, swap these functions for Vercel Blob behind the same interface.
 */

export type PhotoType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

/** The image type from the file's own bytes (never the browser-supplied type), or null. */
export function sniffPhotoType(bytes: Uint8Array): PhotoType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

/** Check a photo upload; returns its sniffed type or throws a ValidationError. */
export function validatePhoto(bytes: Uint8Array): PhotoType {
  if (bytes.byteLength === 0) throw new ValidationError("That photo is empty");
  if (bytes.byteLength > MAX_PHOTO_BYTES) throw new ValidationError(PHOTO_TOO_BIG);
  const type = sniffPhotoType(bytes);
  if (!type) throw new ValidationError("Use a JPEG, PNG, WebP, or GIF photo");
  return type;
}

export async function savePhoto(
  db: Queryable,
  photo: { entryId: string; userId: string; bytes: Uint8Array; type: PhotoType },
): Promise<void> {
  await db.query(
    "INSERT INTO photos (entry_id, user_id, content_type, byte_size, data) VALUES ($1, $2, $3, $4, $5)",
    [photo.entryId, photo.userId, photo.type, photo.bytes.byteLength, photo.bytes],
  );
}

/** The owner's photo for an entry, or null (unknown entry, another user's entry, or no photo). */
export async function readPhoto(
  db: Queryable,
  userId: string,
  entryId: string,
): Promise<{ type: PhotoType; bytes: Uint8Array } | null> {
  if (!z.uuid().safeParse(entryId).success) return null;
  const { rows } = await db.query<{ content_type: PhotoType; data: Uint8Array }>(
    "SELECT content_type, data FROM photos WHERE entry_id = $1 AND user_id = $2",
    [entryId, userId],
  );
  const row = rows[0];
  if (!row) return null;
  return { type: row.content_type, bytes: new Uint8Array(row.data) };
}
