import { db } from "@/db";
import { organizations, rooms, studyMaterials, participantSessions, usageEvents, chatMessages } from "@/db/schema";
import { eq } from "drizzle-orm";
import { DEMO_ORG_SLUG, DEMO_ROOM_CONTEXT, DEMO_MESSAGES_FALLBACK } from "@/lib/seed-constants";
import { getDemoApiKey, hashApiKey } from "@/lib/auth";

let seedPromise: Promise<void> | null = null;

async function seed() {
  const demoApiKey = getDemoApiKey();
  if (!demoApiKey) return;
  const existing = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, DEMO_ORG_SLUG)).limit(1);
  if (existing.length) {
    if (process.env.DLA_DEMO_API_KEY) await db.update(organizations).set({ apiKeyHash: hashApiKey(demoApiKey) }).where(eq(organizations.slug, DEMO_ORG_SLUG));
    return;
  }

  const [org] = await db.insert(organizations).values({
    name: "Northstar Academy",
    slug: DEMO_ORG_SLUG,
    planTier: "campus",
    apiKeyHash: hashApiKey(demoApiKey),
    webhookUrl: process.env.DLA_WEBHOOK_URL || null,
  }).returning();

  const [room] = await db.insert(rooms).values({
    orgId: org.id,
    externalContextId: DEMO_ROOM_CONTEXT,
    title: "CS 101 · Week 3 Lab",
    maxParticipants: 50,
    settings: { waitingRoom: false, chatEnabled: true, screenShareLocked: false },
  }).returning();

  await db.insert(studyMaterials).values([
    { roomId: room.id, orgId: org.id, uploadedByExternalId: "maya", fileName: "Human-centered design.pdf", mimeType: "application/pdf", fileSizeBytes: 2516582, storageKey: "demo/human-centered-design.pdf", isPinned: true },
    { roomId: room.id, orgId: org.id, uploadedByExternalId: "amara", fileName: "Research synthesis.key", mimeType: "application/vnd.apple.keynote", fileSizeBytes: 8493465, storageKey: "demo/research-synthesis.key", isPinned: false },
    { roomId: room.id, orgId: org.id, uploadedByExternalId: "noah", fileName: "Lab instructions.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileSizeBytes: 188416, storageKey: "demo/lab-instructions.docx", isPinned: false },
  ]);

  const people = [
    ["maya", "Maya Chen", "host"], ["noah", "Noah Williams", "participant"],
    ["amara", "Amara Okafor", "moderator"], ["ethan", "Ethan Park", "participant"],
  ] as const;
  await db.insert(participantSessions).values(people.map(([externalUserId, displayName, role], i) => ({
    roomId: room.id, orgId: org.id, externalUserId, displayName, role,
    joinedAt: new Date(Date.now() - (i + 1) * 9 * 60_000), screenShareSeconds: i === 0 ? 312 : 0,
  })));

  await db.insert(chatMessages).values(DEMO_MESSAGES_FALLBACK.map((message) => ({ ...message, roomId: room.id })));

  const metrics = ["participant_minute", "screen_share_minute", "recording_minute", "storage_gb_hour"] as const;
  const values = Array.from({ length: 30 }, (_, day) => {
    const date = new Date(); date.setUTCDate(date.getUTCDate() - (29 - day));
    return metrics.map((metricType, i) => ({
      orgId: org.id, roomId: room.id, metricType,
      quantity: Math.round((55 + ((day * 17 + i * 31) % 95)) * 100) / 100,
      recordedAt: new Date(date.getTime() + (i + 1) * 60_000), billed: day < 28,
    }));
  }).flat();
  await db.insert(usageEvents).values(values);
}

export async function ensureDemoData() {
  if (!seedPromise) seedPromise = seed().catch((error) => { seedPromise = null; throw error; });
  await seedPromise;
}
