import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getDemoApiKey } from "@/lib/auth";
import { POST as mintRoomToken } from "@/app/api/v1/rooms/token/route";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const windows = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000;
const LIMIT = 12;

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" && process.env.DLA_PUBLIC_DEMO_ENABLED !== "true") {
    return NextResponse.json({ error: "Public demo rooms are disabled" }, { status: 404 });
  }
  const apiKey = getDemoApiKey();
  if (!apiKey) return NextResponse.json({ error: "Demo service is not configured" }, { status: 503 });

  const address = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  if (windows.size > 5000) for (const [key, entry] of windows) if (entry.resetAt <= now) windows.delete(key);
  const window = windows.get(address);
  if (window && window.resetAt > now && window.count >= LIMIT) {
    return NextResponse.json({ error: "Too many demo room requests. Try again shortly." }, { status: 429, headers: { "Retry-After": String(Math.ceil((window.resetAt - now) / 1000)) } });
  }
  if (!window || window.resetAt <= now) windows.set(address, { count: 1, resetAt: now + WINDOW_MS });
  else window.count += 1;

  const body = await request.json().catch(() => ({}));
  const displayName = String(body.user?.display_name || body.display_name || "Maya Chen").trim().slice(0, 60) || "Maya Chen";
  const internalRequest = new Request(new URL("/api/v1/rooms/token", request.url), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey },
    body: JSON.stringify({
      external_context_id: `public-demo-${randomUUID()}`,
      room_title: "DLA-Meet public demo",
      user: { external_user_id: "maya", display_name: displayName, role: "host" },
    }),
  });
  return mintRoomToken(internalRequest);
}
