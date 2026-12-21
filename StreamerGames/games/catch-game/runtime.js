"use strict";

// Viewer-side code is intentionally read-only.
// It accepts only broadcaster PubSub messages and never sends game-state writes.

const state = {
    players: [],
    leaderboard: [],
    events: [],
    publicConfig: null
};

const pendingSnapshots = new Map();
let viewerId = "";
let selectedProfileId = "";

function parseMessage(message) {
    if (typeof message === "string") {
        try { return JSON.parse(message); } catch (_) { return null; }
    }
    return message && typeof message === "object" ? message : null;
}

function toActivity(event) {
    const occurred = event.occurredAtUtc ? new Date(event.occurredAtUtc) : null;
    return {
        catcher: event.catcher || "Unknown",
        target: event.target || "Unknown",
        tier: event.tier || "",
        rarity: Number(event.rarity || 0),
        mutations: Array.isArray(event.mutations) ? event.mutations : [],
        type: event.type || "catch",
        time: occurred && !Number.isNaN(occurred.getTime())
            ? occurred.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "Recently"
    };
}

function applySnapshot(snapshot) {
    if (!snapshot || snapshot.type !== "snapshot" || snapshot.version !== 1) return;

    state.players = Array.isArray(snapshot.players) ? snapshot.players : [];
    state.leaderboard = Array.isArray(snapshot.leaderboard) ? snapshot.leaderboard : [];
    state.events = Array.isArray(snapshot.events) ? snapshot.events : [];
    state.publicConfig = snapshot.publicConfig || null;

    window.CatchGameUI?.setActivities(state.events.map(toActivity));
    window.CatchGameUI?.renderPublicConfig(state.publicConfig);
    window.CatchGameUI?.renderLeaderboard(state.leaderboard);

    const preferred = state.players.find((player) =>
        String(player.twitchUserId || "") === String(selectedProfileId || viewerId)
    );
    const profile = preferred || null;
    if (profile) {
        selectedProfileId = String(profile.twitchUserId || "");
        window.CatchGameUI?.renderProfile(profile);
        window.CatchGameUI?.setCollection(profile);
    } else {
        window.CatchGameUI?.clearProfile();
        window.CatchGameUI?.setCollection(null);
        window.CatchGameUI?.showMessage(viewerId
            ? "No profile is linked to your Twitch account yet. Search for a player or use !catch in chat."
            : "Search for a player to view their public profile.");
    }
}

async function receiveSnapshotChunk(message) {
    if (!message.snapshotId || !Number.isInteger(message.index) ||
        !Number.isInteger(message.total) || message.total < 1 ||
        message.index < 0 || message.index >= message.total ||
        typeof message.data !== "string") return;

    let bucket = pendingSnapshots.get(message.snapshotId);
    if (!bucket) {
        bucket = { total: message.total, encoding: message.encoding || "base64", chunks: new Array(message.total), received: 0 };
        pendingSnapshots.set(message.snapshotId, bucket);
    }
    if (bucket.total !== message.total || bucket.encoding !== (message.encoding || "base64")) {
        pendingSnapshots.delete(message.snapshotId);
        return;
    }
    if (bucket.chunks[message.index] === undefined) {
        bucket.chunks[message.index] = message.data;
        bucket.received++;
    }
    if (bucket.received !== bucket.total) return;

    pendingSnapshots.delete(message.snapshotId);
    const base64 = bucket.chunks.join("");
    try {
        const binary = atob(base64);
        let bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        if (bucket.encoding === "gzip+base64") {
            if (typeof DecompressionStream === "undefined") {
                throw new Error("This browser does not support compressed game snapshots.");
            }
            const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
            bytes = new Uint8Array(await new Response(stream).arrayBuffer());
        }
        const snapshot = JSON.parse(new TextDecoder().decode(bytes));
        applySnapshot(snapshot);
    } catch (error) {
        console.warn("Catch Game snapshot could not be decoded:", error);
    }
}

function onBroadcast(target, contentType, rawMessage) {
    const message = parseMessage(rawMessage);
    if (!message) return;

    if (message.kind === "catchgame.snapshot.chunk") {
        receiveSnapshotChunk(message);
        return;
    }

    if (message.kind === "catchgame.event" && message.data) {
        const activity = toActivity(message.data);
        window.CatchGameUI?.addActivity(activity);
    }
}

function selectProfile(query) {
    const normalized = String(query || "").trim().replace(/^@/, "").toLowerCase();
    if (!normalized) return;
    const match = state.players.find((player) =>
        String(player.username || "").toLowerCase() === normalized ||
        String(player.displayName || "").toLowerCase() === normalized
    );
    if (!match) {
        window.CatchGameUI?.showMessage("That player is not in the published game data.", true);
        return;
    }
    selectedProfileId = String(match.twitchUserId || "");
    window.CatchGameUI?.renderProfile(match);
    window.CatchGameUI?.setCollection(match);
    window.CatchGameUI?.showMessage("Showing " + (match.displayName || match.username) + "'s public profile.");
}

window.addEventListener("catchgame:profile-search", (event) => selectProfile(event.detail));

if (window.Twitch && window.Twitch.ext) {
    window.Twitch.ext.onAuthorized((auth) => {
        // auth.userId is normally an opaque Extension ID, not a Twitch user ID.
        // Use the numeric linked viewer ID when the viewer has shared identity.
        const viewer = window.Twitch.ext.viewer || {};
        let linkedId = viewer.id ? String(viewer.id) : "";
        const role = String((auth && auth.role) || viewer.role || "").toLowerCase();

        // Twitch represents the broadcaster's own identity as "U" + numeric ID.
        // This special case is safe because the token role is broadcaster.
        if (!linkedId && role === "broadcaster") {
            const broadcasterTokenId = String((auth && auth.userId) || "");
            if (/^U\\d+$/.test(broadcasterTokenId))
                linkedId = broadcasterTokenId.slice(1);
        }

        viewerId = linkedId;
        if (!selectedProfileId) selectedProfileId = viewerId;
    });
    window.Twitch.ext.listen("broadcast", onBroadcast);
}

console.log("Catch Game viewer loaded in read-only PubSub mode.");
