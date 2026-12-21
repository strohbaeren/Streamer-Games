"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");

const STORE_VERSION = 1;
const DEFAULT_EVENT_LIMIT = 200;

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function validateChannelId(value) {
  const id = String(value ?? "");
  if (!/^\d{1,32}$/.test(id)) throw new TypeError("A valid Twitch channel ID is required.");
  return id;
}

function validatePlayerId(value) {
  const id = String(value ?? "");
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new TypeError("A valid Twitch player ID is required.");
  return id;
}
function createEmptyStore() {
  return { version: STORE_VERSION, channels: {} };
}

function createJsonFileStore(options = {}) {
  const filePath = options.filePath;
  if (typeof filePath !== "string" || !filePath.trim()) {
    throw new TypeError("A persistent store filePath is required.");
  }

  let pending = Promise.resolve();
  let tempSequence = 0;

  async function readStore() {
    try {
      const text = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(text);
      if (parsed?.version !== STORE_VERSION || !parsed.channels || typeof parsed.channels !== "object" || Array.isArray(parsed.channels)) {
        throw new Error("Persistent game data has an unsupported or invalid format.");
      }
      return parsed;
    } catch (error) {
      if (error.code === "ENOENT") return createEmptyStore();
      if (error instanceof SyntaxError) throw new Error("Persistent game data is corrupted and could not be parsed.");
      throw error;
    }
  }

  async function writeStore(store) {
    const directory = path.dirname(filePath);
    await fs.mkdir(directory, { recursive: true });
    const temporaryPath = `${filePath}.${process.pid}.${++tempSequence}.tmp`;
    try {
      await fs.writeFile(temporaryPath, JSON.stringify(store), { encoding: "utf8", mode: 0o600 });
      await fs.rename(temporaryPath, filePath);
    } catch (error) {
      await fs.rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  function serialize(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }

  function ensureChannel(store, channelId) {
    if (!store.channels[channelId]) {
      store.channels[channelId] = { players: {}, events: [], updatedAtUtc: null };
    }
    const channel = store.channels[channelId];
    if (!channel.players || typeof channel.players !== "object" || Array.isArray(channel.players)) channel.players = {};
    if (!Array.isArray(channel.events)) channel.events = [];
    return channel;
  }

  return Object.freeze({
    async getChannelSnapshot(channelValue) {
      const channelId = validateChannelId(channelValue);
      await pending;
      const store = await readStore();
      const channel = store.channels[channelId] || { players: {}, events: [], updatedAtUtc: null };
      return clone({ channelId, players: Object.values(channel.players || {}), events: channel.events || [], updatedAtUtc: channel.updatedAtUtc || null });
    },

    async getPlayer(channelValue, playerValue) {
      const channelId = validateChannelId(channelValue);
      const playerId = validatePlayerId(playerValue);
      await pending;
      const store = await readStore();
      return clone(store.channels[channelId]?.players?.[playerId] || null);
    },

    savePlayer(channelValue, profile) {
      const channelId = validateChannelId(channelValue);
      if (!profile || typeof profile !== "object") throw new TypeError("A player profile is required.");
      const playerId = validatePlayerId(profile.twitchUserId || profile.opaqueUserId);
      return serialize(async () => {
        const store = await readStore();
        const channel = ensureChannel(store, channelId);
        channel.players[playerId] = clone(profile);
        channel.updatedAtUtc = new Date().toISOString();
        await writeStore(store);
        return clone(channel.players[playerId]);
      });
    },

    appendEvent(channelValue, event, limit = DEFAULT_EVENT_LIMIT) {
      const channelId = validateChannelId(channelValue);
      if (!event || typeof event !== "object" || Array.isArray(event)) throw new TypeError("A game event is required.");
      const maxEvents = Math.max(1, Math.min(1000, Math.floor(Number(limit) || DEFAULT_EVENT_LIMIT)));
      return serialize(async () => {
        const store = await readStore();
        const channel = ensureChannel(store, channelId);
        channel.events.push(clone(event));
        if (channel.events.length > maxEvents) channel.events.splice(0, channel.events.length - maxEvents);
        channel.updatedAtUtc = new Date().toISOString();
        await writeStore(store);
        return clone(channel.events[channel.events.length - 1]);
      });
    },

    async getEvents(channelValue, limit = DEFAULT_EVENT_LIMIT) {
      const channelId = validateChannelId(channelValue);
      const maxEvents = Math.max(1, Math.min(1000, Math.floor(Number(limit) || DEFAULT_EVENT_LIMIT)));
      await pending;
      const store = await readStore();
      return clone((store.channels[channelId]?.events || []).slice(-maxEvents));
    }
  });
}

module.exports = { createJsonFileStore, DEFAULT_EVENT_LIMIT, STORE_VERSION };
