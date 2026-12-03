# Web demo host application

The runnable Next.js showcase in this sandbox is mounted at the repository root so the platform can build and serve it directly. Its production monorepo location is `apps/web-demo`.

It contains:

- `src/components/landing-page.tsx` — product portal, motion system, pricing, and interactive demo launcher.
- `src/components/meeting-room.tsx` — embedded meeting UI with media controls, chat, materials, and moderation.
- `src/components/whiteboard.tsx` — Yjs CRDT collaborative canvas.
- `src/app/room/[id]` and `src/app/embed` — framework-agnostic embed targets.
