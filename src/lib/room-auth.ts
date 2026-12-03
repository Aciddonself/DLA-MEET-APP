import { NextResponse } from "next/server";
import { jwtSecret, verifyJwt } from "@/lib/auth";
export type RoomRole = "host" | "moderator" | "participant" | "viewer";
export type RoomIdentity = { userId: string; displayName: string; role: RoomRole; roomId: string };
export function authorizeRoom(request: Request, roomId: string): RoomIdentity | NextResponse {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return NextResponse.json({ error: "Bearer room token required" }, { status: 401 });
  const payload = verifyJwt(token, jwtSecret()); const role = String(payload?.role || "");
  if (!payload || String(payload.room_id || "") !== roomId || !payload.sub || !["host", "moderator", "participant", "viewer"].includes(role))
    return NextResponse.json({ error: "Invalid, expired, or out-of-scope room token" }, { status: 401 });
  return { userId: String(payload.sub), displayName: String(payload.name || "Guest"), role: role as RoomRole, roomId };
}
export function isRoomIdentity(value: RoomIdentity | NextResponse): value is RoomIdentity { return !(value instanceof NextResponse); }
