"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { verifyTwitchExtensionJwt, readBearerToken, TwitchAuthError } = require("../auth");

const now = 1_800_000_000;
const secret = Buffer.from("test-only-extension-secret");
const clientId = "extension-client-id";

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}
function sign(payload, key = secret, header = { alg: "HS256", typ: "JWT" }) {
  const unsigned = encode(header) + "." + encode(payload);
  const signature = crypto.createHmac("sha256", key).update(unsigned).digest("base64url");
  return unsigned + "." + signature;
}
const claims = overrides => ({
  exp: now + 300,
  iat: now,
  aud: clientId,
  channel_id: "123456",
  user_id: "7890",
  role: "viewer",
  ...overrides
});
const options = { secret, clientId, nowSeconds: now };

test("verifies a valid Twitch viewer JWT and returns only required identity fields", () => {
  const result = verifyTwitchExtensionJwt(sign(claims()), options);
  assert.deepEqual(result, {
    channelId: "123456",
    userId: "7890",
    opaqueUserId: null,
    role: "viewer",
    isBroadcaster: false,
    issuedAt: now,
    expiresAt: now + 300
  });
  assert.equal(Object.isFrozen(result), true);
});

test("rejects a modified signature", () => {
  const token = sign(claims()).replace(/.$/, "x");
  assert.throws(() => verifyTwitchExtensionJwt(token, options), TwitchAuthError);
});

test("rejects expired, wrong-audience, wrong-algorithm, and malformed claims", () => {
  assert.throws(() => verifyTwitchExtensionJwt(sign(claims({ exp: now - 60 })), options), /expired/);
  assert.throws(() => verifyTwitchExtensionJwt(sign(claims({ aud: "another-extension" })), options), /another extension/);
  assert.throws(() => verifyTwitchExtensionJwt(sign(claims(), secret, { alg: "none", typ: "JWT" }), options), /Unsupported/);
  assert.throws(() => verifyTwitchExtensionJwt(sign(claims({ channel_id: "not-a-channel" })), options), /channel/);
  assert.throws(() => verifyTwitchExtensionJwt("not-a-jwt", options), /Malformed/);
});

test("supports Twitch viewer tokens with opaque identity and broadcaster role", () => {
  const viewer = verifyTwitchExtensionJwt(sign(claims({ user_id: undefined, opaque_user_id: "U-opaque" })), options);
  assert.equal(viewer.userId, null);
  assert.equal(viewer.opaqueUserId, "U-opaque");
  const broadcaster = verifyTwitchExtensionJwt(sign(claims({ role: "broadcaster" })), options);
  assert.equal(broadcaster.isBroadcaster, true);
});

test("extracts only a Bearer authorization token", () => {
  assert.equal(readBearerToken("Bearer abc.def.ghi"), "abc.def.ghi");
  assert.throws(() => readBearerToken("Basic abc"), /bearer token/);
});
