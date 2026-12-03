import { NextResponse } from "next/server";
import { db } from "@/db";
import { participantSessions, usageEvents } from "@/db/schema";
import { and, desc, eq, isNull } from "drizzle-orm";
import { authorizeRoom, isRoomIdentity } from "@/lib/room-auth";
export const dynamic = "force-dynamic";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const identity = authorizeRoom(request, id);
  if (!isRoomIdentity(identity)) return identity;
  const body = await request.json().catch(() => ({}));
  const [session] = await db.select().from(participantSessions).where(and(eq(participantSessions.roomId, id), eq(participantSessions.externalUserId, identity.userId), isNull(participantSessions.leftAt))).orderBy(desc(participantSessions.joinedAt)).limit(1);
  if (!session) return NextResponse.json({ ok: true, metered: false });
  const now = new Date(); const secondsElapsed = Math.max(0, Math.ceil((now.getTime() - session.joinedAt.getTime()) / 1000));
  const minutes = Math.max(1 / 60, secondsElapsed / 60); const screenSeconds = Math.min(Math.max(0, Number(body.screenShareSeconds) || 0), secondsElapsed);
  await db.transaction(async (tx) => {
    await tx.update(participantSessions).set({ leftAt: now, screenShareSeconds: screenSeconds }).where(eq(participantSessions.id, session.id));
    await tx.insert(usageEvents).values({ orgId: session.orgId, roomId: session.roomId, metricType: "participant_minute", quantity: Math.round(minutes * 10000) / 10000 });
    const shareMinutes = screenSeconds / 60;
    if (shareMinutes > 0) await tx.insert(usageEvents).values({ orgId: session.orgId, roomId: session.roomId, metricType: "screen_share_minute", quantity: Math.round(shareMinutes * 10000) / 10000 });
  });
  return NextResponse.json({ ok: true, metered: true, participant_minutes: minutes });
}
