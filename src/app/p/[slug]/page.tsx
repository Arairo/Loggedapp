import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { PrintButton } from "@/components/print-button";
import { SharedView } from "@/components/shared-view";
import { sharedPath } from "@/lib/paths";
import { supabaseEnv } from "@/lib/supabase/env";
import type { SharedProject } from "@/lib/types";

// Read fresh each time, so "Stop sharing" works straight away.
export const dynamic = "force-dynamic";

const load = cache(async (slug: string) => {
  const { url, key } = supabaseEnv();
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("get_shared_project", { p_slug: slug });
  // A database fault must not look like a deleted page.
  if (error) throw new Error(error.message);
  return data as SharedProject | null;
});

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: p.title, description: p.summary, robots: { index: false, follow: false } } : {};
}

export default async function Page({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  return (
    <>
      <SharedView page={p} src={(id) => `${supabaseEnv().url}/storage/v1/object/public/shared-photos/${sharedPath(p.project_id, p.folder, id)}`} />
      <footer className="small mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-5 pb-10 print:mx-0 print:mt-5 print:max-w-none print:p-0">
        <p>Kept with <b className="text-ink">Logged</b>, a free place for your projects.</p>
        <PrintButton />
      </footer>
    </>
  );
}
