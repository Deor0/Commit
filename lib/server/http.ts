import "server-only";
import { ConfigError } from "./env";
import { AppError } from "./errors";

/** Map any thrown error to a JSON response without leaking secrets or internals. */
export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  }
  if (error instanceof ConfigError) {
    // These messages name missing settings only, never their values.
    return Response.json({ error: { code: "not_configured", message: error.message } }, { status: 500 });
  }
  console.error(`Unexpected server error: ${error instanceof Error ? error.message : "unknown"}`);
  return Response.json({ error: { code: "internal_error", message: "Something went wrong" } }, { status: 500 });
}
