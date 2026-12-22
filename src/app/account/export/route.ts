import { all } from "@/lib/data";
import { serverClient } from "@/lib/supabase/server";

export async function GET() {
  const db = await serverClient();
  const tables = ["projects", "entries", "media", "parts", "links", "steps"];
  const data = Object.fromEntries(await Promise.all(tables.map(async (t) => [t, await all(db, t)])));
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="logged-projects.json"', "cache-control": "no-store" },
  });
}
