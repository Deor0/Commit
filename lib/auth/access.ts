/**
 * Which requests need a session. Used by the proxy (proxy.ts) as a first,
 * optimistic check; pages, Server Actions, and route handlers check the
 * session again themselves.
 */

export const SIGN_IN_PATH = "/signin";
export const SIGN_UP_PATH = "/signup";
export const HOME_PATH = "/";

export type Access =
  /** Let the request through. */
  | "allow"
  /** Page request without a session: send to the sign-in page. */
  | "redirect-signin"
  /** API request without a session: respond 401 JSON. */
  | "unauthorized";

function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function decideAccess(pathname: string, signedIn: boolean): Access {
  // Auth.js endpoints (session, csrf, callback, signout) must stay reachable.
  if (isUnder(pathname, "/api/auth")) return "allow";
  // The sign-in and sign-up pages decide for themselves what a signed-in
  // visitor sees (home, or a sign-out button for a session whose account is gone).
  if (isUnder(pathname, SIGN_IN_PATH) || isUnder(pathname, SIGN_UP_PATH)) return "allow";
  if (signedIn) return "allow";
  return isUnder(pathname, "/api") ? "unauthorized" : "redirect-signin";
}
