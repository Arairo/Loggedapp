import { serverClient } from "@/lib/supabase/server";

// Your own photos. Supabase refuses anyone who can't open the project.
export async function GET(_: Request, { params }: { params: Promise<{ project: string; file: string }> }) {
  const { project, file } = await params;
  const missing = () => new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  if (!/^[0-9a-f-]{36}$/.test(project) || !/^[0-9a-f-]{36}(-s)?\.jpg$/.test(file)) return missing();
  const db = await serverClient();
  const { data, error } = await db.storage.from("project-photos").download(`${project}/${file}`);
  if (error || !data) return missing();
  // A photo never changes, so the phone can keep it. "private" stops anything in between from keeping it.
  return new Response(data, { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
