import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatTimeOfDay } from "@/lib/dates";
import { getDb } from "@/lib/server/context";
import { getTabBySlug } from "@/lib/server/tabs";
import { DeleteTabForm } from "../../../../_components/DeleteTabForm";
import { TabForm } from "../../../../_components/TabForm";
import { requireUser } from "../../../../_lib/data";

export const metadata: Metadata = { title: "Edit tab · Commit" };

export default async function TabSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser();
  const tab = await getTabBySlug(getDb(), user.id, slug);
  if (!tab || tab.kind !== "goal") notFound();

  return (
    <>
      <header className="page-head">
        <p className="prompt code">~/{tab.slug} $ git config</p>
        <h1>Edit tab</h1>
      </header>
      <TabForm
        cancelHref={`/t/${tab.slug}`}
        initial={{
          tabId: tab.id,
          name: tab.name,
          icon: tab.icon,
          color: tab.color,
          rule: tab.rule,
          nudgeTime: tab.nudgeMinutes === null ? "" : formatTimeOfDay(tab.nudgeMinutes),
        }}
      />
      <section className="section">
        <DeleteTabForm tabId={tab.id} slug={tab.slug} />
      </section>
    </>
  );
}
