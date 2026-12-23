import { NextResponse, type NextRequest } from "next/server";
import { NEXT, safeNext } from "@/lib/next";
import { must, serverClient } from "@/lib/supabase/server";

// After signing in: set up a new account first, then carry on to the page you were heading for.
export async function GET(request: NextRequest) {
  const db = await serverClient();
  const { data } = await db.auth.getUser();
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  if (!data.user) return to("/sign-in");
  if (!must(await db.from("profiles").select("id").eq("id", data.user.id)).length) return to("/welcome");
  const answer = to(safeNext(request.cookies.get(NEXT)?.value));
  answer.cookies.delete(NEXT);
  return answer;
}
