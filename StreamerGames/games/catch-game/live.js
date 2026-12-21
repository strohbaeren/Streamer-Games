"use strict";

const statusElement = document.getElementById("status");
const detailsElement = document.getElementById("details");
const connectButton = document.getElementById("connect");
const disconnectButton = document.getElementById("disconnect");

let twitchAuthorized = false;
let twitchRole = "";
let socket = null;
let requestCounter = 0;
let authenticated = false;
let subscribed = false;
let pubsubQueue = [];
let sendingTimer = null;
let snapshotTimer = null;

function setStatus(text, kind = "") {
    statusElement.textContent = text;
    statusElement.className = kind;
}

function requestId(prefix) {
    requestCounter++;
    return prefix + "-" + requestCounter;
}

function sendRequest(payload) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(payload));
    return true;
}

async function sha256Base64(value) {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    let binary = "";
    new Uint8Array(digest).forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary);
}

async function authenticateFromHello(message) {
    const auth = message.authentication;
    if (!auth) {
        finishConnection();
        return;
    }
    const password = document.getElementById("password").value;
    if (!password) {
        setStatus("Streamer.bot requires a WebSocket password. Enter it above and reconnect.", "warning");
        if (socket) socket.close();
        return;
    }
    try {
        const secret = await sha256Base64(password + auth.salt);
        const authentication = await sha256Base64(secret + auth.challenge);
        const id = requestId("catchgame-auth");
        socket.send(JSON.stringify({ request: "Authenticate", id, authentication }));
        pendingAuthId = id;
    } catch (error) {
        setStatus("Could not authenticate: " + error.message, "warning");
        if (socket) socket.close();
    }
}

let pendingAuthId = null;
let pendingEventsId = null;
let pendingSubscribeId = null;
let pendingSnapshotId = null;

function finishConnection() {
    if (authenticated || subscribed) return;
    authenticated = true;
    pendingEventsId = requestId("catchgame-events");
    sendRequest({ request: "GetEvents", id: pendingEventsId });
    setStatus("Connected. Checking available Streamer.bot events…", "good");
}

function subscribeToCustomEvents(eventMap) {
    const categories = Object.keys(eventMap || {});
    const category = categories.find((name) =>
        Array.isArray(eventMap[name]) && eventMap[name].some((value) => String(value).toLowerCase() === "custom")
    );
    if (!category) {
        setStatus("This Streamer.bot instance did not report the Custom event category.", "warning");
        return;
    }
    pendingSubscribeId = requestId("catchgame-subscribe");
    sendRequest({
        request: "Subscribe",
        id: pendingSubscribeId,
        events: { [category]: ["Custom"] }
    });
    setStatus("Connected. Subscribing to local Catch Game events…", "good");
}

function requestSnapshot() {
    if (pubsubQueue.length > 0) return;
    pendingSnapshotId = requestId("catchgame-snapshot");
    sendRequest({
        request: "DoAction",
        id: pendingSnapshotId,
        action: { name: "CatchGame - Publish Snapshot" }
    });
    setStatus("Connected. Requesting the current game snapshot…", "good");
}

function handleLocalMessage(raw) {
    let message;
    try { message = JSON.parse(raw); } catch (_) { return; }

    if (message.request === "Hello") {
        authenticateFromHello(message);
        return;
    }

    if (message.id && message.id === pendingAuthId) {
        if (message.status === "ok") finishConnection();
        else {
            setStatus("Streamer.bot authentication failed. Check the WebSocket password.", "warning");
            if (socket) socket.close();
        }
        return;
    }

    if (message.id && message.id === pendingEventsId) {
        if (message.status === "ok" && message.events) subscribeToCustomEvents(message.events);
        else setStatus("Could not read the available Streamer.bot events.", "warning");
        return;
    }

    if (message.id && message.id === pendingSubscribeId) {
        if (message.status === "ok") {
            subscribed = true;
            requestSnapshot();
            if (!snapshotTimer) snapshotTimer = setInterval(requestSnapshot, 60000);
        } else {
            setStatus("Could not subscribe to Streamer.bot events.", "warning");
        }
        return;
    }

    if (message.id && message.id === pendingSnapshotId) {
        if (message.status === "ok") {
            setStatus("Connected. Waiting for the current snapshot…", "good");
        } else {
            setStatus("Could not request the snapshot. Check that the Publish Snapshot action exists.", "warning");
        }
        return;
    }

    const event = message.event || {};
    const data = message.data || {};
    if (event.source !== "Custom") return;

    if (event.type === "CatchGame") {
        enqueuePubSub({ kind: "catchgame.event", data }, true);
        return;
    }

    if (event.type === "CatchGameSnapshot" && data.type === "snapshot") {
        enqueueSnapshot(data);
    }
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
        window.Twitch.ext.send("broadcast", "application/json", encoded);
    } else {
        setStatus("Twitch broadcaster authorization is missing; PubSub message was not sent.", "warning");
    }
    updateQueueStatus();
    sendingTimer = setTimeout(sendNextPubSub, 1000);
}

function connect() {
    if (!twitchAuthorized || twitchRole !== "broadcaster") {
        setStatus("Open this page from the broadcaster's Twitch Dashboard Live module.", "warning");
        return;
    }
    if (socket && socket.readyState === WebSocket.OPEN) return;

    const host = document.getElementById("host").value.trim() || "127.0.0.1";
    const port = Number(document.getElementById("port").value) || 8080;
    const url = "ws://" + host + ":" + port + "/";
    setStatus("Connecting to " + url + "…");

    try {
        socket = new WebSocket(url);
    } catch (error) {
        setStatus("Could not create the local WebSocket connection: " + error.message, "warning");
        return;
    }

    socket.onopen = () => {
        connectButton.disabled = true;
        disconnectButton.disabled = false;
        setStatus("Local WebSocket opened. Waiting for Streamer.bot…");
    };
    socket.onmessage = (event) => handleLocalMessage(event.data);
    socket.onerror = () => setStatus("Could not connect. Check Streamer.bot's WebSocket Server settings and port.", "warning");
    socket.onclose = () => {
        socket = null;
        authenticated = false;
        subscribed = false;
        pendingAuthId = null;
        pendingEventsId = null;
        pendingSubscribeId = null;
        pendingSnapshotId = null;
        if (snapshotTimer) clearInterval(snapshotTimer);
        snapshotTimer = null;
        connectButton.disabled = false;
        disconnectButton.disabled = true;
        setStatus("Disconnected from Streamer.bot.");
    };
}

function disconnect() {
    if (socket) socket.close();
    socket = null;
    authenticated = false;
    subscribed = false;
    pubsubQueue = [];
    if (sendingTimer) clearTimeout(sendingTimer);
    if (snapshotTimer) clearInterval(snapshotTimer);
    sendingTimer = null;
    snapshotTimer = null;
    connectButton.disabled = false;
    disconnectButton.disabled = true;
    updateQueueStatus();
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
