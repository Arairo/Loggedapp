import { serverClient } from "@/lib/supabase/server";

// Your own photos. Supabase refuses anyone who can't open the project.
export async function GET(_: Request, { params }: { params: Promise<{ project: string; file: string }> }) {
  const { project, file } = await params;
  const missing = () => new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  if (!/^[0-9a-f-]{36}$/.test(project) || !/^[0-9a-f-]{36}(-s\.jpg|\.jpg|\.mp4)$/.test(file)) return missing();
  const db = await serverClient();
  // Videos are the one exception to "never a signed link": phones ask for them in pieces, which Supabase can do and this route can't.
  // The link is only made for someone who may open the project, and it stops working after an hour.
  if (file.endsWith(".mp4")) {
    const { data } = await db.storage.from("project-photos").createSignedUrl(`${project}/${file}`, 3600);
    return data ? new Response(null, { status: 302, headers: { location: data.signedUrl, "cache-control": "no-store" } }) : missing();
  }
  const { data, error } = await db.storage.from("project-photos").download(`${project}/${file}`);
  if (error || !data) return missing();
  // A photo never changes, so the phone can keep it. "private" stops anything in between from keeping it.
  return new Response(data, { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
