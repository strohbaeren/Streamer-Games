"use strict";

function openGame(gameId) {
    const game = games.find((item) => item.id === gameId);
    if (!game || game.disabled) {
        console.error("Game is unavailable:", gameId);
        return;
    }

    const library = document.getElementById("game-library");
    const gameView = document.getElementById("game-view");
    const gameFrame = document.getElementById("game-frame");
    if (!library || !gameView || !gameFrame) return;

    gameFrame.title = game.name;
    gameFrame.src = `games/${game.id}/index.html`;
    library.hidden = true;
    gameView.hidden = false;
}

function returnToLibrary() {
    const gameFrame = document.getElementById("game-frame");
    const gameView = document.getElementById("game-view");
    const library = document.getElementById("game-library");
    if (gameFrame) gameFrame.src = "about:blank";
    if (gameView) gameView.hidden = true;
    if (library) library.hidden = false;
}
