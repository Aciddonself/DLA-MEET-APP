import { NextResponse } from "next/server";
import { db } from "@/db";
import { usageEvents, rooms, participantSessions, organizations, studyMaterials } from "@/db/schema";
import { desc, eq, isNull, sql } from "drizzle-orm";
import { ensureDemoData } from "@/lib/seed";
import { isOwnerSession } from "@/lib/owner-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isOwnerSession())) {
    return NextResponse.json({ error: "Owner access only." }, { status: 401 });
  }
  await ensureDemoData();
  const [org] = await db.select().from(organizations).orderBy(desc(organizations.createdAt)).limit(1);
  if (!org) return NextResponse.json({ error: "No organization" }, { status: 404 });
  const events = await db.select().from(usageEvents).where(eq(usageEvents.orgId, org.id));
  const activeRooms = await db.select().from(rooms).where(eq(rooms.orgId, org.id));
  const active = await db.select().from(participantSessions).where(eq(participantSessions.orgId, org.id));
  const materials = await db.select().from(studyMaterials).where(eq(studyMaterials.orgId, org.id));
  const total = events.reduce((sum, e) => sum + e.quantity, 0);
  const participantMinutes = events.filter((e) => e.metricType === "participant_minute").reduce((s, e) => s + e.quantity, 0);
  const recordingMinutes = events.filter((e) => e.metricType === "recording_minute").reduce((s, e) => s + e.quantity, 0);
  const chart = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(); date.setUTCDate(date.getUTCDate() - (6 - i));
    const key = date.toISOString().slice(0, 10);
    const value = events.filter((e) => e.metricType === "participant_minute" && e.recordedAt.toISOString().slice(0, 10) === key).reduce((s, e) => s + e.quantity, 0);
    return { day: date.toLocaleDateString("en-US", { weekday: "short" }), value: Math.round(value) };
  });
  return NextResponse.json({
    organization: { name: org.name, slug: org.slug, plan: org.planTier },
    stats: { participantMinutes: Math.round(participantMinutes), activeParticipants: active.filter((s) => !s.leftAt).length, rooms: activeRooms.length, recordingMinutes: Math.round(recordingMinutes), materials: materials.length, estimatedCost: Math.round(total * 0.004 * 100) / 100 },
    chart,
    recentRooms: activeRooms.map((r) => ({ id: r.id, title: r.title, status: r.status, participants: active.filter((s) => s.roomId === r.id && !s.leftAt).length })),
    ledger: events.slice(-8).reverse().map((e) => ({ id: e.id, metric: e.metricType, quantity: e.quantity, at: e.recordedAt, billed: e.billed })),
  });
}
