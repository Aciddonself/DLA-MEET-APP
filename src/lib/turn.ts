import { createHmac } from "node:crypto";

export function turnIceServers(identity: string) {
  const secret = process.env.TURN_SECRET;
  const urls = (process.env.TURN_URLS || "").split(",").map((url) => url.trim()).filter(Boolean);
  if (!secret || secret.length < 32 || secret === "replace-with-a-long-random-turn-secret" || !urls.length) return [];
  const expiry = Math.floor(Date.now() / 1000) + 60 * 60;
  const username = `${expiry}:${identity}`;
  const credential = createHmac("sha1", secret).update(username).digest("base64");
  return [{ urls, username, credential }];
}
