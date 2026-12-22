"use strict";

document.addEventListener("DOMContentLoaded", () => {
    displayGames();

    const backButton = document.getElementById("back-button");
    if (backButton) backButton.addEventListener("click", returnToLibrary);

    const exploreLink = document.getElementById("explore-games");
    if (exploreLink) {
        exploreLink.addEventListener("click", (event) => {
            event.preventDefault();
            document.getElementById("games")?.scrollIntoView({ behavior: "smooth" });
        });
    }

    const settingsButton = document.getElementById("settings-button");
    if (settingsButton) {
        settingsButton.addEventListener("click", () => {
            console.info("Streamer Hub settings are not available yet.");
        });
    }

    console.log("Streamer Hub loaded successfully!");
});
