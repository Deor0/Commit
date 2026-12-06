import type { Metadata } from "next";
import { TabForm } from "../../../_components/TabForm";
import { requireUser } from "../../../_lib/data";

export const metadata: Metadata = { title: "New tab · Commit" };

export default async function NewTabPage() {
  await requireUser();
  return (
    <>
      <header className="page-head">
        <p className="prompt code">~ $ git checkout -b</p>
        <h1>New tab</h1>
        <p className="muted">Each tab is a goal with its own streak. Any entry on a day counts as that day&rsquo;s commit.</p>
      </header>
      <TabForm cancelHref="/" />
    </>
  );
}
