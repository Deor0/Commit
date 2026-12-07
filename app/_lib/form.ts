import { startTransition, type FormEvent } from "react";

/**
 * An `onSubmit` handler that runs a `useActionState` action without React's
 * automatic form reset.
 *
 * React resets a `<form action={fn}>` once its action finishes. That puts
 * every field back to the value it was first rendered with, while state the
 * form keeps in React (a picked icon, colour, time zone, or checkbox) stays as
 * the user set it. The form then shows one thing and submits another: Settings
 * shows the old time zone after "Saved." and a second save writes it back.
 * Submitting from `onSubmit` keeps the fields as they are; the `action` prop
 * stays on the form so it still posts before hydration.
 *
 * `prepare` can add values that are only known in the browser at submit time.
 */
export function submitWithoutReset(
  action: (formData: FormData) => void,
  prepare?: (formData: FormData) => void,
): (event: FormEvent<HTMLFormElement>) => void {
  return (event) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    prepare?.(formData);
    startTransition(() => action(formData));
  };
}
