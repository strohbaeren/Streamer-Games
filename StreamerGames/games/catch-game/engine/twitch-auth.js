"use strict";

/*
 * Twitch Extension Helper adapter.
 * Keeps Twitch's short-lived authorization token in memory only. The EBS
 * must verify this token before trusting identity, role, or channel data.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CatchGameTwitchAuth = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function createTwitchAuthBridge(twitchApi) {
    let state = Object.freeze({
      available: Boolean(twitchApi?.ext),
      authorized: false,
      token: null,
      helixToken: null,
      opaqueUserId: null,
      role: null,
      channelId: null,
      clientId: null
    });
    const listeners = new Set();

    function publish() {
      const snapshot = Object.freeze({ ...state });
      listeners.forEach(listener => listener(snapshot));
    }

    function start() {
      const ext = twitchApi?.ext;
      if (!ext) return false;

      if (typeof ext.onAuthorized === "function") {
        ext.onAuthorized(auth => {
          state = Object.freeze({
            ...state,
            available: true,
            authorized: Boolean(auth?.token),
            token: typeof auth?.token === "string" ? auth.token : null,
            helixToken: typeof auth?.helixToken === "string" ? auth.helixToken : null,
            channelId: typeof auth?.channelId === "string" ? auth.channelId : state.channelId,
            clientId: typeof auth?.clientId === "string" ? auth.clientId : state.clientId,
            opaqueUserId: typeof auth?.userId === "string" ? auth.userId : null,
            role: typeof auth?.role === "string" ? auth.role : null
          });
          publish();
        });
      }

      if (typeof ext.onContext === "function") {
        ext.onContext(context => {
          state = Object.freeze({
            ...state,
            channelId: typeof context?.channelId === "string" ? context.channelId : null
          });
          publish();
        });
      }
      return true;
    }

    function subscribe(listener) {
      if (typeof listener !== "function") throw new TypeError("A listener function is required.");
      listeners.add(listener);
      listener(Object.freeze({ ...state }));
      return () => listeners.delete(listener);
    }

    function getState() {
      return Object.freeze({ ...state });
    }

    return Object.freeze({ start, subscribe, getState });
  }

  return Object.freeze({ createTwitchAuthBridge });
});
