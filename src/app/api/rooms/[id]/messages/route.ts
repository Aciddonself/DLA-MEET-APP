import { NextResponse } from "next/server";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { asc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const messages = await db.select().from(chatMessages).where(eq(chatMessages.roomId, id)).orderBy(asc(chatMessages.createdAt));
  return NextResponse.json({ messages });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const text = String(body.body || "").trim().slice(0, 4000);
  if (!text) return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
  const [message] = await db.insert(chatMessages).values({
    roomId: id, externalUserId: String(body.externalUserId || "guest"), displayName: String(body.displayName || "Guest"), body: text,
  }).returning();
  return NextResponse.json({ message }, { status: 201 });
}
