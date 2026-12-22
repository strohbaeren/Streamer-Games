"use strict";

// Twitch Extension pages must not be nested in another extension iframe.
// Navigate the existing extension viewer directly to the selected game page.
function openGame(gameId) {
    const game = games.find((item) => item.id === gameId);
    if (!game || game.disabled) {
        console.error("Game is unavailable:", gameId);
        return;
    }
    window.location.assign(`games/${game.id}/index.html`);
}

function returnToLibrary() {
    window.location.assign("../../index.html");
}
