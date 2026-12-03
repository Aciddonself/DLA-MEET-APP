import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const meetUrl = (process.env.DLA_MEET_SERVER_URL || "http://localhost:3000").replace(/\/$/, "");
const htmlTemplate = await readFile(path.join(here, "index.html"), "utf8");
const html = htmlTemplate.replaceAll("__DLA_MEET_SERVER_URL__", meetUrl);
const port = Number(process.env.PORT || 4173);

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  if (request.method === "GET" && url.pathname === "/") {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    response.end(html);
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/room-token") {
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of request) {
        bytes += chunk.length;
        if (bytes > 4096) {
          response.writeHead(413, { "content-type": "application/json" });
          response.end(JSON.stringify({ error: "Request is too large" }));
          return;
        }
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      const displayName = typeof body.display_name === "string" ? body.display_name.trim().slice(0, 60) : "";
      if (!displayName) {
        response.writeHead(400, { "content-type": "application/json" });
        response.end(JSON.stringify({ error: "Enter your name to join the class" }));
        return;
      }
      const tokenResponse = await fetch(`${meetUrl}/api/demo/room-token`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ display_name: displayName }),
        signal: AbortSignal.timeout(10_000),
      });
      const tokenBody = await tokenResponse.json().catch(() => ({}));
      response.writeHead(tokenResponse.status, { "content-type": "application/json", "cache-control": "no-store" });
      response.end(JSON.stringify(tokenBody));
    } catch {
      response.writeHead(502, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "Could not reach the DLA-Meet server" }));
    }
    return;
  }

  response.writeHead(404, { "content-type": "application/json" });
  response.end(JSON.stringify({ error: "Not found" }));
});

server.listen(port, "127.0.0.1", () => {
  console.log(`DLA-Meet host demo: http://localhost:${port}`);
  console.log(`DLA-Meet server: ${meetUrl}`);
});
