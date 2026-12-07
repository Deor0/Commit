/**
 * The photo size cap, shared by the server check (lib/server/photos.ts) and the
 * composer, which refuses a bigger photo before upload: a request over the
 * Server Action body limit (next.config.ts) fails before the action can answer.
 */
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

export const PHOTO_TOO_BIG = "Photos can be at most 3 MB";
