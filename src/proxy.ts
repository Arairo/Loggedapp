import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { NEXT, nextCookie } from "@/lib/next";
import { supabaseEnv } from "@/lib/supabase/env";

// Keeps people signed in. Signed-out visitors see the front page at "/", and the sign-in page anywhere else.
export async function proxy(request: NextRequest) {
  const { url, key } = supabaseEnv();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    const { pathname, search } = request.nextUrl;
    if (pathname === "/") return NextResponse.rewrite(new URL("/about", request.url));
    const answer = NextResponse.redirect(new URL("/sign-in", request.url));
    answer.cookies.set(NEXT, pathname + search, nextCookie);
    return answer;
  }
  return response;
}

// Shared pages (/p/...) are left out on purpose: they never use cookies.
export const config = { matcher: ["/", "/welcome", "/add/:path*", "/search", "/deleted", "/projects/:path*", "/year/:path*", "/account/:path*", "/join/:path*"] };
