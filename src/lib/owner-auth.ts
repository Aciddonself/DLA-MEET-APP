import { cookies } from "next/headers";

export const OWNER_ACCESS_COOKIE = "dla-owner-access";
export const OWNER_REFRESH_COOKIE = "dla-owner-refresh";

export type OwnerSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

type SupabaseUser = { email?: string };

export function getSupabaseAuthConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

export function getOwnerEmail() {
  return process.env.OWNER_EMAIL?.trim().toLowerCase() || null;
}

function authHeaders(key: string, accessToken?: string) {
  return {
    apikey: key,
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
}

export async function verifySupabaseAccessToken(accessToken: string): Promise<SupabaseUser | null> {
  const config = getSupabaseAuthConfig();
  if (!config) return null;
  const response = await fetch(`${config.url}/auth/v1/user`, {
    headers: authHeaders(config.key, accessToken),
    cache: "no-store",
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`Supabase Auth returned ${response.status}`);
  const user = (await response.json()) as SupabaseUser;
  return typeof user.email === "string" ? user : null;
}

export async function refreshSupabaseSession(refreshToken: string): Promise<OwnerSession | null> {
  const config = getSupabaseAuthConfig();
  if (!config) return null;
  const response = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { ...authHeaders(config.key), "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
    cache: "no-store",
  });
  if (response.status === 400 || response.status === 401) return null;
  if (!response.ok) throw new Error(`Supabase Auth returned ${response.status}`);
  const session = (await response.json()) as Partial<OwnerSession>;
  if (!session.access_token || !session.refresh_token || !session.expires_in) return null;
  return session as OwnerSession;
}

export function ownerCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export async function isOwnerSession() {
  const ownerEmail = getOwnerEmail();
  if (!ownerEmail || !getSupabaseAuthConfig()) return false;
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get(OWNER_ACCESS_COOKIE)?.value;
    if (!accessToken) return false;
    const user = await verifySupabaseAccessToken(accessToken);
    return user?.email?.trim().toLowerCase() === ownerEmail;
  } catch {
    return false;
  }
}
