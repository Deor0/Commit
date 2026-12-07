"use client";

import { useActionState, useState } from "react";
import { updateSettingsAction, type ActionState } from "../_lib/actions";
import { submitWithoutReset } from "../_lib/form";

/** Time zone (which decides when a day starts) and the home journal's nudge time. */
export function SettingsForm({
  timezone,
  timezones,
  homeNudge,
}: {
  timezone: string;
  timezones: string[];
  /** "HH:MM" or "" for none. */
  homeNudge: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(updateSettingsAction, {});
  const [zone, setZone] = useState(timezone);
  const [nudgeOn, setNudgeOn] = useState(homeNudge !== "");
  const nudgeTime = state.values?.nudgeTime || homeNudge || "21:00";

  function useBrowserZone() {
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }

  return (
    <form action={formAction} onSubmit={submitWithoutReset(formAction)} className="card settings-form">
      {state.error ? (
        <p className="form-error" role="alert">
          <span className="code">error:</span> {state.error}
        </p>
      ) : state.saved ? (
        <p className="form-ok" role="status">
          Saved.
        </p>
      ) : null}
      <div className="field">
        <label htmlFor="timezone">Time zone</label>
        <select id="timezone" name="timezone" value={zone} onChange={(event) => setZone(event.target.value)}>
          {timezones.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <p className="hint">
          Days start and end at midnight here.{" "}
          <button type="button" className="link-button" onClick={useBrowserZone}>
            Use this device&rsquo;s time zone
          </button>
        </p>
      </div>
      <div className="field">
        <label className="toggle">
          <input type="checkbox" name="nudgeOn" checked={nudgeOn} onChange={(event) => setNudgeOn(event.target.checked)} />
          Nudge me about the journal if nothing is written by
          <input type="time" name="nudgeTime" key={nudgeTime} defaultValue={nudgeTime} disabled={!nudgeOn} aria-label="Journal nudge time" />
        </label>
      </div>
      <button type="submit" className="button primary" disabled={pending}>
        {pending ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}
