CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  plan_tier text NOT NULL DEFAULT 'starter' CHECK (plan_tier IN ('community','starter','campus','enterprise')),
  api_key_hash text NOT NULL UNIQUE,
  webhook_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  external_context_id text NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','locked','ended')),
  max_participants integer NOT NULL DEFAULT 50 CHECK (max_participants > 0),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, external_context_id)
);
CREATE INDEX IF NOT EXISTS rooms_org_idx ON rooms(org_id);

CREATE TABLE IF NOT EXISTS study_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  uploaded_by_external_id text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes >= 0),
  storage_key text NOT NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS materials_room_idx ON study_materials(room_id);

CREATE TABLE IF NOT EXISTS participant_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  external_user_id text NOT NULL,
  display_name text NOT NULL,
  role text NOT NULL DEFAULT 'participant' CHECK (role IN ('host','moderator','participant','viewer')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz,
  screen_share_seconds integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sessions_room_idx ON participant_sessions(room_id);
CREATE INDEX IF NOT EXISTS sessions_org_user_idx ON participant_sessions(org_id, external_user_id);

CREATE TABLE IF NOT EXISTS usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  metric_type text NOT NULL CHECK (metric_type IN ('participant_minute','screen_share_minute','recording_minute','storage_gb_hour')),
  quantity double precision NOT NULL CHECK (quantity >= 0),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  billed boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS usage_org_date_idx ON usage_events(org_id, recorded_at);

CREATE OR REPLACE FUNCTION reject_usage_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'usage_events is append-only'; END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS usage_events_immutable ON usage_events;
CREATE TRIGGER usage_events_immutable BEFORE UPDATE OR DELETE ON usage_events FOR EACH ROW EXECUTE FUNCTION reject_usage_mutation();

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  external_user_id text NOT NULL,
  display_name text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_room_idx ON chat_messages(room_id);

CREATE TABLE IF NOT EXISTS whiteboard_states (
  room_id uuid PRIMARY KEY REFERENCES rooms(id) ON DELETE CASCADE,
  state text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- The app connects through its trusted server-side PostgreSQL role. Do not expose
-- application tables directly through Supabase's Data API by default.
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE participant_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE whiteboard_states ENABLE ROW LEVEL SECURITY;
