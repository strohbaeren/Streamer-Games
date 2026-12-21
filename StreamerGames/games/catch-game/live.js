"use strict";

const statusElement = document.getElementById("status");
const detailsElement = document.getElementById("details");
const connectButton = document.getElementById("connect");
const disconnectButton = document.getElementById("disconnect");

let twitchAuthorized = false;
let twitchRole = "";
let client = null;
let snapshotActionId = null;
let snapshotPending = false;
let snapshotTimer = null;
let pubsubQueue = [];
let sendingTimer = null;

function setStatus(text, kind = "") {
    statusElement.textContent = text;
    statusElement.className = kind;
}

function enqueuePubSub(message, priority = false) {
    if (priority) pubsubQueue.unshift(message);
    else pubsubQueue.push(message);
    updateQueueStatus();
    if (!sendingTimer) sendNextPubSub();
}

async function enqueueSnapshot(snapshot) {
    const jsonBytes = new TextEncoder().encode(JSON.stringify(snapshot));
    let bytes = jsonBytes;
    let encoding = "base64";
    if (typeof CompressionStream !== "undefined") {
        try {
            const compressedStream = new Blob([jsonBytes]).stream().pipeThrough(new CompressionStream("gzip"));
            bytes = new Uint8Array(await new Response(compressedStream).arrayBuffer());
            encoding = "gzip+base64";
        } catch (_) {
            bytes = jsonBytes;
            encoding = "base64";
        }
    }

    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const base64 = btoa(binary);
    const chunkSize = 2800;
    const total = Math.ceil(base64.length / chunkSize);
    const snapshotId = String(snapshot.snapshotId || Date.now());

    for (let index = 0; index < total; index++) {
        enqueuePubSub({
            kind: "catchgame.snapshot.chunk",
            snapshotId,
            index,
            total,
            encoding,
            data: base64.slice(index * chunkSize, (index + 1) * chunkSize)
        });
    }
    setStatus("Snapshot queued: " + total + " message(s). Sending to viewers…", "good");
}

function updateQueueStatus() {
    if (pubsubQueue.length > 0) {
        detailsElement.textContent = "Relay queue: " + pubsubQueue.length + " message(s) waiting. Keep this page open.";
    } else {
        detailsElement.textContent = "Relay is connected. Keep this Live Config page open while the extension is in use.";
    }
}

function sendNextPubSub() {
    if (!pubsubQueue.length) {
        sendingTimer = null;
        updateQueueStatus();
        return;
    }

    const message = pubsubQueue.shift();
    const encoded = JSON.stringify(message);
    const size = new TextEncoder().encode(encoded).length;
    if (size > 5000) {
        console.warn("Skipped oversized Catch Game PubSub message:", size);
    } else if (window.Twitch && window.Twitch.ext && twitchAuthorized && twitchRole === "broadcaster") {
        try {
            window.Twitch.ext.send("broadcast", "application/json", encoded);
        } catch (error) {
            console.warn("Twitch PubSub send failed:", error);
            setStatus("Twitch PubSub could not send a relay message.", "warning");
        }
    } else {
        setStatus("Twitch broadcaster authorization is missing; PubSub message was not sent.", "warning");
    }

    updateQueueStatus();
    sendingTimer = setTimeout(sendNextPubSub, 1000);
}

function handleCustomEvent(payload) {
    // CPH.WebsocketBroadcastJson emits General.Custom.data as a JSON string.
    // Accept both string and object payloads so valid game events are not dropped.
    let envelope = payload && payload.data != null ? payload.data : null;
    if (typeof envelope === "string") {
        try {
            envelope = JSON.parse(envelope);
        } catch (error) {
            console.warn("Streamer.bot sent an invalid Catch Game custom event:", error);
            return;
        }
    }
    if (!envelope || typeof envelope !== "object") return;

    if (envelope.event === "CatchGame" && envelope.data) {
        enqueuePubSub({ kind: "catchgame.event", data: envelope.data }, true);
    } else if (envelope.event === "CatchGameSnapshot" && envelope.data && envelope.data.type === "snapshot") {
        enqueueSnapshot(envelope.data);
    }
}

async function requestSnapshot() {
    if (!client || !snapshotActionId || snapshotPending || pubsubQueue.length > 0) return;
    snapshotPending = true;
    try {
        const result = await client.doAction(snapshotActionId);
        if (result && result.status === "error") {
            throw new Error(result.message || "Snapshot action failed.");
        }
        setStatus("Connected. Requested the latest game snapshot.", "good");
    } catch (error) {
        setStatus("Could not request the game snapshot: " + error.message, "warning");
    } finally {
        snapshotPending = false;
    }
}

async function handleConnected(info) {
    setStatus("Connected to Streamer.bot " + (info && info.version ? info.version : "") + ". Checking relay action…", "good");
    try {
        const response = await client.getActions();
        const actions = Array.isArray(response && response.actions) ? response.actions : [];
        const action = actions.find((item) => item.name === "CatchGame - Publish Snapshot");
        if (!action) {
            setStatus("Connected, but the 'CatchGame - Publish Snapshot' action is missing. Import the updated Streamer.bot package.", "warning");
            return;
        }
        snapshotActionId = action.id;
        await requestSnapshot();
        if (!snapshotTimer) snapshotTimer = setInterval(requestSnapshot, 60000);
    } catch (error) {
        setStatus("Could not read Streamer.bot actions: " + error.message, "warning");
    }
}

function connect() {
    if (!twitchAuthorized || twitchRole !== "broadcaster") {
        setStatus("Open this page from the broadcaster's Twitch Dashboard Live module.", "warning");
        return;
    }
    if (client) return;
    if (typeof window.StreamerbotClient !== "function") {
        setStatus("The official Streamer.bot client library did not load. Check the extension's allowed domains.", "warning");
        return;
    }

    const host = document.getElementById("host").value.trim() || "127.0.0.1";
    const port = Number(document.getElementById("port").value) || 8080;
    const password = document.getElementById("password").value;

    connectButton.disabled = true;
    disconnectButton.disabled = false;
    setStatus("Connecting to Streamer.bot at " + host + ":" + port + "…");

    client = new window.StreamerbotClient({
        host,
        port,
        endpoint: "/",
        password,
        immediate: false,
        autoReconnect: true,
        onConnect: handleConnected,
        onDisconnect: () => {
            snapshotActionId = null;
            snapshotPending = false;
            setStatus("Disconnected from Streamer.bot. Reconnecting…", "warning");
        },
        onError: (error) => {
            setStatus("Streamer.bot connection error: " + (error && error.message ? error.message : "unknown error"), "warning");
        }
    });

    // Register before connecting so no initial custom events are missed.
    client.on("General.Custom", handleCustomEvent);
    client.connect().catch((error) => {
        setStatus("Could not connect to Streamer.bot: " + error.message, "warning");
        disconnect();
    });
}

function disconnect() {
    if (snapshotTimer) clearInterval(snapshotTimer);
    snapshotTimer = null;
    if (sendingTimer) clearTimeout(sendingTimer);
    sendingTimer = null;
    if (client) {
        try { client.disconnect(); } catch (_) { /* Ignore disconnect cleanup errors. */ }
    }
    client = null;
    snapshotActionId = null;
    snapshotPending = false;
    pubsubQueue = [];
    connectButton.disabled = false;
    disconnectButton.disabled = true;
    updateQueueStatus();
    setStatus("Disconnected from Streamer.bot.");
}

connectButton.addEventListener("click", connect);
disconnectButton.addEventListener("click", disconnect);

if (window.Twitch && window.Twitch.ext) {
    window.Twitch.ext.onAuthorized((auth) => {
        twitchAuthorized = !!auth && !!auth.token;
        twitchRole = String((auth && auth.role) || (window.Twitch.ext.viewer && window.Twitch.ext.viewer.role) || "").toLowerCase();
        if (twitchAuthorized && twitchRole === "broadcaster") {
            setStatus("Twitch broadcaster authorized. Connect to Streamer.bot when it is running.", "good");
        } else {
            setStatus("This relay is available only to the broadcaster in the Twitch Dashboard Live module.", "warning");
            connectButton.disabled = true;
        }
    });
} else {
    setStatus("Twitch Extension Helper was not detected. Open this page through Twitch's Live Config view.", "warning");
    connectButton.disabled = true;
}

window.addEventListener("beforeunload", disconnect);
