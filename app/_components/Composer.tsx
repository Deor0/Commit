"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG } from "@/lib/photo-limits";
import { createEntryAction, type ActionState } from "../_lib/actions";

/** Downsize big photos in the browser so uploads stay well under the 3 MB limit. */
const RESIZE_ABOVE_BYTES = 1.5 * 1024 * 1024;
const MAX_EDGE = 2048;

async function shrink(file: File): Promise<File> {
  if (file.size <= RESIZE_ABOVE_BYTES || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

function Fields({
  tabId,
  mode,
  hint,
  pending,
  values,
}: {
  tabId: string;
  mode: "home" | "goal";
  hint: string;
  pending: boolean;
  values?: Record<string, string>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    const form = fileRef.current?.form;
    if (!form) return;
    const onReset = () => {
      setPreview(null);
      setPhotoError(null);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  async function onPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    setPhotoError(null);
    if (!file) {
      setPreview(null);
      return;
    }
    setBusy(true);
    const smaller = await shrink(file);
    // A photo that could not be made small enough (a GIF, or a format the browser
    // cannot decode) would push the upload past the Server Action body limit,
    // which fails the whole request instead of returning a form error.
    if (smaller.size > MAX_PHOTO_BYTES) {
      input.value = "";
      setPreview(null);
      setPhotoError(PHOTO_TOO_BIG);
      setBusy(false);
      return;
    }
    if (smaller !== file) {
      const transfer = new DataTransfer();
      transfer.items.add(smaller);
      input.files = transfer.files;
    }
    setPreview(URL.createObjectURL(smaller));
    setBusy(false);
  }

  function clearPhoto() {
    if (fileRef.current) fileRef.current.value = "";
    setPreview(null);
    setPhotoError(null);
  }

  return (
    <>
      <input type="hidden" name="tabId" value={tabId} />
      {mode === "goal" ? (
        <label className="composer-line">
          <span className="code prompt">$ git commit -m</span>
          <input
            key={values?.description ?? ""}
            defaultValue={values?.description}
            name="description"
            type="text"
            maxLength={280}
            placeholder="What did you do today?"
            autoComplete="off"
            aria-label="Description"
          />
        </label>
      ) : null}
      <textarea
        key={values?.note ?? ""}
        defaultValue={values?.note}
        name="note"
        rows={mode === "home" ? 5 : 3}
        maxLength={10000}
        placeholder={mode === "home" ? "Write about your day…" : "Add a note (optional)"}
        aria-label="Note"
      />
      {photoError ? (
        <p className="form-error" role="alert">
          <span className="code">error:</span> {photoError}
        </p>
      ) : null}
      {preview ? (
        <div className="composer-photo">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL preview */}
          <img src={preview} alt="Photo to attach" />
          <button type="button" className="button ghost small" onClick={clearPhoto}>
            Remove photo
          </button>
        </div>
      ) : null}
      <div className="composer-bar">
        <label className="button ghost small file-button">
          <input ref={fileRef} type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onPhoto} />
          <span aria-hidden="true">▣</span> {preview ? "Change photo" : "Photo"}
        </label>
        <span className="composer-hint">{hint}</span>
        <button type="submit" className="button primary" disabled={pending || busy}>
          {pending ? "Committing…" : "Commit"}
        </button>
      </div>
    </>
  );
}

/** The commit composer: any mix of photo, description, and note counts as today's commit. */
export function Composer({ tabId, mode, hint }: { tabId: string; mode: "home" | "goal"; hint: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(createEntryAction, {});
  return (
    <form action={formAction} className="composer card">
      {state.error ? (
        <p className="form-error" role="alert">
          <span className="code">error:</span> {state.error}
        </p>
      ) : null}
      {/* Remount the fields after a successful commit to clear them. */}
      <Fields key={state.saved ?? 0} tabId={tabId} mode={mode} hint={hint} pending={pending} values={state.values} />
    </form>
  );
}
