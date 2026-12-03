# DLA-Meet

Open-source, embeddable video meetings and study collaboration. The repository contains a framework-agnostic Web Component, a React wrapper, a Fastify control plane, PostgreSQL migrations, and a Docker Compose media stack.

## Repository map

- `services/control-api` — REST API, JWT room tokens, Redis presence, S3/MinIO presigned uploads, signed SFU webhooks, and usage metering.
- `packages/embed-sdk` — `@dla-meet/sdk`, the `<dla-meet-room>` Web Component integration, React wrapper, and motion primitives.
- `apps/web-demo` — host application and product showcase. In this sandbox the runnable Next.js demo lives at the repository root; this directory documents its production package boundary.
- `deploy` — PostgreSQL migration, Docker Compose, LiveKit, and coturn configuration.

## Self-host

```bash
cp .env.example .env
# Replace all development secrets in .env
docker compose -f deploy/docker-compose.yml up -d --build
```

The stack starts PostgreSQL 16, Redis 7, MinIO, LiveKit, coturn, the control API, and an FFmpeg-backed LiveKit egress worker. PostgreSQL applies `001_init.sql` automatically on first boot.

## Link-free embedding

1. Your backend calls `POST /v1/rooms/token` with `x-api-key`, `external_context_id`, `room_title`, and the authenticated user identity/role.
2. The API upserts the room and returns a short-lived `join_token`.
3. Mount `<dla-meet-room server-url="https://meet.example.com" token="…">` in your host UI.
4. Listen for `dla:participant-joined`, `dla:material-uploaded`, and `dla:session-ended`.

## Demo API key

The local showcase uses `dla_demo_org_key_change_me`. Replace it with an organization-specific secret in production and store only its SHA-256 hash in PostgreSQL.

## License

MIT
