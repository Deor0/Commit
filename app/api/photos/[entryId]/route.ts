import { getDb } from "@/lib/server/context";
import { errorResponse } from "@/lib/server/http";
import { readPhoto } from "@/lib/server/photos";
import { requireUserId } from "@/lib/server/session";

/** Serve an entry's photo to its owner only. Other people's and unknown entries are 404. */
export async function GET(_request: Request, { params }: { params: Promise<{ entryId: string }> }) {
  try {
    const userId = await requireUserId();
    const { entryId } = await params;
    const photo = await readPhoto(getDb(), userId, entryId);
    if (!photo) {
      return Response.json({ error: { code: "not_found", message: "Photo not found" } }, { status: 404 });
    }
    return new Response(photo.bytes as Uint8Array<ArrayBuffer>, {
      headers: {
        "content-type": photo.type,
        "content-length": String(photo.bytes.byteLength),
        // Private to the signed-in browser; photos never change once stored.
        "cache-control": "private, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
