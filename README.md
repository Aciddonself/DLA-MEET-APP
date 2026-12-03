# DLA-Meet

Open-source embeddable video meetings and study collaboration for schools, organizations, and project groups.

## Monorepo layout

- `src/` — runnable Next.js application, product UI, and server-side control endpoints.
- `services/control-api/` — Fastify API for organization integrations, room tokens, presence, materials, webhooks, and metering.
- `packages/embed-sdk/` — `@dla-meet/sdk` Web Component and React wrapper.
- `apps/web-demo/` — runnable Node host app demonstrating an LMS-style inline room embed.
- `supabase/migrations/` — versioned PostgreSQL schema applied to Supabase and local PostgreSQL.
- `deploy/` — Docker Compose, LiveKit, and MinIO CORS configuration.

## Local development

1. Copy `.env.example` to `.env` and set a PostgreSQL password, a random 32+ character `JWT_SECRET`, `DLA_DEMO_API_KEY`, and storage/LiveKit secrets.
2. To run the full stack, set `DLA_PUBLIC_DEMO_ENABLED=true` for the local showcase and run:

   ```powershell
   docker compose -f deploy/docker-compose.yml up --build
   ```

3. Open [http://localhost:3000](http://localhost:3000). MinIO's console is at [http://localhost:9001](http://localhost:9001), and the Fastify API health endpoint is at [http://localhost:4000/health](http://localhost:4000/health).

The Compose stack starts PostgreSQL 16, Redis 7, MinIO, LiveKit, coturn, the Next.js app, and the Fastify control API. LiveKit egress recording is available with `--profile recording`. Local PostgreSQL applies the checked-in migrations on first initialization. Do not remove the database volume to apply later migrations; use the migration files against the existing database.

Docker is required for the self-hosted stack. Set `COTURN_EXTERNAL_IP`, `TURN_URLS`, and `LIVEKIT_PUBLIC_URL` to externally reachable addresses when clients connect from other machines. For production, use HTTPS/WSS and TURN/TLS with certificates, replace every development secret, and review the MinIO CORS policy for your exact application origins.

## Link-free embedding

1. The host application's backend calls `POST /v1/rooms/token` with its organization API key, `external_context_id`, `room_title`, and authenticated user identity/role.
2. The API upserts the organization-scoped room and returns a short-lived `join_token`.
3. Mount `<dla-meet-room server-url="https://meet.example.com" token={joinToken}>` inside the authenticated host application, using the short-lived token returned by the host backend.
4. Listen for `dla:participant-joined`, `dla:material-uploaded`, and `dla:session-ended`.

Organization API keys belong on the host backend. Never include them in browser code. Production demo room creation is disabled unless explicitly enabled and configured with a server-side demo key.

To try the sample LMS host locally, start `npm run dev` in the repository root and `npm --prefix apps/web-demo run dev` in a second terminal, then open [http://localhost:4173](http://localhost:4173).

## Supabase

The .env example points `DATABASE_URL` at the configured Supabase project. Set a valid database password locally. Docker Compose overrides it with the local PostgreSQL service.

## Owner admin sign-in

1. In the Supabase dashboard for this project, open **Authentication → Users** and create or invite the owner account you will use. There is no public admin sign-up.
2. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `OWNER_EMAIL` to the Supabase project and that exact account email. Set `DATABASE_URL` to the project connection string and replace the placeholder password. Set a strong random `JWT_SECRET`.
3. Restart the app with `npm run dev`, open [http://localhost:3000/admin/login](http://localhost:3000/admin/login), and sign in with that Supabase Auth email and password.

Only the email configured in `OWNER_EMAIL` can enter the admin console. Never put a Supabase secret/service-role key in client-side environment variables.

## License

MIT
