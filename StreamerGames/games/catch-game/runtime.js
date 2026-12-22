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
const liveEvents = [];
let viewerId = "";
let selectedProfileId = "";
let selectedCollectionProfileId = "";
let authorizedChannelId = "";

function snapshotCacheKey(channelId) {
    return "catchgame.snapshot.v1." + String(channelId || "");
}

function saveCachedSnapshot(snapshot) {
    if (!authorizedChannelId || !snapshot) return;
    try {
        localStorage.setItem(snapshotCacheKey(authorizedChannelId), JSON.stringify(snapshot));
    } catch (error) {
        // Storage may be unavailable or full in an embedded Twitch viewer.
        console.warn("Catch Game could not cache the latest snapshot:", error);
    }
}

function loadCachedSnapshot(channelId) {
    if (!channelId) return;
    try {
        const cached = localStorage.getItem(snapshotCacheKey(channelId));
        if (!cached) return;
        const snapshot = JSON.parse(cached);
        if (snapshot && snapshot.type === "snapshot" && snapshot.version === 1) {
            console.info("Catch Game loading its last saved snapshot while live data refreshes.");
            applySnapshot(snapshot);
        }
    } catch (error) {
        console.warn("Catch Game cached snapshot could not be loaded:", error);
    }
}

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
        eventId: [event.type || "catch", event.catcherId || event.catcher || "", event.targetId || event.target || "", event.occurredAtUtc || ""].join("|"),
        occurredAtUtc: event.occurredAtUtc || "",
        time: occurred && !Number.isNaN(occurred.getTime())
            ? occurred.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "Recently"
    };
}

function renderActivities() {
    const mergedEvents = new Map();
    [...state.events.map(toActivity), ...liveEvents].forEach((activity) => {
        const key = activity.eventId || [activity.type, activity.catcher, activity.target, activity.time].join("|");
        mergedEvents.set(key, activity);
    });
    window.CatchGameUI?.setActivities([...mergedEvents.values()].slice(-50));
}

function applySnapshot(snapshot) {
    if (!snapshot || snapshot.type !== "snapshot" || snapshot.version !== 1) return;

    state.players = Array.isArray(snapshot.players) ? snapshot.players : [];
    state.leaderboard = Array.isArray(snapshot.leaderboard) ? snapshot.leaderboard : [];
    state.events = Array.isArray(snapshot.events) ? snapshot.events : [];
    state.publicConfig = snapshot.publicConfig || null;
    saveCachedSnapshot(snapshot);

    renderActivities();
    window.CatchGameUI?.renderPublicConfig(state.publicConfig);
    window.CatchGameUI?.renderLeaderboard(state.leaderboard);

    const profileLookupId = String(selectedProfileId || viewerId || "");
    const preferred = profileLookupId
        ? state.players.find((player) =>
            String(player.twitchUserId || "").trim() === profileLookupId.trim()
        )
        : null;
    console.info("Catch Game snapshot applied:", {
        viewerId,
        selectedProfileId,
        profileLookupId,
        players: state.players.length,
        leaderboard: state.leaderboard.length,
        viewerProfileFound: !!preferred,
        availablePlayerIds: state.players.map((player) => String(player.twitchUserId || ""))
    });
    const profile = preferred || null;
    if (profile) {
        selectedProfileId = String(profile.twitchUserId || "");
        window.CatchGameUI?.renderProfile(profile);
        if (viewerId && String(profile.twitchUserId || "") === viewerId) {
            window.CatchGameUI?.setViewer(profile);
        }
    } else {
        window.CatchGameUI?.clearProfile();
        window.CatchGameUI?.setViewer(null);
        window.CatchGameUI?.showMessage(viewerId
            ? "No profile is linked to your Twitch account yet. Search for a player or use !catch in chat."
            : "Search for a player to view their public profile.");
    }

    const collectionProfile = selectedCollectionProfileId
        ? state.players.find((player) => String(player.twitchUserId || "") === selectedCollectionProfileId)
        : profile;
    if (collectionProfile) {
        selectedCollectionProfileId = String(collectionProfile.twitchUserId || "");
        window.CatchGameUI?.setCollection(collectionProfile);
    } else if (!selectedCollectionProfileId) {
        window.CatchGameUI?.setCollection(null);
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
        if (activity.eventId && !liveEvents.some((item) => item.eventId === activity.eventId)) {
            liveEvents.push(activity);
            while (liveEvents.length > 50) liveEvents.shift();
        }
        renderActivities();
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
    selectedCollectionProfileId = String(match.twitchUserId || "");
    window.CatchGameUI?.renderProfile(match);
    window.CatchGameUI?.setCollection(match);
    window.CatchGameUI?.showMessage("Showing " + (match.displayName || match.username) + "'s public profile.");
}

function selectCollectionProfile(query) {
    const normalized = String(query || "").trim().replace(/^@/, "").toLowerCase();
    if (!normalized) return;
    const match = state.players.find((player) =>
        String(player.username || "").toLowerCase() === normalized ||
        String(player.displayName || "").toLowerCase() === normalized
    );
    if (!match) {
        selectedCollectionProfileId = "";
        window.CatchGameUI?.setCollection(null);
        window.CatchGameUI?.showCollectionSearchMessage(
            "Player not found in the published game data. Check the Twitch username and try again.",
            true
        );
        return;
    }
    selectedCollectionProfileId = String(match.twitchUserId || "");
    window.CatchGameUI?.setCollection(match);
}

window.addEventListener("catchgame:profile-search", (event) => selectProfile(event.detail));
window.addEventListener("catchgame:collection-search", (event) => selectCollectionProfile(event.detail));

if (window.Twitch && window.Twitch.ext) {
    const syncBroadcasterBranding = () => {
        const segment = window.Twitch?.ext?.configuration?.broadcaster;
        let config = {};
        try { config = segment?.content ? JSON.parse(segment.content) : {}; }
        catch (error) { console.warn("Catch Game branding configuration could not be parsed:", error); }
        window.CatchGameUI?.applyBranding(config);
    };
    window.Twitch.ext.configuration?.onChanged(syncBroadcasterBranding);
    syncBroadcasterBranding();

    window.Twitch.ext.onAuthorized((auth) => {
        // auth.userId is an opaque Extension ID. viewer.id is the numeric Twitch ID
        // only when the viewer has shared their identity with this Extension.
        const linkedId = String(window.Twitch?.ext?.viewer?.id || '').trim();
        const viewerRole = String(window.Twitch?.ext?.viewer?.role || '');
        const broadcasterId = String(auth?.channelId || '').trim();
        authorizedChannelId = broadcasterId;
        viewerId = /^\d+$/.test(linkedId)
            ? linkedId
            : (viewerRole === 'broadcaster' && /^\d+$/.test(broadcasterId) ? broadcasterId : '');
        if (!selectedProfileId && viewerId) selectedProfileId = viewerId;

        // Restore the last successful snapshot immediately so the feed,
        // leaderboard and profile are populated while the fresh broadcast arrives.
        loadCachedSnapshot(authorizedChannelId);

        if (viewerId) {
            const viewerProfile = state.players.find((player) => String(player.twitchUserId || '') === viewerId);
            if (viewerProfile) {
                if (!selectedProfileId || selectedProfileId === viewerId) {
                    selectedProfileId = viewerId;
                    window.CatchGameUI?.renderProfile(viewerProfile);
                }
                window.CatchGameUI?.setViewer(viewerProfile);
                if (!selectedCollectionProfileId) {
                    selectedCollectionProfileId = viewerId;
                    window.CatchGameUI?.setCollection(viewerProfile);
                }
            }
        }
        console.info('Catch Game Twitch authorization:', {
            hasLinkedViewerId: !!viewerId
        });
    });
    window.Twitch.ext.listen("broadcast", onBroadcast);
    document.querySelector('.viewer')?.addEventListener('click', () => {
        if (!window.Twitch?.ext?.viewer?.id && window.Twitch?.ext?.viewer?.role !== 'broadcaster' && window.Twitch?.ext?.actions?.requestIdShare) {
            window.Twitch.ext.actions.requestIdShare();
        }
    });
}

console.log("Catch Game viewer loaded in read-only PubSub mode.");
