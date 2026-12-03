import { NextResponse } from "next/server";
import { db } from "@/db";
import { whiteboardStates } from "@/db/schema";
import { eq } from "drizzle-orm";
import { authorizeRoom, isRoomIdentity } from "@/lib/room-auth";
export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const identity = authorizeRoom(request, id);
  if (!isRoomIdentity(identity)) return identity;
  const [state] = await db.select().from(whiteboardStates).where(eq(whiteboardStates.roomId, id)).limit(1);
  return NextResponse.json({ state: state?.state || null, updated_at: state?.updatedAt || null });
}
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const identity = authorizeRoom(request, id);
  if (!isRoomIdentity(identity)) return identity;
  if (identity.role === "viewer") return NextResponse.json({ error: "Viewers cannot edit the whiteboard" }, { status: 403 });
  const body = await request.json();
  if (typeof body.state !== "string" || body.state.length > 5_000_000) return NextResponse.json({ error: "Invalid CRDT state" }, { status: 400 });
  await db.insert(whiteboardStates).values({ roomId: id, state: body.state }).onConflictDoUpdate({ target: whiteboardStates.roomId, set: { state: body.state, updatedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
