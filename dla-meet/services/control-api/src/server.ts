import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { Pool } from "pg";
import { createClient } from "redis";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { organizations, rooms, studyMaterials, participantSessions, usageEvents, chatMessages, whiteboardStates } from "./schema";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
const redis = createClient({ url: process.env.REDIS_URL || "redis://localhost:6379" });
redis.on("error", (error) => console.error("Redis", error));
await redis.connect();
const app = Fastify({ logger: true, bodyLimit: 55 * 1024 * 1024 });
await app.register(cors, { origin: process.env.CORS_ORIGIN?.split(",") || true });
await app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } });
await app.register(rateLimit, { max: 120, timeWindow: "1 minute", redis });

const jwtSecret = new TextEncoder().encode(process.env.JWT_SECRET || "change-me");
const s3 = new S3Client({ endpoint: process.env.S3_ENDPOINT || "http://localhost:9000", region: process.env.S3_REGION || "us-east-1", forcePathStyle: true, credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID || "minioadmin", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "minioadmin" } });
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

app.get("/health", async () => ({ ok: true, service: "dla-control-api", version: "0.1.0" }));

app.post("/v1/rooms/token", async (request, reply) => {
  const body = request.body as { api_key?: string; external_context_id?: string; room_title?: string; max_participants?: number; user?: { external_user_id?: string; display_name?: string; role?: string } };
  const apiKey = request.headers["x-api-key"] || body.api_key;
  if (!apiKey) return reply.code(401).send({ error: "x-api-key required" });
  const [org] = await db.select().from(organizations).where(eq(organizations.apiKeyHash, hash(String(apiKey)))).limit(1);
  if (!org) return reply.code(401).send({ error: "Invalid API key" });
  const role = ["host", "moderator", "participant", "viewer"].includes(body.user?.role || "") ? body.user!.role! : "participant";
  const identity = { externalUserId: body.user?.external_user_id || crypto.randomUUID(), displayName: body.user?.display_name || "Guest", role };
  const [room] = await db.insert(rooms).values({ orgId: org.id, externalContextId: body.external_context_id || crypto.randomUUID(), title: body.room_title || "Untitled room", maxParticipants: body.max_participants || 50 })
    .onConflictDoUpdate({ target: [rooms.orgId, rooms.externalContextId], set: { title: body.room_title || undefined, status: "active" } }).returning();
  const [session] = await db.insert(participantSessions).values({ roomId: room.id, orgId: org.id, ...identity }).returning();
  await redis.hSet(`presence:${room.id}`, identity.externalUserId, JSON.stringify({ name: identity.displayName, role, sessionId: session.id, joinedAt: session.joinedAt }));
  await redis.publish(`room:${room.id}`, JSON.stringify({ type: "participant-joined", user: identity }));
  const joinToken = await new SignJWT({ org_id: org.id, room_id: room.id, role }).setProtectedHeader({ alg: "HS256" }).setSubject(identity.externalUserId).setIssuedAt().setExpirationTime("1h").sign(jwtSecret);
  let livekitToken: string | null = null;
  if (process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET) {
    livekitToken = await new SignJWT({ video: { roomJoin: true, room: room.id, canPublish: role !== "viewer", canSubscribe: true, canPublishData: true } })
      .setProtectedHeader({ alg: "HS256" }).setSubject(identity.externalUserId).setIssuedAt().setExpirationTime("1h").sign(new TextEncoder().encode(process.env.LIVEKIT_API_SECRET));
  }
  return { room_id: room.id, join_token: joinToken, livekit_url: process.env.LIVEKIT_URL || null, livekit_token: livekitToken, expires_in: 3600 };
});

app.post("/v1/rooms/join", async (request, reply) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) return reply.code(401).send({ error: "Bearer join token required" });
  let payload: Record<string, unknown>;
  try { payload = await jwtVerify(authorization.slice(7), jwtSecret) as unknown as Record<string, unknown>; }
  catch { return reply.code(401).send({ error: "Invalid or expired join token" }); }
  if (!payload.room_id || !payload.sub) return reply.code(401).send({ error: "Invalid token claims" });
  const [room] = await db.select().from(rooms).where(eq(rooms.id, String(payload.room_id))).limit(1);
  if (!room || room.status === "ended") return reply.code(404).send({ error: "Room is not available" });
  await db.insert(participantSessions).values({ roomId: room.id, orgId: room.orgId, externalUserId: String(payload.sub), displayName: String(payload.name || "Guest"), role: String(payload.role || "participant") });
  let livekitToken: string | null = null;
  if (process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET) {
    livekitToken = await new SignJWT({ video: { roomJoin: true, room: room.id, canPublish: payload.role !== "viewer", canSubscribe: true, canPublishData: true } }).setProtectedHeader({ alg: "HS256" }).setSubject(String(payload.sub)).setIssuedAt().setExpirationTime("1h").sign(new TextEncoder().encode(process.env.LIVEKIT_API_SECRET));
  }
  return { room_id: room.id, external_context_id: room.externalContextId, user: { id: payload.sub, name: payload.name, role: payload.role }, livekit_url: process.env.LIVEKIT_URL || null, livekit_token: livekitToken };
});

app.get("/v1/rooms/:id/messages", async (request) => {
  const { id } = request.params as { id: string };
  return { messages: await db.select().from(chatMessages).where(eq(chatMessages.roomId, id)).orderBy(asc(chatMessages.createdAt)) };
});
app.post("/v1/rooms/:id/messages", async (request, reply) => {
  const { id } = request.params as { id: string }; const body = request.body as { body?: string; displayName?: string; externalUserId?: string };
  if (!body.body?.trim()) return reply.code(400).send({ error: "Message required" });
  const [message] = await db.insert(chatMessages).values({ roomId: id, body: body.body.slice(0, 4000), displayName: body.displayName || "Guest", externalUserId: body.externalUserId || "guest" }).returning();
  await redis.publish(`room:${id}`, JSON.stringify({ type: "chat", message }));
  return reply.code(201).send({ message });
});

app.post("/v1/rooms/:id/materials/presign", async (request) => {
  const { id } = request.params as { id: string }; const body = request.body as { file_name: string; mime_type: string; file_size_bytes: number };
  if (!body.file_name || body.file_size_bytes > 50 * 1024 * 1024) throw new Error("Invalid file metadata");
  const key = `${id}/${crypto.randomUUID()}-${body.file_name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const uploadUrl = await getSignedUrl(s3, new PutObjectCommand({ Bucket: process.env.S3_BUCKET || "dla-meet", Key: key, ContentType: body.mime_type }), { expiresIn: 300 });
  return { upload_url: uploadUrl, key, expires_in: 300 };
});
app.post("/v1/rooms/:id/materials", async (request) => {
  const { id } = request.params as { id: string }; const body = request.body as { key: string; file_name: string; mime_type: string; file_size_bytes: number; uploaded_by: string };
  const [room] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1); if (!room) throw new Error("Room not found");
  const [material] = await db.insert(studyMaterials).values({ roomId: id, orgId: room.orgId, uploadedByExternalId: body.uploaded_by, fileName: body.file_name, mimeType: body.mime_type, fileSizeBytes: body.file_size_bytes, storageKey: body.key }).returning();
  await redis.publish(`room:${id}`, JSON.stringify({ type: "material-uploaded", material }));
  return material;
});
app.post("/v1/rooms/:id/materials/upload", async (request) => {
  const { id } = request.params as { id: string }; const data = await request.file(); if (!data) throw new Error("File required");
  const key = `${id}/${crypto.randomUUID()}-${data.filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  await s3.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET || "dla-meet", Key: key, ContentType: data.mimetype, Body: data.file }), { abortSignal: undefined });
  const [room] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
  const [material] = await db.insert(studyMaterials).values({ roomId: id, orgId: room.orgId, uploadedByExternalId: "api", fileName: data.filename, mimeType: data.mimetype, fileSizeBytes: Number(data.file.bytesRead), storageKey: key }).returning();
  return material;
});
app.get("/v1/rooms/:id/materials", async (request) => {
  const { id } = request.params as { id: string };
  return { materials: await db.select().from(studyMaterials).where(eq(studyMaterials.roomId, id)).orderBy(desc(studyMaterials.isPinned), desc(studyMaterials.createdAt)) };
});
app.get("/v1/materials/:id/download", async (request, reply) => {
  const { id } = request.params as { id: string }; const [material] = await db.select().from(studyMaterials).where(eq(studyMaterials.id, id)).limit(1); if (!material) return reply.code(404).send({ error: "Not found" });
  const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: process.env.S3_BUCKET || "dla-meet", Key: material.storageKey }), { expiresIn: 300 });
  return reply.redirect(url);
});

app.get("/v1/rooms/:id/whiteboard", async (request) => {
  const { id } = request.params as { id: string }; const [state] = await db.select().from(whiteboardStates).where(eq(whiteboardStates.roomId, id)).limit(1); return { state: state?.state || null, updated_at: state?.updatedAt || null };
});
app.put("/v1/rooms/:id/whiteboard", async (request) => {
  const { id } = request.params as { id: string }; const { state } = request.body as { state: string };
  if (!state || state.length > 5_000_000) throw new Error("Invalid CRDT state");
  await db.insert(whiteboardStates).values({ roomId: id, state }).onConflictDoUpdate({ target: whiteboardStates.roomId, set: { state, updatedAt: new Date() } });
  await redis.publish(`room:${id}`, JSON.stringify({ type: "whiteboard-update", state }));
  return { ok: true };
});

app.post("/v1/rooms/:id/leave", async (request) => {
  const { id } = request.params as { id: string }; const body = request.body as { external_user_id: string; screen_share_seconds?: number };
  const [session] = await db.select().from(participantSessions).where(and(eq(participantSessions.roomId, id), eq(participantSessions.externalUserId, body.external_user_id), isNull(participantSessions.leftAt))).orderBy(desc(participantSessions.joinedAt)).limit(1);
  if (!session) return { ok: true, metered: false };
  const now = new Date(); const minutes = Math.max(1 / 60, (now.getTime() - session.joinedAt.getTime()) / 60000);
  await db.transaction(async (tx) => {
    await tx.update(participantSessions).set({ leftAt: now, screenShareSeconds: body.screen_share_seconds || 0 }).where(eq(participantSessions.id, session.id));
    await tx.insert(usageEvents).values({ orgId: session.orgId, roomId: id, metricType: "participant_minute", quantity: minutes });
    if (body.screen_share_seconds) await tx.insert(usageEvents).values({ orgId: session.orgId, roomId: id, metricType: "screen_share_minute", quantity: body.screen_share_seconds / 60 });
  });
  await redis.hDel(`presence:${id}`, body.external_user_id); await redis.publish(`room:${id}`, JSON.stringify({ type: "participant-left", user_id: body.external_user_id }));
  return { ok: true, metered: true, participant_minutes: minutes };
});

app.post("/webhooks/sfu", async (request, reply) => {
  const secret = process.env.SFU_WEBHOOK_SECRET; if (!secret) return reply.code(503).send({ error: "Webhook not configured" });
  const raw = JSON.stringify(request.body); const signature = String(request.headers["x-dla-signature"] || ""); const expected = createHmac("sha256", secret).update(raw).digest("hex");
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return reply.code(401).send({ error: "Invalid signature" });
  const event = request.body as { org_slug: string; room_id?: string; metric_type: string; quantity: number };
  if (!["participant_minute", "screen_share_minute", "recording_minute", "storage_gb_hour"].includes(event.metric_type) || !Number.isFinite(event.quantity)) return reply.code(400).send({ error: "Invalid event" });
  const [org] = await db.select().from(organizations).where(eq(organizations.slug, event.org_slug)).limit(1); if (!org) return reply.code(404).send({ error: "Unknown organization" });
  await db.insert(usageEvents).values({ orgId: org.id, roomId: event.room_id || null, metricType: event.metric_type, quantity: event.quantity });
  return { ok: true };
});

app.get("/v1/rooms/:id/presence", async (request) => {
  const { id } = request.params as { id: string }; return { participants: await redis.hGetAll(`presence:${id}`) };
});

app.setErrorHandler((error, _request, reply) => { reply.code(error.statusCode || 500).send({ error: error.message }); });
const port = Number(process.env.PORT || 4000);
await app.listen({ host: "0.0.0.0", port });
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, async () => { await app.close(); await redis.quit(); await pool.end(); process.exit(0); });
