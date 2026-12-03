import { NextResponse } from "next/server";
import { db } from "@/db";
import { rooms, participantSessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { jwtSecret, signJwt, verifyJwt } from "@/lib/auth";
import { turnIceServers } from "@/lib/turn";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Bearer join token required" }, { status: 401 });
  const payload = verifyJwt(token, jwtSecret());
  if (!payload?.room_id || !payload.sub) return NextResponse.json({ error: "Invalid or expired join token" }, { status: 401 });
  const [room] = await db.select().from(rooms).where(eq(rooms.id, String(payload.room_id))).limit(1);
  if (!room || room.status === "ended") return NextResponse.json({ error: "Room is not available" }, { status: 404 });
  await db.insert(participantSessions).values({ roomId: room.id, orgId: room.orgId, externalUserId: String(payload.sub), displayName: String(payload.name || "Guest"), role: String(payload.role || "participant") });
  let livekitToken: string | null = null;
  if (process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET) {
    livekitToken = signJwt({ iss: process.env.LIVEKIT_API_KEY, sub: String(payload.sub), name: String(payload.name || "Guest"), video: { roomJoin: true, room: room.id, canPublish: payload.role !== "viewer", canSubscribe: true, canPublishData: true } }, process.env.LIVEKIT_API_SECRET, 3600);
  }
  return NextResponse.json({ room_id: room.id, external_context_id: room.externalContextId, user: { id: payload.sub, name: payload.name, role: payload.role }, livekit_url: process.env.LIVEKIT_URL || null, livekit_token: livekitToken, ice_servers: turnIceServers(String(payload.sub)) });
}
