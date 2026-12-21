import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const base = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, base), "utf8");

test("viewer page does not load browser-side game engines or a write API", () => {
    const html = read("index.html");
    assert.match(html, /src="runtime\.js"/);
    assert.doesNotMatch(html, /engine\/(config|core|difficulty|profiles|transactions|runtime|twitch-auth)\.js/);
    assert.doesNotMatch(html, /CATCH_GAME_API_URL|fetch\(/i);
    assert.doesNotMatch(html, /PlayerOne|NightOwl|StarGazer|DarkMatter/);
    assert.match(html, /Twitch Viewer/);
    assert.ok(html.indexOf("https://extension-files.twitch.tv/helper/v1/twitch-ext.min.js") < html.indexOf('src="game.js"'));
});

test("viewer runtime only listens for broadcaster PubSub messages", () => {
    const runtime = read("runtime.js");
    assert.match(runtime, /Twitch\.ext\.listen\("broadcast"/);
    assert.match(runtime, /window\.Twitch\.ext\.viewer/);
    assert.doesNotMatch(runtime, /viewerId = String\(auth && auth\.userId/);
    assert.doesNotMatch(runtime, /Twitch\.ext\.send\(/);
    assert.doesNotMatch(runtime, /fetch\(|XMLHttpRequest|new WebSocket/i);
    assert.doesNotMatch(runtime, /calculateDifficulty|rollMutation|executeCatch|catchChance/i);
    assert.match(runtime, /DecompressionStream/);
    assert.equal(existsSync(new URL("engine/core.js", base)), false);
    assert.equal(existsSync(new URL("backend/server.js", base)), false);
});

test("viewer UI tells users to issue commands in Twitch chat", () => {
    const game = read("game.js");
    assert.match(game, /Streamer\.bot processes the real catch/);
    assert.match(game, /Type !trait in Twitch chat/);
    assert.doesNotMatch(game, /CatchGameConfig/);
});

test("local relay is restricted to the broadcaster and only forwards Streamer.bot output", () => {
    const live = read("live.js");
    assert.match(live, /twitchRole === "broadcaster"/);
    assert.match(live, /new window\.StreamerbotClient/);
    const liveHtml = read("live.html");
    assert.ok(liveHtml.indexOf("https://extension-files.twitch.tv/helper/v1/twitch-ext.min.js") < liveHtml.indexOf('src="streamerbot-client.js"'));
    assert.match(live, /client\.on\("General\.Custom"/);
    assert.match(live, /typeof envelope === "string"/);
    assert.match(live, /envelope = JSON\.parse\(envelope\)/);
    assert.match(live, /doAction\(snapshotActionId\)/);
    assert.match(live, /kind: "catchgame\.event"/);
    assert.match(live, /kind: "catchgame\.snapshot\.chunk"/);
    assert.match(live, /Twitch\.ext\.send\("broadcast"/);
    assert.match(live, /setTimeout\(sendNextPubSub, 1000\)/);
    assert.match(live, /CompressionStream/);
    assert.match(read("live.html"), /src="streamerbot-client\.js"/);
    assert.equal(existsSync(new URL("streamerbot-client.js", base)), true);
    assert.doesNotMatch(read("live.html"), /cdn\.jsdelivr\.net/);
    const localClient = read("streamerbot-client.js");
    assert.match(localClient, /_request\("Authenticate"/);
    assert.match(localClient, /_request\("Subscribe"/);
    assert.match(localClient, /getActions\(\)/);
    assert.match(localClient, /doAction\(action\)/);
});
