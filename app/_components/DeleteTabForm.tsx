"use client";

import { useActionState } from "react";
import { deleteTabAction, type ActionState } from "../_lib/actions";
import { submitWithoutReset } from "../_lib/form";

/** Delete a goal tab and every entry in it, after typing its branch name. */
export function DeleteTabForm({ tabId, slug }: { tabId: string; slug: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(deleteTabAction, {});
  return (
    <form action={formAction} onSubmit={submitWithoutReset(formAction)} className="danger-zone card">
      <h2>
        <span className="code">$ git branch -D {slug}</span>
      </h2>
      <p className="muted">Deletes this tab with every entry and photo in it. This cannot be undone.</p>
      {state.error ? (
        <p className="form-error" role="alert">
          <span className="code">error:</span> {state.error}
        </p>
      ) : null}
      <input type="hidden" name="tabId" value={tabId} />
      <div className="field">
        <label htmlFor="confirm">
          Type <span className="code">{slug}</span> to confirm
        </label>
        <input id="confirm" name="confirm" type="text" autoComplete="off" required />
      </div>
      <button type="submit" className="button danger" disabled={pending}>
        {pending ? "Deleting…" : "Delete tab"}
      </button>
    </form>
  );
}
