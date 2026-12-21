"use strict";

// =========================================
// GAME LIBRARY
// Temporary game catalogue
// =========================================

const games = [
    {
        id: "catch-game",
        name: "Twitch Catch Game",
        description: "Catch viewers and build your collection.",
        icon: "🎯"
    },
    {
        id: "quest-game",
        name: "Quest Game",
        description: "Create your own adventure and progress through it.",
        icon: "🗺️"
    }
];

// =========================================
// DISPLAY GAME CARDS
// =========================================

function displayGames() {
    const gameGrid = document.getElementById("game-grid");

    if (!gameGrid) {
        console.error("Game grid could not be found.");
        return;
    }

    gameGrid.innerHTML = "";

    games.forEach((game) => {
        const card = document.createElement("button");

        card.className = "game-card";
        card.type = "button";

        card.innerHTML = `
            <div class="game-image">
                <span>${game.icon}</span>
            </div>

            <div class="game-information">
                <h2>${game.name}</h2>
                <p>${game.description}</p>
            </div>
        `;

        card.addEventListener("click", () => {
            openGame(game.id);
        });

        gameGrid.appendChild(card);
    });
}
