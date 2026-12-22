import { NextResponse, type NextRequest } from "next/server";
import { serverClient } from "@/lib/supabase/server";

// Used when the email contains a link instead of a code.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const supabase = await serverClient();
  const code = q.get("code");
  const hash = q.get("token_hash");
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : hash
      ? await supabase.auth.verifyOtp({ type: "email", token_hash: hash })
      : { error: true };
  return NextResponse.redirect(new URL(error ? "/sign-in?problem=link" : "/", request.url));
}
