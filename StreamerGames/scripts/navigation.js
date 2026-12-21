
"use strict";

// =========================================
// GAME NAVIGATION
// =========================================

// OPEN A GAME

function openGame(gameId) {
    const game = games.find((item) => item.id === gameId);

    if (!game) {
        console.error("Game could not be found:", gameId);
        return;
    }

    // Hide the library completely.
    document.getElementById("game-library").hidden = true;

    // Show the game view.
    document.getElementById("game-view").hidden = false;

    // Load the selected game.
    const gameFrame = document.getElementById("game-frame");
    gameFrame.src = `games/${game.id}/index.html`;
}

// RETURN TO GAME LIBRARY

function returnToLibrary() {
    // Unload the current game.
    document.getElementById("game-frame").src = "about:blank";

    // Return to the library.
    document.getElementById("game-view").hidden = true;
    document.getElementById("game-library").hidden = false;
}
