# DLA-Meet Project Log

Last updated: 2026-12-03 (Africa/Kampala)
Repository: https://github.com/Aciddonself/DLA-MEET-APP
Checkout: G:\ACID'S_PROJECTS\DLA-MEET-APP
Supabase project: oarafpswkomrtueolwgc (eu-west-1)

## Completed

- Fixed the homepage first-paint visibility issue that showed a blank white page; commit 2824324.
- Hid the Next.js development badge (the small N indicator); commit c444678.
- Added four local SVG demo avatars and updated the app to use them; commit 75b1c64.
- GitHub DNS/network access failed during an earlier push attempt for 75b1c64. The latest local check showed origin/main and local main both at e4c272d; this agent did not push. Never push without explicit user go-ahead.
- Inspected the Supabase project: active, previously had no application tables or migrations.
- Replaced the hard-coded local Drizzle database target with environment-driven drizzle.config.ts; added Supabase project URL, publishable key, and a password placeholder to .env.example. No local .env credentials were created.
- Added Supabase initial schema migration for organizations, rooms, materials, participant sessions, usage events, chat, and whiteboard; applied it to the selected Supabase project.
- Added usage ledger protections and missing foreign-key indexes; applied the follow-up migration. Usage records are append-only, so room and organization deletion is restricted while metering history exists.
- Verified all seven public application tables exist, have RLS enabled, and currently contain zero rows.
- Secured room chat, whiteboard, leave, material upload, material download, and material delete routes with short-lived room JWT scope checks. Viewer permissions are read-only; upload/delete identity comes from token claims.
- Updated the meeting UI to pass the room token through chat, uploads, PDF viewing, downloads, whiteboard sync, and leave metering.
- Added SigV4-compatible S3/MinIO presigned PUT and GET URLs, signed upload completion claims, server-side HEAD verification, protected deletes, MIME/size checks, and local-disk fallback.
- Added and applied a unique study-material storage-key index; verified it in Supabase.
- TypeScript check passed after the S3 implementation. Docker is not installed in this environment, so MinIO upload/CORS integration still needs an end-to-end run.
- Restructured the Docker/monorepo scaffold into root `apps/`, `services/`, `packages/`, and `deploy/` paths; added a Next standalone Dockerfile and Compose services for PostgreSQL, Redis, MinIO, LiveKit, coturn, the Fastify control API, the web app, and optional LiveKit egress.
- Added ephemeral TURN REST credentials to room token/join responses and wired the returned ICE servers into the LiveKit client.
- Applied the supplied DLA logo as the app mark and Next.js favicon.
- Secured Fastify room chat, materials, whiteboard, presence, download, and leave routes with room-scoped JWT verification; viewers are read-only and writes derive identity from signed claims. Material completion verifies uploaded S3 object size/type, and join validates both room and organization claims.
- Verified root `npm run typecheck`, root production `npm run build`, and a TypeScript syntax parse of the Fastify API. The service-specific dependency install did not complete in this environment, so a full Fastify typecheck remains outstanding.

## Current state

- Supabase migration versions: 20261203163649 initial_dla_meet_schema; 20261203163801 secure_usage_ledger; 20261203165947 unique_material_storage_keys.
- Local migration filenames now match those server-recorded versions for CLI history consistency.
- Supabase Security Advisor reports only informational RLS-enabled-with-no-policy checks. This is intentional fail-closed behavior while application access goes through the trusted server database role. Keep direct Data API access disabled or add explicit policies only when a client access pattern is designed.
- Production now rejects the built-in demo key and requires a configured demo API key. The public demo endpoint is opt-in in production and rate-limited per process.
- Room JWT signing now fails closed in production unless JWT_SECRET is at least 32 characters.
- The Supabase database URL in .env.example contains YOUR_DATABASE_PASSWORD; replace it locally with the database password from Supabase before connecting the app. Never commit .env or a real password.
- Commit e4c272d records the env/Drizzle config, Supabase migrations, room authorization, protected demo token flow, and authenticated UI calls. The local origin/main reference now points to that commit.
- Do not push until the user explicitly gives the go-ahead. Check remote status again first because origin/main moved to e4c272d without a push from this agent.

## Current validation limits

- Docker is not installed in this environment, so the Compose stack, LiveKit/TURN networking, and MinIO end-to-end flow have not been started or validated.
- The root web app typecheck and production build pass. The control API's own TypeScript dependency install stalled; only its source syntax was parsed, not a full typecheck.
- Admin sign-in is owner-only via Supabase Auth. See `ADMIN-SETUP.md`; set `OWNER_EMAIL` and Supabase values in `.env.local`, create/invite that exact user in Supabase Auth, then sign in at `/admin/login`.
- The active checkout available in this session is `C:\Users\emmanuel denis\Documents\ChatGPT\DLA-MEET-APP`. `C:\Users\emmanuel denis\Documents\ChatGPT\DLA-Meet` is restored as a directory junction to that checkout. The Git/VS checkout at `G:\ACID'S_PROJECTS\DLA-MEET-APP` is kept in sync for local pushing.

## Next engineering steps

1. Configure and validate the new SigV4 S3/MinIO upload path with bucket CORS and credentials; configure a storage lifecycle policy for incomplete uploads.
2. Finish deploying and validating the self-hosted Docker Compose stack and LiveKit TURN settings.
3. Validate the visible localhost homepage and the actual embed flow in a browser.
4. Add participant moderation, room lifecycle, webhook signature verification coverage, and usage-metering deduplication.
5. Move the public demo rate limiter to Redis before horizontal production scaling.
6. Complete mobile/accessibility checks and document SDK installation and host-backend integration.
