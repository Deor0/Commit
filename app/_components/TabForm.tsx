"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { slugify } from "@/lib/format";
import { DEFAULT_TAB_COLOR, DEFAULT_TAB_ICON, TAB_COLORS, TAB_ICONS } from "@/lib/tab-style";
import { createTabAction, updateTabAction, type ActionState } from "../_lib/actions";
import { submitWithoutReset } from "../_lib/form";

export interface TabFormValues {
  tabId?: string;
  name: string;
  icon: string;
  color: string;
  rule: string;
  /** "HH:MM" or "" for no nudge. */
  nudgeTime: string;
}

const EMPTY: TabFormValues = { name: "", icon: DEFAULT_TAB_ICON, color: DEFAULT_TAB_COLOR, rule: "", nudgeTime: "20:00" };

/** Add or edit a goal tab: name, icon, colour, what counts, and an optional in-app nudge time. */
export function TabForm({ initial, cancelHref }: { initial?: TabFormValues; cancelHref: string }) {
  const editing = Boolean(initial?.tabId);
  const start = initial ?? EMPTY;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    editing ? updateTabAction : createTabAction,
    {},
  );
  const [name, setName] = useState(start.name);
  const [color, setColor] = useState(start.color);
  const [icon, setIcon] = useState(start.icon);
  const [nudgeOn, setNudgeOn] = useState(editing ? start.nudgeTime !== "" : true);
  const slug = slugify(name) || "new-goal";
  const nudgeTime = state.values?.nudgeTime || start.nudgeTime || "20:00";

  return (
    <form action={formAction} onSubmit={submitWithoutReset(formAction)} className="tab-form card" style={{ "--tab": color } as React.CSSProperties}>
      {initial?.tabId ? <input type="hidden" name="tabId" value={initial.tabId} /> : null}
      <p className="code branch-preview" aria-live="polite">
        $ git {editing ? "branch -m" : "checkout -b"} <span className="branch-name">{slug}</span>
      </p>
      {state.error ? (
        <p className="form-error" role="alert">
          <span className="code">error:</span> {state.error}
        </p>
      ) : null}

      <div className="field">
        <label htmlFor="name">Name</label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Morning run"
          autoComplete="off"
        />
      </div>

      <fieldset className="field">
        <legend>Icon</legend>
        <div className="choice-row">
          {TAB_ICONS.map((value) => (
            <label key={value} className={`icon-choice${icon === value ? " is-on" : ""}`}>
              <input type="radio" name="icon" value={value} checked={icon === value} onChange={() => setIcon(value)} />
              <span aria-hidden="true">{value}</span>
              <span className="sr-only">{value}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>Ring colour</legend>
        <div className="choice-row">
          {TAB_COLORS.map((option) => (
            <label key={option.value} className={`swatch${color === option.value ? " is-on" : ""}`} title={option.label}>
              <input
                type="radio"
                name="color"
                value={option.value}
                checked={color === option.value}
                onChange={() => setColor(option.value)}
              />
              <span style={{ background: option.value }} aria-hidden="true" />
              <span className="sr-only">{option.label}</span>
            </label>
          ))}
        </div>
        <p className="hint">Amber and red are kept for “at risk” and “streak broken”.</p>
      </fieldset>

      <div className="field">
        <label htmlFor="rule">What counts</label>
        <textarea
          id="rule"
          name="rule"
          rows={2}
          maxLength={280}
          key={state.values?.rule ?? start.rule}
          defaultValue={state.values?.rule ?? start.rule}
          placeholder="Any run, any distance. A photo of the watch is enough."
        />
      </div>

      <div className="field">
        <label className="toggle">
          <input type="checkbox" name="nudgeOn" checked={nudgeOn} onChange={(event) => setNudgeOn(event.target.checked)} />
          In-app nudge if nothing is logged by
          <input
            type="time"
            name="nudgeTime"
            key={nudgeTime}
            defaultValue={nudgeTime}
            disabled={!nudgeOn}
            aria-label="Nudge time"
          />
        </label>
        <p className="hint">Shows a banner and an inbox notice in Commit. No push, email, or SMS.</p>
      </div>

      <div className="field">
        <label className="toggle is-locked">
          <input type="checkbox" checked disabled readOnly /> <span aria-hidden="true">🔒</span> Private
        </label>
        <p className="hint">Only you can see this tab.</p>
      </div>

      <p className="rule-box">
        <span className="code">strict:</span> a calendar day with no entry resets this streak to 0. Your best streak is
        kept.
      </p>

      <div className="form-actions">
        <Link href={cancelHref} className="button ghost">
          Cancel
        </Link>
        <button type="submit" className="button primary" disabled={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Create tab"}
        </button>
      </div>
    </form>
  );
}
