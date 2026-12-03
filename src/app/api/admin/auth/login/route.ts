import { NextResponse } from "next/server";
import {
  getOwnerEmail,
  getSupabaseAuthConfig,
  OWNER_ACCESS_COOKIE,
  OWNER_REFRESH_COOKIE,
  ownerCookieOptions,
  verifySupabaseAccessToken,
  type OwnerSession,
} from "@/lib/owner-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const config = getSupabaseAuthConfig();
  const ownerEmail = getOwnerEmail();
  if (!config || !ownerEmail) {
    return NextResponse.json({ error: "Set the Supabase URL, publishable key, and OWNER_EMAIL first." }, { status: 503 });
  }

  let email = "";
  let password = "";
  try {
    const body = (await request.json()) as { email?: unknown; password?: unknown };
    if (typeof body.email === "string") email = body.email.trim().toLowerCase();
    if (typeof body.password === "string") password = body.password;
  } catch {
    return NextResponse.json({ error: "Enter your owner email and password." }, { status: 400 });
  }
  if (!email || email !== ownerEmail || !password || email.length > 320 || password.length > 1024) {
    return NextResponse.json({ error: "Unable to sign in with those credentials." }, { status: 401 });
  }

  try {
    const response = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: config.key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ error: "Unable to sign in with those credentials." }, { status: 401 });
    const session = (await response.json()) as Partial<OwnerSession>;
    if (!session.access_token || !session.refresh_token || !session.expires_in) {
      return NextResponse.json({ error: "Supabase did not return a valid session." }, { status: 502 });
    }
    const user = await verifySupabaseAccessToken(session.access_token);
    if (user?.email?.trim().toLowerCase() !== ownerEmail) {
      return NextResponse.json({ error: "This account is not configured as the DLA-Meet owner." }, { status: 403 });
    }

    const result = NextResponse.json({ ok: true });
    result.cookies.set(OWNER_ACCESS_COOKIE, session.access_token, ownerCookieOptions(Math.max(60, session.expires_in)));
    result.cookies.set(OWNER_REFRESH_COOKIE, session.refresh_token, ownerCookieOptions(60 * 60 * 24 * 30));
    return result;
  } catch {
    return NextResponse.json({ error: "Could not reach Supabase Auth." }, { status: 503 });
  }
}
