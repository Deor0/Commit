import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { createTestUser } from "@/tests/support/users";

/** The sign-in page's routing, with the session mocked and Postgres in-process. */

const state: { db?: TestDb; userId?: string | null } = {};

vi.mock("../_lib/auth-actions", () => ({ signInAction: vi.fn(), signUpAction: vi.fn(), signOutAction: vi.fn() }));
vi.mock("@/lib/server/context", () => ({ getDb: () => state.db }));
vi.mock("@/lib/server/session", () => ({ getSessionUserId: async () => state.userId ?? null }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { to });
  },
  unstable_rethrow: (error: unknown) => {
    if ((error as { to?: string }).to) throw error;
  },
}));

const { default: SignInPage } = await import("./page");

async function redirectTarget(): Promise<string | null> {
  try {
    await SignInPage();
  } catch (error) {
    return (error as { to: string }).to;
  }
  return null;
}

beforeEach(async () => {
  state.db = await createTestDb();
  state.userId = null;
});

afterEach(async () => {
  await state.db?.close();
});

describe("SignInPage", () => {
  it("sends the first visit to owner sign-up while no owner exists", async () => {
    expect(await redirectTarget()).toBe("/signup");
  });

  it("shows the sign-in form once the owner exists", async () => {
    await createTestUser(state.db!);
    expect(await redirectTarget()).toBeNull();
  });

  it("sends a signed-in owner home", async () => {
    state.userId = await createTestUser(state.db!);
    expect(await redirectTarget()).toBe("/");
  });
});
