// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActionState } from "../_lib/actions";
import type { AuthFormState } from "../_lib/auth-actions";

/**
 * The signed-in forms in a browser-like DOM, with their Server Actions mocked.
 * React resets a `<form action={fn}>` after the action, so these check that the
 * fields still show, and send, what the user chose.
 */

const calls = vi.hoisted(() => ({
  settings: [] as FormData[],
  tab: [] as FormData[],
  signUp: [] as FormData[],
  entry: [] as FormData[],
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("../_lib/actions", () => ({
  updateSettingsAction: async (_previous: ActionState, formData: FormData): Promise<ActionState> => {
    calls.settings.push(formData);
    return { saved: calls.settings.length };
  },
  createTabAction: async (_previous: ActionState, formData: FormData): Promise<ActionState> => {
    calls.tab.push(formData);
    return { error: "Use at least one letter or number in the name", values: { rule: "", nudgeTime: "" } };
  },
  updateTabAction: async (): Promise<ActionState> => ({}),
  createEntryAction: async (_previous: ActionState, formData: FormData): Promise<ActionState> => {
    calls.entry.push(formData);
    return { saved: calls.entry.length };
  },
}));

vi.mock("../_lib/auth-actions", () => ({
  signInAction: async (): Promise<AuthFormState> => ({}),
  signUpAction: async (_previous: AuthFormState, formData: FormData): Promise<AuthFormState> => {
    calls.signUp.push(formData);
    return { fieldErrors: { password: "Use at least 8 characters" }, values: { email: "owner@example.com" } };
  },
}));

const { SettingsForm } = await import("./SettingsForm");
const { TabForm } = await import("./TabForm");
const { AuthForm } = await import("./AuthForm");
const { Composer } = await import("./Composer");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  for (const list of Object.values(calls)) list.length = 0;
});

async function submit(button: HTMLElement) {
  await act(async () => {
    fireEvent.click(button);
  });
}

describe("SettingsForm", () => {
  it("keeps showing the saved time zone and nudge, so saving again does not revert them", async () => {
    render(<SettingsForm timezone="UTC" timezones={["UTC", "America/Chicago"]} homeNudge="" />);
    const zone = screen.getByLabelText("Time zone") as HTMLSelectElement;
    const nudgeOn = document.querySelector<HTMLInputElement>('input[name="nudgeOn"]')!;

    fireEvent.change(zone, { target: { value: "America/Chicago" } });
    fireEvent.click(nudgeOn);
    await submit(screen.getByRole("button", { name: "Save settings" }));

    expect(await screen.findByText("Saved.")).toBeTruthy();
    expect(calls.settings[0].get("timezone")).toBe("America/Chicago");
    expect(calls.settings[0].get("nudgeOn")).toBe("on");
    expect(zone.value).toBe("America/Chicago");
    expect(nudgeOn.checked).toBe(true);

    await submit(screen.getByRole("button", { name: "Save settings" }));
    expect(calls.settings[1].get("timezone")).toBe("America/Chicago");
    expect(calls.settings[1].get("nudgeOn")).toBe("on");
  });
});

describe("TabForm", () => {
  it("keeps the picked icon, colour, and nudge after a failed save", async () => {
    render(<TabForm cancelHref="/" />);
    const guitar = document.querySelector<HTMLInputElement>('input[name="icon"][value="🎸"]')!;
    const lime = document.querySelector<HTMLInputElement>('input[name="color"][value="#C3E35B"]')!;
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "!!!" } });
    fireEvent.click(guitar);
    fireEvent.click(lime);
    const nudgeOn = document.querySelector<HTMLInputElement>('input[name="nudgeOn"]')!;
    fireEvent.click(nudgeOn);
    await submit(screen.getByRole("button", { name: "Create tab" }));

    expect(await screen.findByText("Use at least one letter or number in the name")).toBeTruthy();
    expect(calls.tab[0].get("icon")).toBe("🎸");
    expect(guitar.checked).toBe(true);
    expect(lime.checked).toBe(true);
    expect(nudgeOn.checked).toBe(false);
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("!!!");
  });
});

describe("AuthForm", () => {
  it("sends the browser's time zone on a retry after a validation error", async () => {
    const realOptions = Intl.DateTimeFormat.prototype.resolvedOptions;
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(function (
      this: Intl.DateTimeFormat,
    ) {
      return { ...realOptions.call(this), timeZone: "America/Chicago" };
    });
    render(<AuthForm mode="signup" />);

    await submit(screen.getByRole("button", { name: "Create owner account" }));
    expect(await screen.findByText("Use at least 8 characters")).toBeTruthy();
    await submit(screen.getByRole("button", { name: "Create owner account" }));

    expect(calls.signUp).toHaveLength(2);
    expect(calls.signUp.map((formData) => formData.get("timezone"))).toEqual(["America/Chicago", "America/Chicago"]);
  });
});

describe("Composer", () => {
  it("refuses a photo it cannot shrink under 3 MB instead of sending it", async () => {
    const { container } = render(<Composer tabId="tab-1" mode="home" hint="" />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const gif = new File([new Uint8Array(3 * 1024 * 1024 + 1)], "big.gif", { type: "image/gif" });

    await act(async () => {
      fireEvent.change(input, { target: { files: [gif] } });
    });

    expect(await screen.findByText("Photos can be at most 3 MB")).toBeTruthy();
    expect(input.value).toBe("");
    expect(screen.queryByAltText("Photo to attach")).toBeNull();
    expect((screen.getByRole("button", { name: "Commit" }) as HTMLButtonElement).disabled).toBe(false);
  });
});
