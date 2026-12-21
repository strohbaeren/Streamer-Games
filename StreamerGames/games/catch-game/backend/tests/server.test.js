"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createExtensionServer } = require("../server");

const secret = Buffer.from("test-extension-secret");
const clientId = "catch-game-extension";
const now = Math.floor(Date.now() / 1000);

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}
function makeToken(overrides = {}) {
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({
    exp: now + 300, iat: now, aud: clientId, channel_id: "123456",
    opaque_user_id: "U-viewer", role: "viewer", ...overrides
  });
  const unsigned = header + "." + payload;
  return unsigned + "." + crypto.createHmac("sha256", secret).update(unsigned).digest("base64url");
}

test("standalone API creates a channel profile and processes a Twitch username catch", async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "catch-game-api-"));
  const users = {
    "": { id: "100", login: "viewer", display_name: "Viewer" },
    target: { id: "200", login: "target", display_name: "Target" }
  };
  const fetchImpl = async input => {
    const url = new URL(input);
    const login = url.searchParams.get("login") || "";
    const id = url.searchParams.get("id");
    const user = id ? Object.values(users).find(item => item.id === id) : users[login] || users[""];
    return { ok: Boolean(user), status: user ? 200 : 404, json: async () => ({ data: user ? [user] : [] }) };
  };
  const server = createExtensionServer({
    secret, clientId, filePath: path.join(directory, "players.json"),
    fetchImpl, random: () => 0
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const base = "http://127.0.0.1:" + address.port;
  const headers = {
    Authorization: "Bearer " + makeToken(),
    "X-Twitch-Helix-Token": "test-helix-token",
    "Content-Type": "application/json"
  };
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  });

  const stateResponse = await fetch(base + "/v1/state", { headers });
  assert.equal(stateResponse.status, 200);
  const state = await stateResponse.json();
  assert.equal(state.channelId, "123456");
  assert.equal(state.viewer.login, "viewer");
  assert.equal(state.profile.twitchUserId, "100");
  assert.equal(state.players.length, 1);

  const catchResponse = await fetch(base + "/v1/catch", {
    method: "POST", headers, body: JSON.stringify({ targetLogin: "@target" })
  });
  assert.equal(catchResponse.status, 200);
  const result = await catchResponse.json();
  assert.equal(result.success, true);
  assert.equal(result.profile.successfulCatches, 1);
  assert.equal(result.profile.collection.length, 1);
  assert.equal(result.event.target, "Target");
  assert.equal(result.players.length, 2);
  assert.equal(result.leaderboard[0].displayName, "Viewer");
});

test("standalone API rejects anonymous Twitch sessions", async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "catch-game-api-anon-"));
  const server = createExtensionServer({
    secret, clientId, filePath: path.join(directory, "players.json"),
    fetchImpl: async () => { throw new Error("Helix must not be called for anonymous sessions"); }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  });
  const response = await fetch(base + "/v1/state", {
    headers: { Authorization: "Bearer " + makeToken({ opaque_user_id: "A-anonymous" }) }
  });
  assert.equal(response.status, 401);
  assert.match((await response.json()).error, /sign in to Twitch/i);
});
