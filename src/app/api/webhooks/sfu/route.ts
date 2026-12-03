import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/db";
import { rooms, usageEvents } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { organizations } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.SFU_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook secret not configured" }, { status: 503 });
  const raw = await request.text();
  const signature = request.headers.get("x-dla-signature") || "";
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }
  let event: { metric_type?: string; quantity?: number | string; org_slug?: string; room_id?: string };
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 }); }
  const quantity = Number(event.quantity);
  if (!["participant_minute", "screen_share_minute", "recording_minute", "storage_gb_hour"].includes(event.metric_type || "") || !Number.isFinite(quantity) || quantity <= 0 || !event.org_slug) {
    return NextResponse.json({ error: "Invalid metering event" }, { status: 400 });
  }
  const [org] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, event.org_slug)).limit(1);
  if (!org) return NextResponse.json({ error: "Unknown organization" }, { status: 404 });
  if (event.room_id) {
    const [room] = await db.select({ id: rooms.id }).from(rooms).where(and(eq(rooms.id, event.room_id), eq(rooms.orgId, org.id))).limit(1);
    if (!room) return NextResponse.json({ error: "Room does not belong to organization" }, { status: 400 });
  }
  await db.insert(usageEvents).values({ orgId: org.id, roomId: event.room_id || null, metricType: event.metric_type!, quantity, billed: false });
  return NextResponse.json({ ok: true });
}
