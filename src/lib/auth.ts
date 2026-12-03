import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { DEMO_API_KEY } from "@/lib/seed-constants";

export function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

export function getDemoApiKey() {
  const configured = process.env.DLA_DEMO_API_KEY;
  if (configured && configured.length >= 32 && configured !== "replace-with-a-long-random-server-only-key") return configured;
  return process.env.NODE_ENV === "production" ? null : DEMO_API_KEY;
}

export function signJwt(payload: Record<string, unknown>, secret: string, expiresInSeconds = 3600) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSeconds })).toString("base64url");
  const input = `${header}.${body}`;
  const signature = createHmac("sha256", secret).update(input).digest("base64url");
  return `${input}.${signature}`;
}

export function verifyJwt(token: string, secret: string) {
  try {
    const [header, body, signature] = token.split(".");
    if (!header || !body || !signature) return null;
    const expected = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
    if (expected.length !== signature.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as Record<string, unknown> & { exp?: number };
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function jwtSecret() {
  const configured = process.env.JWT_SECRET;
  if (configured && configured.length >= 32 && configured !== "replace-with-a-long-random-secret" && configured !== process.env.DLA_DEMO_API_KEY) return configured;
  if (process.env.NODE_ENV === "production") throw new Error("JWT_SECRET must be configured with at least 32 characters in production");
  return configured || "dla-meet-local-development-secret-change-in-production";
}
