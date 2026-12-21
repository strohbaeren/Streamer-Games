"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createTwitchAuthBridge } = require("../engine/twitch-auth.js");

test("reports unavailable when the Twitch Extension Helper is absent", () => {
  const bridge = createTwitchAuthBridge(null);
  assert.equal(bridge.start(), false);
  assert.equal(bridge.getState().available, false);
  assert.equal(bridge.getState().authorized, false);
});

test("captures Twitch authorization and channel context without exposing mutable state", () => {
  let authorized;
  let context;
  const twitch = {
    ext: {
      onAuthorized(callback) { authorized = callback; },
      onContext(callback) { context = callback; }
    }
  };
  const bridge = createTwitchAuthBridge(twitch);
  const snapshots = [];
  bridge.subscribe(value => snapshots.push(value));

  assert.equal(bridge.start(), true);
  authorized({ token: "short-lived-jwt", userId: "U-opaque", role: "viewer" });
  context({ channelId: "123456" });

  const state = bridge.getState();
  assert.equal(state.authorized, true);
  assert.equal(state.token, "short-lived-jwt");
  assert.equal(state.opaqueUserId, "U-opaque");
  assert.equal(state.role, "viewer");
  assert.equal(state.channelId, "123456");
  assert.equal(Object.isFrozen(state), true);
  assert.ok(snapshots.length >= 3);
});

test("handles authorization refreshes and missing optional fields safely", () => {
  let authorized;
  const bridge = createTwitchAuthBridge({
    ext: { onAuthorized(callback) { authorized = callback; } }
  });
  bridge.start();
  authorized({ token: "first" });
  authorized({ token: "refreshed", role: "broadcaster" });

  assert.equal(bridge.getState().token, "refreshed");
  assert.equal(bridge.getState().role, "broadcaster");
  assert.equal(bridge.getState().opaqueUserId, null);
});
