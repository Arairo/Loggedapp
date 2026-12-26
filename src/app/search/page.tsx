import type { Metadata } from "next";
import { Dock, Header } from "@/components/header";
import { SearchView, type Found } from "@/components/search-view";
import { all, canAddChoices } from "@/lib/data";
import { showDay } from "@/lib/dates";
import { must, serverClient } from "@/lib/supabase/server";
import type { Entry, Link, Media, Part, Project, Step } from "@/lib/types";

export const metadata: Metadata = { title: "Search" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const db = await serverClient();
  const choices = await canAddChoices();
  const [projects, entries, parts, links, steps] = await Promise.all([
    db.from("projects").select("id,title,summary,status,next_step,plan,leftovers,cover_media_id" + (choices ? ",result,lesson" : "")).order("updated_at", { ascending: false }).then(must) as Promise<Project[]>,
    all<Entry>(db, "entries", "project_id,body,happened_on" + (choices ? ",why,other" : "")), all<Part>(db, "parts"), all<Link>(db, "links"), all<Step>(db, "steps"),
  ]);
  const covers = projects.flatMap((p) => p.cover_media_id ?? []);
  const media = covers.length ? (must(await db.from("media").select("id,path").in("id", covers)) as Pick<Media, "id" | "path">[]) : [];
  const mine = <T extends { project_id: string }>(rows: T[], id: string) => rows.filter((r) => r.project_id === id);
  const found: Found[] = projects.map((p) => ({
    id: p.id, title: p.title, idea: p.status === "idea", path: media.find((m) => m.id === p.cover_media_id)?.path ?? null,
    lines: [
      ...mine(parts, p.id).map((x) => ({ where: "Parts", text: [`${x.quantity} × ${x.name}`, x.note].filter(Boolean).join(", "), to: "/parts" })),
      { where: "Leftovers", text: p.leftovers, to: "/parts" },
      ...mine(links, p.id).map((x) => ({ where: "Links", text: x.label, to: "/parts" })),
      ...mine(entries, p.id).reverse().map((x) => ({ where: `Log, ${showDay(x.happened_on)}`, text: [x.body, x.why, x.other].filter(Boolean).join(". "), to: "" })),
      { where: "How it went", text: [p.result, p.lesson].filter(Boolean).join(". "), to: "" },
      { where: "Next", text: p.next_step, to: "" },
      { where: "Plan", text: p.summary, to: "/plan" }, { where: "Plan", text: p.plan, to: "/plan" },
      ...mine(steps, p.id).filter((x) => x.name !== p.next_step).map((x) => ({ where: "Steps", text: x.name, to: "/plan" })),
    ].filter((l) => l.text),
  }));
  return (<><Header search={false} /><SearchView key={q} start={q} projects={found} /><Dock at="search" /></>);
}
