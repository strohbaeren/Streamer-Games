"use strict";

const http = require("node:http");
const { verifyTwitchExtensionJwt, readBearerToken, TwitchAuthError } = require("./auth");

function createExtensionServer(options = {}) {
  const { secret, clientId, allowedOrigins = [] } = options;
  if (!secret || !clientId) throw new Error("Set TWITCH_EXTENSION_SECRET and TWITCH_EXTENSION_CLIENT_ID.");

  const server = http.createServer((request, response) => {
    const origin = request.headers.origin;
    if (origin && allowedOrigins.length && !allowedOrigins.includes(origin)) {
      response.writeHead(403, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "Origin is not allowed." }));
      return;
    }

    if (origin && allowedOrigins.includes(origin)) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Vary", "Origin");
      response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
      response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    }

    if (request.method === "OPTIONS") {
      response.writeHead(204);
      response.end();
      return;
    }

    const send = (status, body) => {
      response.writeHead(status, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      });
      response.end(JSON.stringify(body));
    };

    if (request.method === "GET" && request.url === "/health") {
      send(200, { ok: true, service: "streamer-games-catch-game" });
      return;
    }

    if (request.method === "GET" && request.url === "/v1/session") {
      try {
        const token = readBearerToken(request.headers.authorization);
        const identity = verifyTwitchExtensionJwt(token, { secret, clientId });
        send(200, {
          channelId: identity.channelId,
          userId: identity.userId,
          opaqueUserId: identity.opaqueUserId,
          role: identity.role,
          isBroadcaster: identity.isBroadcaster
        });
      } catch (error) {
        const status = error instanceof TwitchAuthError ? error.statusCode : 500;
        send(status, { error: status === 500 ? "Internal server error." : error.message });
      }
      return;
    }

    send(404, { error: "Not found." });
  });

  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 8080);
  const allowedOrigins = (process.env.EXTENSION_ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
  const server = createExtensionServer({
    secret: process.env.TWITCH_EXTENSION_SECRET,
    clientId: process.env.TWITCH_EXTENSION_CLIENT_ID,
    allowedOrigins
  });
  server.listen(port, "0.0.0.0", () => {
    process.stdout.write(`Catch Game EBS listening on port ${port}\\n`);
  });
}

module.exports = { createExtensionServer };
