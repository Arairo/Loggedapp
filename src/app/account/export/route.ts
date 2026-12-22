import { must, serverClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof serverClient>>;

// Supabase returns at most 1,000 rows at a time, so read in pages.
async function all(db: Db, table: string) {
  const rows: unknown[] = [];
  for (;;) {
    const page = must(await db.from(table).select("*").order("created_at").order("id").range(rows.length, rows.length + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

export async function GET() {
  const db = await serverClient();
  const tables = ["projects", "entries", "media", "parts", "links"];
  const data = Object.fromEntries(await Promise.all(tables.map(async (t) => [t, await all(db, t)])));
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="logged-projects.json"', "cache-control": "no-store" },
  });
}
