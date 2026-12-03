import { pgTable, uuid, text, timestamp, integer, bigint, jsonb, boolean, uniqueIndex, index, real } from "drizzle-orm/pg-core";

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  planTier: text("plan_tier").notNull().default("starter"),
  apiKeyHash: text("api_key_hash").notNull(),
  webhookUrl: text("webhook_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const rooms = pgTable("rooms", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  externalContextId: text("external_context_id").notNull(),
  title: text("title").notNull(),
  status: text("status").notNull().default("active"),
  maxParticipants: integer("max_participants").notNull().default(50),
  settings: jsonb("settings").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("rooms_org_context_unique").on(table.orgId, table.externalContextId),
  index("rooms_org_idx").on(table.orgId),
]).enableRLS();

export const studyMaterials = pgTable("study_materials", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  uploadedByExternalId: text("uploaded_by_external_id").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  fileSizeBytes: bigint("file_size_bytes", { mode: "number" }).notNull(),
  storageKey: text("storage_key").notNull(),
  isPinned: boolean("is_pinned").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("study_materials_storage_key_unique").on(table.storageKey), index("materials_room_idx").on(table.roomId), index("study_materials_org_idx").on(table.orgId)]).enableRLS();

export const participantSessions = pgTable("participant_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  externalUserId: text("external_user_id").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role").notNull().default("participant"),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  leftAt: timestamp("left_at", { withTimezone: true }),
  screenShareSeconds: integer("screen_share_seconds").notNull().default(0),
}, (table) => [index("sessions_room_idx").on(table.roomId)]).enableRLS();

export const usageEvents = pgTable("usage_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id),
  roomId: uuid("room_id").references(() => rooms.id),
  metricType: text("metric_type").notNull(),
  quantity: real("quantity").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  billed: boolean("billed").notNull().default(false),
}, (table) => [index("usage_org_date_idx").on(table.orgId, table.recordedAt), index("usage_events_room_idx").on(table.roomId)]).enableRLS();

export const chatMessages = pgTable("chat_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  externalUserId: text("external_user_id").notNull(),
  displayName: text("display_name").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("chat_room_idx").on(table.roomId)]).enableRLS();

export const whiteboardStates = pgTable("whiteboard_states", {
  roomId: uuid("room_id").primaryKey().references(() => rooms.id, { onDelete: "cascade" }),
  state: text("state").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export type Organization = typeof organizations.$inferSelect;
export type Room = typeof rooms.$inferSelect;
export type StudyMaterial = typeof studyMaterials.$inferSelect;
export type ParticipantSession = typeof participantSessions.$inferSelect;
export type UsageEvent = typeof usageEvents.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
