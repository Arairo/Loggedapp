import { NextResponse, type NextRequest } from "next/server";
import { serverClient } from "@/lib/supabase/server";

// Where Google and the emailed link send people back to.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  if (q.get("error_code") === "signup_disabled") return to("/sign-in?problem=closed");
  if (q.get("error") === "access_denied" && !q.get("error_code")) return to("/sign-in"); // they pressed Cancel at Google
  const supabase = await serverClient();
  const code = q.get("code");
  const hash = q.get("token_hash");
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : hash
      ? await supabase.auth.verifyOtp({ type: "email", token_hash: hash })
      : { error: true };
  return to(error ? "/sign-in?problem=link" : "/auth/next");
}
