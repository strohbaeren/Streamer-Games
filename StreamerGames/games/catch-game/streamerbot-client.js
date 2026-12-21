/*
 * Minimal browser client for the Streamer.bot WebSocket API.
 * Implements only the methods used by the Catch Game broadcaster relay.
 * Protocol references: https://docs.streamer.bot/api/websocket
 */
(function (global) {
    "use strict";

    class StreamerbotClient {
        constructor(options) {
            this.options = Object.assign({
                host: "localhost",
                port: 8080,
                endpoint: "/",
                scheme: "ws",
                password: "",
                autoReconnect: true
            }, options || {});
            this.socket = null;
            this.info = null;
            this.ready = false;
            this.manualClose = false;
            this.listeners = [];
            this.pending = new Map();
            this.requestNumber = 0;
            this.connectPromise = null;
            this.reconnectTimer = null;
        }

        on(eventName, callback) {
            if (typeof eventName !== "string" || typeof callback !== "function") return;
            this.listeners.push({ eventName, callback });
            if (this.ready) this._subscribe().catch((error) => this._reportError(error));
        }

        connect() {
            if (this.ready) return Promise.resolve();
            if (this.connectPromise) return this.connectPromise;

            this.manualClose = false;
            const scheme = this.options.scheme || "ws";
            const host = this.options.host || "localhost";
            const port = Number(this.options.port) || 8080;
            let endpoint = this.options.endpoint || "/";
            if (!endpoint.startsWith("/")) endpoint = "/" + endpoint;
            const url = scheme + "://" + host + ":" + port + endpoint;

            this.connectPromise = new Promise((resolve, reject) => {
                let settled = false;
                const timeout = setTimeout(() => {
                    if (settled) return;
                    settled = true;
                    reject(new Error("Timed out waiting for Streamer.bot handshake."));
                    this._closeSocket();
                }, 12000);

                try {
                    this.socket = new WebSocket(url);
                } catch (error) {
                    clearTimeout(timeout);
                    this.connectPromise = null;
                    reject(error);
                    return;
                }

                this.socket.onmessage = (event) => {
                    this._handleMessage(event.data).catch((error) => {
                        this._reportError(error);
                        if (!settled) {
                            settled = true;
                            clearTimeout(timeout);
                            reject(error);
                        }
                    });
                };

                this.socket.onerror = () => {
                    const error = new Error("WebSocket connection failed. Check the address, port, and browser local-network permissions.");
                    this._reportError(error);
                    if (!settled) {
                        settled = true;
                        clearTimeout(timeout);
                        reject(error);
                    }
                };

                this.socket.onclose = () => {
                    this.ready = false;
                    this.info = null;
                    this.connectPromise = null;
                    this._rejectPending(new Error("Streamer.bot connection closed."));
                    if (!this.manualClose) {
                        if (typeof this.options.onDisconnect === "function") this.options.onDisconnect();
                        if (this.options.autoReconnect) {
                            clearTimeout(this.reconnectTimer);
                            this.reconnectTimer = setTimeout(() => {
                                this.connect().catch((error) => this._reportError(error));
                            }, 1500);
                        }
                    }
                };

                this.socket.onopen = () => {
                    // Streamer.bot sends its Hello handshake immediately after opening.
                };

                this._resolveConnect = () => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timeout);
                    this.connectPromise = null;
                    resolve();
                };
            });

            return this.connectPromise;
        }

        async _handleMessage(raw) {
            if (typeof raw !== "string") return;
            let payload;
            try {
                payload = JSON.parse(raw);
            } catch (_) {
                return;
            }

            if (payload && payload.request === "Hello" && payload.info) {
                await this._handleHello(payload);
                return;
            }

            if (payload && payload.id && this.pending.has(payload.id)) {
                const pending = this.pending.get(payload.id);
                this.pending.delete(payload.id);
                clearTimeout(pending.timeout);
                if (payload.status === "error") {
                    pending.reject(new Error(payload.error || payload.message || "Streamer.bot request failed."));
                } else {
                    pending.resolve(payload);
                }
                return;
            }

            if (payload && payload.event && payload.event.source && payload.event.type) {
                const eventName = payload.event.source + "." + payload.event.type;
                this.listeners.forEach((listener) => {
                    if (listener.eventName === "*" || listener.eventName === eventName ||
                        (listener.eventName.endsWith(".*") &&
                            listener.eventName.slice(0, -2) === payload.event.source)) {
                        try {
                            listener.callback(payload);
                        } catch (error) {
                            this._reportError(error);
                        }
                    }
                });
            }
        }

        async _handleHello(hello) {
            this.info = hello.info || {};
            if (hello.authentication) {
                if (this.options.password) {
                    const salt = hello.authentication.salt;
                    const challenge = hello.authentication.challenge;
                    const secret = await this._sha256Base64(this.options.password + salt);
                    const authentication = await this._sha256Base64(secret + challenge);
                    const result = await this._request("Authenticate", { authentication });
                    if (result.status !== "ok") throw new Error("Streamer.bot authentication failed. Check the WebSocket password.");
                } else {
                    const result = await this._request("GetInfo");
                    if (result.status !== "ok") throw new Error("Streamer.bot requires a WebSocket password.");
                }
            }

            this.ready = true;
            await this._subscribe();
            if (typeof this.options.onConnect === "function") this.options.onConnect(this.info);
            if (typeof this._resolveConnect === "function") this._resolveConnect();
        }

        async _sha256Base64(value) {
            if (!global.crypto || !global.crypto.subtle) {
                throw new Error("Secure browser cryptography is unavailable for Streamer.bot authentication.");
            }
            const bytes = new TextEncoder().encode(value);
            const digest = await global.crypto.subtle.digest("SHA-256", bytes);
            const binary = Array.from(new Uint8Array(digest), (byte) => String.fromCharCode(byte)).join("");
            return global.btoa(binary);
        }

        async _subscribe() {
            if (!this.ready || !this.listeners.length) return;
            const events = {};
            this.listeners.forEach((listener) => {
                const parts = listener.eventName.split(".");
                if (parts.length !== 2 || parts[0] === "*") return;
                if (!events[parts[0]]) events[parts[0]] = [];
                if (!events[parts[0]].includes(parts[1])) events[parts[0]].push(parts[1]);
            });
            if (Object.keys(events).length) await this._request("Subscribe", { events });
        }

        _request(request, extra) {
            if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
                return Promise.reject(new Error("Streamer.bot WebSocket is not connected."));
            }
            const id = "catchgame-" + (++this.requestNumber);
            const payload = Object.assign({ request, id }, extra || {});
            return new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    this.pending.delete(id);
                    reject(new Error("Streamer.bot request timed out: " + request));
                }, 10000);
                this.pending.set(id, { resolve, reject, timeout });
                this.socket.send(JSON.stringify(payload));
            });
        }

        getActions() {
            return this._request("GetActions");
        }

        doAction(action) {
            const actionRef = typeof action === "string" ? { id: action } : action;
            return this._request("DoAction", { action: actionRef });
        }

        disconnect() {
            this.manualClose = true;
            this.ready = false;
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
            this._rejectPending(new Error("Disconnected by broadcaster."));
            this._closeSocket();
            this.connectPromise = null;
        }

        _closeSocket() {
            if (this.socket) {
                const socket = this.socket;
                this.socket = null;
                try {
                    socket.onopen = null;
                    socket.onmessage = null;
                    socket.onerror = null;
                    socket.onclose = null;
                    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) socket.close();
                } catch (_) { /* Ignore cleanup errors. */ }
            }
        }

        _rejectPending(error) {
            this.pending.forEach((pending) => {
                clearTimeout(pending.timeout);
                pending.reject(error);
            });
            this.pending.clear();
        }

        _reportError(error) {
            if (typeof this.options.onError === "function") this.options.onError(error instanceof Error ? error : new Error(String(error)));
        }
    }

    global.StreamerbotClient = StreamerbotClient;
})(window);
