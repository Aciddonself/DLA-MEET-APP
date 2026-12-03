# DLA-Meet Project Log

Last updated: 2026-12-03 (Africa/Kampala)
Repository: https://github.com/Aciddonself/DLA-MEET-APP
Checkout: G:\ACID'S_PROJECTS\DLA-MEET-APP
Supabase project: oarafpswkomrtueolwgc (eu-west-1)

## Completed

- Fixed the homepage first-paint visibility issue that showed a blank white page; commit 2824324.
- Hid the Next.js development badge (the small N indicator); commit c444678.
- Added four local SVG demo avatars and updated the app to use them; commit 75b1c64.
- GitHub DNS/network access failed when pushing 75b1c64. The current local branch is one commit ahead of origin; do not push until the user explicitly gives the go-ahead.
- Inspected the Supabase project: active, previously had no application tables or migrations.
- Replaced the hard-coded local Drizzle database target with environment-driven drizzle.config.ts; added Supabase project URL, publishable key, and a password placeholder to .env.example. No local .env credentials were created.
- Added Supabase initial schema migration for organizations, rooms, materials, participant sessions, usage events, chat, and whiteboard; applied it to the selected Supabase project.
- Added usage ledger protections and missing foreign-key indexes; applied the follow-up migration. Usage records are append-only, so room and organization deletion is restricted while metering history exists.
- Verified all seven public application tables exist, have RLS enabled, and currently contain zero rows.
- Secured room chat, whiteboard, leave, material upload, material download, and material delete routes with short-lived room JWT scope checks. Viewer permissions are read-only; upload/delete identity comes from token claims.
- Updated the meeting UI to pass the room token through chat, uploads, PDF viewing, downloads, whiteboard sync, and leave metering.
- TypeScript check passed (npm.cmd run typecheck).

## Current state

- Supabase migration versions: 20261203163649 initial_dla_meet_schema; 20261203163801 secure_usage_ledger.
- Local migration filenames now match those server-recorded versions for CLI history consistency.
- Supabase Security Advisor reports only informational RLS-enabled-with-no-policy checks. This is intentional fail-closed behavior while application access goes through the trusted server database role. Keep direct Data API access disabled or add explicit policies only when a client access pattern is designed.
- Production now rejects the built-in demo key and requires a configured demo API key. The public demo endpoint is opt-in in production and rate-limited per process.
- Room JWT signing now fails closed in production unless JWT_SECRET is at least 32 characters.
- The Supabase database URL in .env.example contains YOUR_DATABASE_PASSWORD; replace it locally with the database password from Supabase before connecting the app. Never commit .env or a real password.
- A local follow-up commit records the env/Drizzle config, Supabase migrations, room authorization, protected demo token flow, and authenticated UI calls. Together with 75b1c64, two local commits are ahead of origin.
- GitHub push remains pending because the connection failed earlier. The changes are committed locally; only run git push origin main after the user explicitly gives the go-ahead.

## Next engineering steps

1. Demo tokens now use a server-side endpoint; the built-in demo API key is absent from the browser bundle. Production public demos require explicit opt-in and a server secret. The in-memory limiter is temporary; move it to Redis before horizontal production scaling.
2. Replace the placeholder upload route with real S3/MinIO presigned upload/download support and validate content types.
3. Finish deploying and validating the self-hosted Docker Compose stack and LiveKit TURN settings.
4. Validate the visible localhost homepage and the actual embed flow in a browser.
5. Add participant moderation, room lifecycle, webhook signature verification coverage, and usage-metering deduplication.
6. Complete mobile/accessibility checks and document SDK installation and host-backend integration.
