"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createJsonFileStore } = require("../store");

async function withStore(run) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "catch-game-store-"));
  const filePath = path.join(directory, "data", "game.json");
  try {
    await run(createJsonFileStore({ filePath }), filePath);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}

test("creates an empty channel snapshot without writing data", async () => {
  await withStore(async (store, filePath) => {
    assert.deepEqual(await store.getChannelSnapshot("12345"), {
      channelId: "12345", players: [], events: [], updatedAtUtc: null
    });
    await assert.rejects(fs.access(filePath), { code: "ENOENT" });
  });
});

test("persists player profiles separately for each channel and survives a new store instance", async () => {
  await withStore(async (store, filePath) => {
    const profile = { twitchUserId: "111", username: "viewer", collection: [] };
    await store.savePlayer("12345", profile);
    await store.savePlayer("67890", { ...profile, username: "other-channel-viewer" });

    const reopened = createJsonFileStore({ filePath });
    assert.deepEqual(await reopened.getPlayer("12345", "111"), profile);
    assert.equal((await reopened.getPlayer("67890", "111")).username, "other-channel-viewer");
    assert.equal((await reopened.getPlayer("99999", "111")), null);
  });
});

test("supports opaque Twitch viewer identifiers", async () => {
  await withStore(async store => {
    const profile = { opaqueUserId: "U-viewer_123", username: "anonymous" };
    await store.savePlayer("12345", profile);
    assert.deepEqual(await store.getPlayer("12345", "U-viewer_123"), profile);
  });
});

test("serializes concurrent profile writes without losing updates", async () => {
  await withStore(async store => {
    await Promise.all(Array.from({ length: 20 }, (_, index) =>
      store.savePlayer("12345", { twitchUserId: String(1000 + index), username: `viewer${index}` })
    ));
    const snapshot = await store.getChannelSnapshot("12345");
    assert.equal(snapshot.players.length, 20);
  });
});

test("stores newest feed events and enforces the requested event limit", async () => {
  await withStore(async store => {
    await Promise.all(Array.from({ length: 5 }, (_, index) =>
      store.appendEvent("12345", { id: index + 1, type: "catch" }, 3)
    ));
    assert.deepEqual(await store.getEvents("12345"), [
      { id: 3, type: "catch" }, { id: 4, type: "catch" }, { id: 5, type: "catch" }
    ]);
  });
});

test("rejects invalid Twitch identifiers and corrupted data instead of overwriting it", async () => {
  await withStore(async (store, filePath) => {
    await assert.rejects(store.getPlayer("../bad", "123"), /channel ID/);
    await assert.rejects(store.getPlayer("123", "invalid/id"), /player ID/);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, "{broken", "utf8");
    await assert.rejects(store.getChannelSnapshot("123"), /corrupted/);
  });
});
