"use strict";

// Viewer-side code is intentionally read-only.
// It accepts only broadcaster PubSub messages and never sends game-state writes.

const state = {
    players: [],
    leaderboard: [],
    events: [],
    publicConfig: null
};

const twitchUsers = new Map();
const pendingTwitchUserIds = new Set();
let helixToken = "";
let twitchClientId = "";
let viewerTwitchId = "";

const pendingSnapshots = new Map();
const liveEvents = [];
let viewerId = "";
let selectedProfileId = "";
let selectedCollectionProfileId = "";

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

async function fetchHelixUsers(userIds) {
    const ids = [...new Set((userIds || []).map((id) => String(id || '').trim()).filter((id) => /^\\d+$/.test(id)))];
    const missing = ids.filter((id) => !twitchUsers.has(id) && !pendingTwitchUserIds.has(id));
    if (!helixToken || !twitchClientId || missing.length === 0) return;
    for (let start = 0; start < missing.length; start += 100) {
        const batch = missing.slice(start, start + 100);
        batch.forEach((id) => pendingTwitchUserIds.add(id));
        const params = new URLSearchParams();
        batch.forEach((id) => params.append('id', id));
        try {
            const response = await fetch('https://api.twitch.tv/helix/users?' + params.toString(), {
                headers: { 'Authorization': 'Extension ' + helixToken, 'Client-Id': twitchClientId }
            });
            if (!response.ok) throw new Error('Twitch Get Users returned HTTP ' + response.status);
            const payload = await response.json();
            (payload.data || []).forEach((user) => twitchUsers.set(String(user.id), user));
        } catch (error) {
            console.warn('Catch Game could not load Twitch profile details:', error);
        } finally {
            batch.forEach((id) => pendingTwitchUserIds.delete(id));
        }
    }
    applyTwitchProfilesToSnapshot();
}

function applyTwitchProfilesToSnapshot() {
    state.players.forEach((player) => {
        const user = twitchUsers.get(String(player.twitchUserId || ''));
        if (!user) return;
        player.username = user.login || player.username;
        player.displayName = user.display_name || player.displayName || player.username;
        player.profileImageUrl = user.profile_image_url || '';
    });
    state.leaderboard.forEach((player) => {
        const user = twitchUsers.get(String(player.twitchUserId || ''));
        if (!user) return;
        player.username = user.login || player.username;
        player.displayName = user.display_name || player.displayName || player.username;
        player.profileImageUrl = user.profile_image_url || '';
    });
    state.players.forEach((player) => {
        (player.collection || []).forEach((item) => {
            const user = twitchUsers.get(String(item.targetUserId || ''));
            if (!user) return;
            item.username = user.login || item.username;
            item.displayName = user.display_name || item.displayName || item.username;
            item.profileImageUrl = user.profile_image_url || '';
        });
    });
    window.CatchGameUI?.renderLeaderboard(state.leaderboard);
    const profileId = String(selectedProfileId || viewerTwitchId || '');
    const profile = state.players.find((player) => String(player.twitchUserId || '') === profileId);
    if (profile) window.CatchGameUI?.renderProfile(profile);
    const collectionId = String(selectedCollectionProfileId || profileId);
    const collectionProfile = state.players.find((player) => String(player.twitchUserId || '') === collectionId);
    if (collectionProfile) window.CatchGameUI?.setCollection(collectionProfile);
}

async function fetchCurrentViewer() {
    if (!helixToken || !twitchClientId) return;
    try {
        const response = await fetch('https://api.twitch.tv/helix/users', {
            headers: { 'Authorization': 'Extension ' + helixToken, 'Client-Id': twitchClientId }
        });
        if (!response.ok) throw new Error('Twitch viewer lookup returned HTTP ' + response.status);
        const payload = await response.json();
        const user = Array.isArray(payload.data) ? payload.data[0] : null;
        if (!user) return;
        viewerTwitchId = String(user.id || '');
        viewerId = viewerTwitchId;
        twitchUsers.set(viewerTwitchId, user);
        window.CatchGameUI?.setViewer(user);
        if (state.players.length) {
            applyTwitchProfilesToSnapshot();
            const profile = state.players.find((player) => String(player.twitchUserId || '') === viewerTwitchId);
            if (profile) {
                selectedProfileId = viewerTwitchId;
                window.CatchGameUI?.renderProfile(profile);
                if (!selectedCollectionProfileId) {
                    selectedCollectionProfileId = viewerTwitchId;
                    window.CatchGameUI?.setCollection(profile);
                }
            }
        }
    } catch (error) {
        console.warn('Catch Game could not identify the current Twitch viewer:', error);
        const linkedId = String(window.Twitch?.ext?.viewer?.id || '');
        if (/^\\d+$/.test(linkedId)) {
            viewerTwitchId = linkedId;
            viewerId = linkedId;
            fetchHelixUsers([linkedId]).then(() => {
                const user = twitchUsers.get(linkedId);
                if (user) window.CatchGameUI?.setViewer(user);
            });
        }
    }
}

function requestSnapshotTwitchProfiles() {
    const ids = [];
    state.players.forEach((player) => {
        if (player.twitchUserId) ids.push(player.twitchUserId);
        (player.collection || []).forEach((item) => { if (item.targetUserId) ids.push(item.targetUserId); });
    });
    state.leaderboard.forEach((player) => { if (player.twitchUserId) ids.push(player.twitchUserId); });
    fetchHelixUsers(ids);
}
function applySnapshot(snapshot) {
    if (!snapshot || snapshot.type !== "snapshot" || snapshot.version !== 1) return;

    state.players = Array.isArray(snapshot.players) ? snapshot.players : [];
    state.leaderboard = Array.isArray(snapshot.leaderboard) ? snapshot.leaderboard : [];
    state.events = Array.isArray(snapshot.events) ? snapshot.events : [];
    state.publicConfig = snapshot.publicConfig || null;

    renderActivities();
    window.CatchGameUI?.renderPublicConfig(state.publicConfig);
    window.CatchGameUI?.renderLeaderboard(state.leaderboard);
    requestSnapshotTwitchProfiles();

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
    } else {
        window.CatchGameUI?.clearProfile();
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
    window.Twitch.ext.onAuthorized((auth) => {
        // auth.userId is opaque; use the Extension Helix JWT for the real Twitch account.
        helixToken = String(auth?.helixToken || '');
        twitchClientId = String(auth?.clientId || '');
        const linkedId = String(window.Twitch?.ext?.viewer?.id || '');
        viewerTwitchId = /^\\d+$/.test(linkedId) ? linkedId : '';
        viewerId = viewerTwitchId;
        if (viewerTwitchId && !selectedProfileId) selectedProfileId = viewerTwitchId;
        fetchCurrentViewer();
        requestSnapshotTwitchProfiles();
        console.info('Catch Game Twitch authorization:', {
            hasHelixToken: !!helixToken,
            hasClientId: !!twitchClientId,
            hasLinkedViewerId: !!viewerTwitchId
        });
    });
    window.Twitch.ext.listen("broadcast", onBroadcast);
}

console.log("Catch Game viewer loaded in read-only PubSub mode.");
