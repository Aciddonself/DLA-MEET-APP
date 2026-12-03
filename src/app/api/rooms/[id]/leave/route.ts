import { NextResponse } from "next/server";
import { db } from "@/db";
import { participantSessions, usageEvents } from "@/db/schema";
import { and, desc, eq, isNull } from "drizzle-orm";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const userId = String(body.externalUserId || "maya");
  const [session] = await db.select().from(participantSessions).where(and(eq(participantSessions.roomId, id), eq(participantSessions.externalUserId, userId), isNull(participantSessions.leftAt))).orderBy(desc(participantSessions.joinedAt)).limit(1);
  if (!session) return NextResponse.json({ ok: true, metered: false });
  const now = new Date();
  const minutes = Math.max(1 / 60, (now.getTime() - session.joinedAt.getTime()) / 60_000);
  await db.transaction(async (tx) => {
    await tx.update(participantSessions).set({ leftAt: now, screenShareSeconds: Math.max(session.screenShareSeconds, Number(body.screenShareSeconds) || 0) }).where(eq(participantSessions.id, session.id));
    await tx.insert(usageEvents).values({ orgId: session.orgId, roomId: session.roomId, metricType: "participant_minute", quantity: Math.round(minutes * 10000) / 10000 });
    const shareMinutes = Math.max(0, Number(body.screenShareSeconds) || 0) / 60;
    if (shareMinutes > 0) await tx.insert(usageEvents).values({ orgId: session.orgId, roomId: session.roomId, metricType: "screen_share_minute", quantity: Math.round(shareMinutes * 10000) / 10000 });
  });
  return NextResponse.json({ ok: true, metered: true, participant_minutes: minutes });
}
