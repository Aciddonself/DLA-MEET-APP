import { pgTable, uuid, text, timestamp, integer, bigint, jsonb, boolean, uniqueIndex, index, real } from "drizzle-orm/pg-core";

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(), name: text("name").notNull(), slug: text("slug").notNull().unique(),
  planTier: text("plan_tier").notNull().default("starter"), apiKeyHash: text("api_key_hash").notNull(),
  webhookUrl: text("webhook_url"), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const rooms = pgTable("rooms", {
  id: uuid("id").primaryKey().defaultRandom(), orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  externalContextId: text("external_context_id").notNull(), title: text("title").notNull(), status: text("status").notNull().default("active"),
  maxParticipants: integer("max_participants").notNull().default(50), settings: jsonb("settings").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("rooms_org_context_unique").on(t.orgId, t.externalContextId), index("rooms_org_idx").on(t.orgId)]);
export const studyMaterials = pgTable("study_materials", {
  id: uuid("id").primaryKey().defaultRandom(), roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }), uploadedByExternalId: text("uploaded_by_external_id").notNull(),
  fileName: text("file_name").notNull(), mimeType: text("mime_type").notNull(), fileSizeBytes: bigint("file_size_bytes", { mode: "number" }).notNull(),
  storageKey: text("storage_key").notNull(), isPinned: boolean("is_pinned").notNull().default(false), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("materials_room_idx").on(t.roomId)]);
export const participantSessions = pgTable("participant_sessions", {
  id: uuid("id").primaryKey().defaultRandom(), roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }), externalUserId: text("external_user_id").notNull(),
  displayName: text("display_name").notNull(), role: text("role").notNull().default("participant"), joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  leftAt: timestamp("left_at", { withTimezone: true }), screenShareSeconds: integer("screen_share_seconds").notNull().default(0),
}, (t) => [index("sessions_room_idx").on(t.roomId)]);
export const usageEvents = pgTable("usage_events", {
  id: uuid("id").primaryKey().defaultRandom(), orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  roomId: uuid("room_id").references(() => rooms.id, { onDelete: "set null" }), metricType: text("metric_type").notNull(),
  quantity: real("quantity").notNull(), recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(), billed: boolean("billed").notNull().default(false),
}, (t) => [index("usage_org_date_idx").on(t.orgId, t.recordedAt)]);
export const chatMessages = pgTable("chat_messages", {
  id: uuid("id").primaryKey().defaultRandom(), roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  externalUserId: text("external_user_id").notNull(), displayName: text("display_name").notNull(), body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const whiteboardStates = pgTable("whiteboard_states", {
  roomId: uuid("room_id").primaryKey().references(() => rooms.id, { onDelete: "cascade" }), state: text("state").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
