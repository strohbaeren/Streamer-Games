"use strict";

// =========================================
// STREAMER GAMES
// APPLICATION STARTUP
// =========================================

document.addEventListener("DOMContentLoaded", () => {
    console.log("Streamer Games loaded successfully!");

    // Display the available games.
    displayGames();

    // Connect the back button.
    document.getElementById("back-button").addEventListener(
        "click",
        returnToLibrary
    );
});
