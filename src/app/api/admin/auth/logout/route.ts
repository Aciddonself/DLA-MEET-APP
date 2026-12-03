import { NextResponse } from "next/server";
import {
  getSupabaseAuthConfig,
  OWNER_ACCESS_COOKIE,
  OWNER_REFRESH_COOKIE,
  ownerCookieOptions,
} from "@/lib/owner-auth";
import { cookies } from "next/headers";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const config = getSupabaseAuthConfig();
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(OWNER_ACCESS_COOKIE)?.value;
  if (config && accessToken) {
    try {
      await fetch(`${config.url}/auth/v1/logout`, {
        method: "POST",
        headers: { apikey: config.key, Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
    } catch {
      // Local cookies are still cleared if the Auth server is unreachable.
    }
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(OWNER_ACCESS_COOKIE, "", ownerCookieOptions(0));
  response.cookies.set(OWNER_REFRESH_COOKIE, "", ownerCookieOptions(0));
  return response;
}
