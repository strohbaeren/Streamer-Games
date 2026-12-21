"use strict";

const crypto = require("node:crypto");

class TwitchAuthError extends Error {
  constructor(message, statusCode = 401) {
    super(message);
    this.name = "TwitchAuthError";
    this.statusCode = statusCode;
  }
}

function decodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new TwitchAuthError("Malformed Twitch authorization token.");
  }
  return Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function verifyTwitchExtensionJwt(token, options = {}) {
  const { secret, clientId, nowSeconds = Math.floor(Date.now() / 1000), clockToleranceSeconds = 30 } = options;
  if (!secret || !clientId) throw new Error("Twitch JWT secret and extension client ID are required.");
  if (typeof token !== "string" || token.length > 12_000) {
    throw new TwitchAuthError("Missing or invalid Twitch authorization token.");
  }

  const parts = token.split(".");
  if (parts.length !== 3) throw new TwitchAuthError("Malformed Twitch authorization token.");

  let header;
  let payload;
  try {
    header = JSON.parse(decodeBase64Url(parts[0]).toString("utf8"));
    payload = JSON.parse(decodeBase64Url(parts[1]).toString("utf8"));
  } catch (error) {
    if (error instanceof TwitchAuthError) throw error;
    throw new TwitchAuthError("Malformed Twitch authorization token.");
  }

  if (header.alg !== "HS256" || header.typ !== "JWT") {
    throw new TwitchAuthError("Unsupported Twitch authorization token.");
  }

  const key = Buffer.isBuffer(secret) ? secret : Buffer.from(secret, "base64");
  if (key.length === 0) throw new Error("Twitch JWT secret is not valid base64.");
  const expected = crypto.createHmac("sha256", key).update(parts.slice(0, 2).join(".")).digest();
  const actual = decodeBase64Url(parts[2]);
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    throw new TwitchAuthError("Twitch authorization token signature is invalid.");
  }

  if (typeof payload.exp !== "number" || payload.exp <= nowSeconds - clockToleranceSeconds) {
    throw new TwitchAuthError("Twitch authorization token has expired.");
  }
  if (typeof payload.iat !== "number" || payload.iat > nowSeconds + clockToleranceSeconds) {
    throw new TwitchAuthError("Twitch authorization token has an invalid issue time.");
  }
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(clientId)) throw new TwitchAuthError("Twitch authorization token is for another extension.");
  if (typeof payload.channel_id !== "string" || !/^\d+$/.test(payload.channel_id)) {
    throw new TwitchAuthError("Twitch authorization token has no valid channel.");
  }
  if (!["viewer", "broadcaster", "moderator", "external"].includes(payload.role)) {
    throw new TwitchAuthError("Twitch authorization token has an invalid role.");
  }
  if (payload.role !== "external" && !payload.user_id && !payload.opaque_user_id) {
    throw new TwitchAuthError("Twitch authorization token has no viewer identity.");
  }

  return Object.freeze({
    channelId: payload.channel_id,
    userId: typeof payload.user_id === "string" ? payload.user_id : null,
    opaqueUserId: typeof payload.opaque_user_id === "string" ? payload.opaque_user_id : null,
    role: payload.role,
    isBroadcaster: payload.role === "broadcaster",
    issuedAt: payload.iat,
    expiresAt: payload.exp
  });
}

function readBearerToken(header) {
  const match = typeof header === "string" && header.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) throw new TwitchAuthError("A Twitch bearer token is required.");
  return match[1];
}

module.exports = { TwitchAuthError, verifyTwitchExtensionJwt, readBearerToken };
