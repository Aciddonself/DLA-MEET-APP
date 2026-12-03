import { NextResponse } from "next/server";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { authorizeRoom, isRoomIdentity } from "@/lib/room-auth";
export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const identity = authorizeRoom(request, id);
  if (!isRoomIdentity(identity)) return identity;
  const messages = await db.select().from(chatMessages).where(eq(chatMessages.roomId, id)).orderBy(asc(chatMessages.createdAt));
  return NextResponse.json({ messages });
}
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const identity = authorizeRoom(request, id);
  if (!isRoomIdentity(identity)) return identity;
  if (identity.role === "viewer") return NextResponse.json({ error: "Viewers cannot send messages" }, { status: 403 });
  const body = await request.json(); const text = String(body.body || "").trim().slice(0, 4000);
  if (!text) return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
  const [message] = await db.insert(chatMessages).values({ roomId: id, externalUserId: identity.userId, displayName: identity.displayName, body: text }).returning();
  return NextResponse.json({ message }, { status: 201 });
}
