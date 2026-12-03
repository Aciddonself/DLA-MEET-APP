import { NextResponse, type NextRequest } from "next/server";
import {
  getOwnerEmail,
  getSupabaseAuthConfig,
  OWNER_ACCESS_COOKIE,
  OWNER_REFRESH_COOKIE,
  ownerCookieOptions,
  refreshSupabaseSession,
  verifySupabaseAccessToken,
  type OwnerSession,
} from "@/lib/owner-auth";

function setSessionCookies(response: NextResponse, session: OwnerSession) {
  response.cookies.set(OWNER_ACCESS_COOKIE, session.access_token, ownerCookieOptions(Math.max(60, session.expires_in)));
  response.cookies.set(OWNER_REFRESH_COOKIE, session.refresh_token, ownerCookieOptions(60 * 60 * 24 * 30));
}

function clearSessionCookies(response: NextResponse) {
  response.cookies.set(OWNER_ACCESS_COOKIE, "", ownerCookieOptions(0));
  response.cookies.set(OWNER_REFRESH_COOKIE, "", ownerCookieOptions(0));
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isApi = pathname.startsWith("/api/admin/");
  if (pathname === "/admin/login" || pathname.startsWith("/api/admin/auth/")) {
    return NextResponse.next({ request });
  }

  const config = getSupabaseAuthConfig();
  const ownerEmail = getOwnerEmail();
  if (!config || !ownerEmail) {
    if (isApi) return NextResponse.json({ error: "Owner authentication is not configured." }, { status: 503 });
    return NextResponse.redirect(new URL("/admin/login?setup=1", request.url));
  }

  try {
    let accessToken = request.cookies.get(OWNER_ACCESS_COOKIE)?.value;
    const refreshToken = request.cookies.get(OWNER_REFRESH_COOKIE)?.value;
    let session: OwnerSession | null = null;
    let user = accessToken ? await verifySupabaseAccessToken(accessToken) : null;

    if (!user && refreshToken) {
      session = await refreshSupabaseSession(refreshToken);
      if (session) {
        accessToken = session.access_token;
        user = await verifySupabaseAccessToken(accessToken);
      }
    }

    if (user?.email?.trim().toLowerCase() === ownerEmail && accessToken) {
      if (session) request.cookies.set(OWNER_ACCESS_COOKIE, session.access_token);
      const response = NextResponse.next({ request });
      if (session) setSessionCookies(response, session);
      return response;
    }

    if (isApi) {
      const status = user ? 403 : 401;
      const response = NextResponse.json({ error: status === 403 ? "Owner access only." : "Sign in required." }, { status });
      clearSessionCookies(response);
      return response;
    }
    const destination = new URL("/admin/login", request.url);
    if (user) destination.searchParams.set("reason", "owner");
    const response = NextResponse.redirect(destination);
    clearSessionCookies(response);
    return response;
  } catch {
    if (isApi) return NextResponse.json({ error: "Owner authentication is temporarily unavailable." }, { status: 503 });
    return NextResponse.redirect(new URL("/admin/login?reason=unavailable", request.url));
  }
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
