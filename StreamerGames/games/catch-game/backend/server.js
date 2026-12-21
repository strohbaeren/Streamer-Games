"use strict";

const http = require("node:http");
const path = require("node:path");
const { verifyTwitchExtensionJwt, readBearerToken, TwitchAuthError } = require("./auth");
const { createJsonFileStore } = require("./store");
const profiles = require("../engine/profiles");
const difficulty = require("../engine/difficulty");
const engine = require("../engine/core");
const transactions = require("../engine/transactions");

const MAX_BODY_BYTES = 8 * 1024;
const EVENT_LIMIT = 200;
const catchCooldownMs = 1500;
const traitCooldownMs = 1000;

function createExtensionServer(options = {}) {
  const { secret, clientId, allowedOrigins = [] } = options;
  if (!secret || !clientId) throw new Error("Set TWITCH_EXTENSION_SECRET and TWITCH_EXTENSION_CLIENT_ID.");
  const store = options.store || createJsonFileStore({
    filePath: options.filePath || process.env.CATCH_GAME_DATA_FILE ||
      path.join(__dirname, "data", "catch-game.json")
  });
  const cooldowns = new Map();
  const helixFetch = options.fetchImpl || fetch;
  const random = options.random || Math.random;

  function send(response, status, body) {
    response.writeHead(status, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    });
    response.end(JSON.stringify(body));
  }

  function readJson(request) {
    return new Promise((resolve, reject) => {
      let size = 0;
      let raw = "";
      request.setEncoding("utf8");
      request.on("data", chunk => {
        size += Buffer.byteLength(chunk);
        if (size > MAX_BODY_BYTES) {
          reject(Object.assign(new Error("Request body is too large."), { statusCode: 413 }));
          request.destroy();
          return;
        }
        raw += chunk;
      });
      request.on("end", () => {
        if (!raw) return resolve({});
        try {
          const value = JSON.parse(raw);
          if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
          resolve(value);
        } catch {
          reject(Object.assign(new Error("Request body must be valid JSON."), { statusCode: 400 }));
        }
      });
      request.on("error", reject);
    });
  }

  function authenticate(request) {
    const token = readBearerToken(request.headers.authorization);
    const identity = verifyTwitchExtensionJwt(token, { secret, clientId });
    if (identity.role === "external") throw new TwitchAuthError("A viewer session is required.");
    const playerKey = identity.userId || identity.opaqueUserId;
    if (!playerKey || playerKey.startsWith("A-")) {
      throw new TwitchAuthError("Please sign in to Twitch to play Catch Game.");
    }
    return { ...identity, playerKey };
  }

  async function getHelixUser(request, identity, lookup = {}) {
    const helixToken = request.headers["x-twitch-helix-token"];
    if (typeof helixToken !== "string" || helixToken.length > 12000) {
      throw Object.assign(new Error("Twitch user lookup is unavailable. Reload the extension and try again."), { statusCode: 401 });
    }
    const params = new URLSearchParams();
    if (lookup.id) params.set("id", String(lookup.id));
    if (lookup.login) params.set("login", String(lookup.login).replace(/^@/, "").toLowerCase());
    const url = "https://api.twitch.tv/helix/users" + (params.size ? "?" + params.toString() : "");
    const result = await helixFetch(url, {
      headers: { Authorization: "Bearer " + helixToken, "Client-Id": clientId }
    });
    if (!result.ok) {
      const status = result.status === 401 ? 401 : result.status === 429 ? 429 : 502;
      throw Object.assign(new Error(status === 401
        ? "Twitch identity expired. Please reload the extension."
        : status === 429 ? "Twitch is receiving too many requests. Please wait a moment."
          : "Twitch could not look up that player."), { statusCode: status });
    }
    const payload = await result.json();
    const user = Array.isArray(payload.data) ? payload.data[0] : null;
    if (!user || !/^\d{1,32}$/.test(String(user.id || "")) || !user.login) {
      if (lookup.login) throw Object.assign(new Error("Couldn't find that Twitch username."), { statusCode: 404 });
      throw Object.assign(new Error("Twitch did not return your viewer profile. Check your extension identity settings."), { statusCode: 401 });
    }
    return {
      id: String(user.id),
      login: String(user.login).toLowerCase(),
      displayName: String(user.display_name || user.login)
    };
  }

  function applySessionRole(profile, identity) {
    profile.isBroadcaster = identity.role === "broadcaster" || profile.twitchUserId === identity.channelId;
    profile.moderator = profile.moderator || {};
    profile.moderator.isModerator = identity.role === "moderator" || profile.moderator.isHeadModerator === true;
    return profile;
  }

  async function getOrCreatePlayer(channelId, user, roleIdentity = null) {
    let profile = await store.getPlayer(channelId, user.id);
    if (!profile) profile = profiles.createPlayerProfile(user);
    profile = profiles.normalizePlayerProfile(profile, user);
    if (roleIdentity) applySessionRole(profile, roleIdentity);
    await store.savePlayer(channelId, profile);
    return profile;
  }

  function mutationLuck(profile) {
    const level = profiles.getCatcherLevel(profile.successfulCatches);
    const rows = engine.config.catcherProgression;
    const exact = rows.find(row => row.level === level);
    if (exact) return exact.mutationLuck;
    const last = rows[rows.length - 1];
    return last.mutationLuck + Math.max(0, level - last.level) * 0.01;
  }

  function formatEvent(event) {
    return {
      ...event,
      time: event.caughtAtUtc ? new Date(event.caughtAtUtc).toLocaleString("en-CA", { timeZone: "UTC" }) + " UTC" : "Just now",
      rarity: Number(event.rarity || 0)
    };
  }

  async function loadSession(request, identity) {
    const user = await getHelixUser(request, identity, identity.userId ? { id: identity.userId } : {});
    const player = await getOrCreatePlayer(identity.channelId, user, identity);
    const snapshot = await store.getChannelSnapshot(identity.channelId);
    const players = snapshot.players.map(p => profiles.normalizePlayerProfile(p));
    const own = players.find(p => p.twitchUserId === user.id) || player;
    return {
      channelId: identity.channelId,
      viewer: { id: user.id, login: user.login, displayName: user.displayName, role: identity.role },
      profile: own,
      players: players.map(p => ({
        twitchUserId: p.twitchUserId, username: p.username, displayName: p.displayName,
        activeTrait: p.activeTrait, successfulCatches: p.successfulCatches,
        collection: p.collection, isBroadcaster: p.isBroadcaster,
        isVip: p.isVip, moderator: p.moderator, badges: p.badges,
        subscription: p.subscription, watchtimeSeconds: p.watchtimeSeconds,
        followSeconds: p.followSeconds, isFollowing: p.isFollowing,
        followStartedUtc: p.followStartedUtc
      })),
      events: snapshot.events.map(formatEvent),
      leaderboard: engine.getTopCatchers(players, 50)
    };
  }

  async function handle(request, response) {
    const origin = request.headers.origin;
    if (origin && allowedOrigins.length && !allowedOrigins.includes(origin)) {
      send(response, 403, { error: "Origin is not allowed." });
      return;
    }
    if (origin && allowedOrigins.includes(origin)) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Vary", "Origin");
      response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Twitch-Helix-Token");
      response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    }
    if (request.method === "OPTIONS") {
      response.writeHead(204);
      response.end();
      return;
    }
    const url = new URL(request.url, "http://localhost");
    if (request.method === "GET" && url.pathname === "/health") {
      send(response, 200, { ok: true, service: "streamer-games-catch-game" });
      return;
    }

    let identity;
    try {
      identity = authenticate(request);
      if (request.method === "GET" && url.pathname === "/v1/session") {
        send(response, 200, {
          channelId: identity.channelId, userId: identity.userId,
          opaqueUserId: identity.opaqueUserId, role: identity.role,
          isBroadcaster: identity.isBroadcaster
        });
        return;
      }
      if (request.method === "GET" && url.pathname === "/v1/state") {
        send(response, 200, await loadSession(request, identity));
        return;
      }
      if (request.method === "POST" && url.pathname === "/v1/catch") {
        const body = await readJson(request);
        const targetLogin = String(body.targetLogin || "").trim().replace(/^@/, "").toLowerCase();
        if (!/^[a-z0-9_]{1,25}$/.test(targetLogin)) {
          send(response, 400, { error: "Enter a valid Twitch username after !catch." });
          return;
        }
        const cooldownKey = identity.channelId + ":" + identity.playerKey + ":catch";
        const last = cooldowns.get(cooldownKey) || 0;
        if (Date.now() - last < catchCooldownMs) {
          send(response, 429, { error: "Please wait a moment before trying another catch." });
          return;
        }
        cooldowns.set(cooldownKey, Date.now());
        const currentUser = await getHelixUser(request, identity, identity.userId ? { id: identity.userId } : {});
        const targetUser = await getHelixUser(request, identity, { login: targetLogin });
        if (targetUser.id === currentUser.id) {
          send(response, 400, { error: "You can't catch yourself." });
          return;
        }
        const catcher = await getOrCreatePlayer(identity.channelId, currentUser, identity);
        const target = await getOrCreatePlayer(identity.channelId, targetUser,
          targetUser.id === identity.channelId ? { ...identity, role: "broadcaster" } : null);
        const result = transactions.executeCatch({
          catcherProfile: catcher,
          targetProfile: target,
          progression: engine.config,
          mutationLuckPercent: mutationLuck(catcher),
          random
        });
        if (result.success) await store.savePlayer(identity.channelId, result.catcherProfile);
        const savedEvent = await store.appendEvent(identity.channelId, result.event, EVENT_LIMIT);
        const snapshot = await store.getChannelSnapshot(identity.channelId);
        const players = snapshot.players.map(p => profiles.normalizePlayerProfile(p));
        send(response, 200, {
          success: result.success,
          message: result.success
            ? "Caught " + targetUser.displayName + (result.collectible.mutations.length
              ? " with " + result.collectible.mutations.join(" + ") : "") + "! Base rarity: " + result.collectible.baseRarityTier + "."
            : "Failed to catch " + targetUser.displayName + ". Chance: " + result.targetOdds.catchChanceFraction + ".",
          result: result.success ? result.collectible : null,
          targetOdds: result.targetOdds,
          profile: result.catcherProfile,
          event: formatEvent(savedEvent),
          players,
          leaderboard: engine.getTopCatchers(players, 50),
          events: snapshot.events.map(formatEvent)
        });
        return;
      }
      if (request.method === "POST" && url.pathname === "/v1/trait") {
        const cooldownKey = identity.channelId + ":" + identity.playerKey + ":trait";
        const last = cooldowns.get(cooldownKey) || 0;
        if (Date.now() - last < traitCooldownMs) {
          send(response, 429, { error: "Please wait before rolling again." });
          return;
        }
        cooldowns.set(cooldownKey, Date.now());
        const currentUser = await getHelixUser(request, identity, identity.userId ? { id: identity.userId } : {});
        const player = await getOrCreatePlayer(identity.channelId, currentUser, identity);
        const today = new Date().toISOString().slice(0, 10);
        if (player.traitLastRolledUtc &&
            new Date(player.traitLastRolledUtc).toISOString().slice(0, 10) === today) {
          send(response, 409, { error: "You've already rolled a trait today.", profile: player });
          return;
        }
        const roll = engine.rollTrait();
        player.activeTrait = roll.trait;
        player.traitLastRolledUtc = new Date().toISOString();
        await store.savePlayer(identity.channelId, player);
        send(response, 200, { roll, profile: player });
        return;
      }
      send(response, 404, { error: "Not found." });
    } catch (error) {
      const status = error instanceof TwitchAuthError ? error.statusCode
        : Number.isInteger(error.statusCode) ? error.statusCode : 500;
      send(response, status, {
        error: status === 500 ? "The game service encountered an error. Please try again." : error.message
      });
    }
  }

  const server = http.createServer((request, response) => {
    handle(request, response).catch(() => send(response, 500, { error: "Internal server error." }));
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
    process.stdout.write("Catch Game EBS listening on port " + port + "\n");
  });
}

module.exports = { createExtensionServer };
