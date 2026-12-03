import { NextResponse } from "next/server";
import { db } from "@/db";
import { organizations, rooms, participantSessions } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { hashApiKey, signJwt, jwtSecret } from "@/lib/auth";
import { ensureDemoData } from "@/lib/seed";
import { DEMO_API_KEY } from "@/lib/seed-constants";
import { turnIceServers } from "@/lib/turn";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await ensureDemoData();
    const body = await request.json();
    const apiKey = request.headers.get("x-api-key") || body.api_key;
    if (!apiKey) return NextResponse.json({ error: "x-api-key is required" }, { status: 401 });
    if (process.env.NODE_ENV === "production" && apiKey === DEMO_API_KEY) return NextResponse.json({ error: "Demo API keys are disabled in production" }, { status: 401 });

    const [org] = await db.select().from(organizations).where(eq(organizations.apiKeyHash, hashApiKey(apiKey))).limit(1);
    if (!org) return NextResponse.json({ error: "Invalid organization API key" }, { status: 401 });

    const identity = body.user || body.identity || {};
    const externalUserId = String(identity.external_user_id || identity.id || "demo-user");
    const displayName = String(identity.display_name || identity.name || "Guest");
    const role = ["host", "moderator", "participant", "viewer"].includes(identity.role) ? identity.role : "participant";
    const externalContextId = String(body.external_context_id || "cs101-week3-lab");

    const [room] = await db.insert(rooms).values({
      orgId: org.id, externalContextId, title: body.room_title || "Untitled meeting", maxParticipants: body.max_participants || 50,
    }).onConflictDoUpdate({
      target: [rooms.orgId, rooms.externalContextId],
      set: { title: body.room_title || undefined, status: "active" },
    }).returning();

    await db.insert(participantSessions).values({ roomId: room.id, orgId: org.id, externalUserId, displayName, role });

    const joinToken = signJwt({ sub: externalUserId, name: displayName, role, org_id: org.id, room_id: room.id, context: externalContextId }, jwtSecret(), 3600);
    let livekitToken: string | null = null;
    if (process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET) {
      livekitToken = signJwt({
        iss: process.env.LIVEKIT_API_KEY, sub: externalUserId, name: displayName,
        video: { roomJoin: true, room: room.id, canPublish: role !== "viewer", canSubscribe: true, canPublishData: true },
      }, process.env.LIVEKIT_API_SECRET, 3600);
    }
    return NextResponse.json({ room_id: room.id, external_context_id: externalContextId, user: { id: externalUserId, name: displayName, role }, join_token: joinToken, livekit_url: process.env.LIVEKIT_URL || null, livekit_token: livekitToken, ice_servers: turnIceServers(externalUserId), expires_in: 3600 });
  } catch (error) {
    console.error("Token mint failed", error);
    return NextResponse.json({ error: "Could not create room token" }, { status: 500 });
  }
}
