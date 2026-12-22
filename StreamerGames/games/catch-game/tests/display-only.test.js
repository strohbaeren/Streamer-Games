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
});

test("viewer runtime only listens for broadcaster PubSub messages", () => {
    const runtime = read("runtime.js");
    assert.match(runtime, /Twitch\.ext\.listen\("broadcast"/);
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

test("viewer page receives updates directly from Twitch Extension PubSub", () => {
    const runtime = read("runtime.js");
    assert.match(runtime, /Twitch\.ext\.listen\("broadcast"/);
    assert.match(runtime, /catchgame\.snapshot\.chunk/);
    assert.match(runtime, /catchgame\.event/);
    assert.match(runtime, /DecompressionStream/);
    assert.equal(existsSync(new URL("live.js", base)), false);
    assert.equal(existsSync(new URL("live.html", base)), false);
});


test("broadcaster branding settings are included and remain configuration-only", () => {
    const configHtml = read("config.html");
    const configJs = read("config.js");
    const runtime = read("runtime.js");
    const game = read("game.js");
    const styles = read("styles.css");
    assert.match(configHtml, /config\.js/);
    assert.match(configJs, /configuration\.set\("broadcaster"/);
    assert.match(runtime, /configuration\?\.onChanged/);
    assert.match(game, /applyBranding\(config\)/);
    assert.match(game, /mutation-effects/);
    assert.match(styles, /mutation-effect\.mutation-celestial/);
    assert.doesNotMatch(read("index.html"), /CHANNEL GAME WORLD/);
    assert.doesNotMatch(read("video_component.html"), /CHANNEL GAME WORLD/);
});


test("activity feed scrolls its fixed window and preserves manual history position", () => {
    const game = read("game.js");
    assert.match(game, /activityWindow\.scrollHeight - activityWindow\.scrollTop - activityWindow\.clientHeight <= 48/);
    assert.match(game, /activityWindow\.scrollTop = wasAtBottom/);
    assert.doesNotMatch(game, /activityList\.scrollTop = activityList\.scrollHeight/);
});


test("temporary mutation previews only appear in ca11meoskar collection data", () => {
    const game = read("game.js");
    const index = read("index.html");
    const video = read("video_component.html");
    assert.match(game, /TEMPORARY_PREVIEW_USERNAME = "ca11meoskar"/);
    assert.match(game, /getTemporaryMutationPreviews\(profile\)/);
    assert.match(game, /const collection = \[\.\.\.realCollection, \.\.\.previewCollection\]/);
    for (const mutation of ["Golden", "Frozen", "Void", "Rainbow", "Celestial", "Corrupted", "Just_"]) {
        assert.match(game, new RegExp('mutations: \\["' + mutation + '"\\]'));
    }
    assert.doesNotMatch(index, /mutation-showcase-grid|Mutation visual previews/);
    assert.doesNotMatch(video, /mutation-showcase-grid|Mutation visual previews/);
});
