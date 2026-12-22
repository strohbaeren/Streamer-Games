"use strict";

// Central catalogue for Streamer Hub. Add future games here.
const games = [
    {
        id: "catch-game",
        name: "Catch Game",
        description: "Catch viewers, discover rare mutations and build the ultimate collection.",
        icon: "🎯",
        status: "AVAILABLE",
        artClass: "catch-art",
        action: "Play game"
    },
    {
        id: "quest-game",
        name: "Quest Game",
        description: "A second adventure for your community. More details coming soon.",
        icon: "🗺️",
        status: "COMING SOON",
        artClass: "quest-art",
        action: "Coming soon",
        disabled: true
    }
];

function displayGames() {
    const gameGrid = document.getElementById("game-grid");
    const libraryCount = document.getElementById("library-count");
    if (!gameGrid) {
        console.error("Game grid could not be found.");
        return;
    }

    gameGrid.replaceChildren();
    if (libraryCount) {
        libraryCount.textContent = `${games.length} GAMES`;
    }

    games.forEach((game) => {
        const card = document.createElement("button");
        card.className = "game-card";
        card.type = "button";
        card.disabled = Boolean(game.disabled);
        card.setAttribute("aria-label", `${game.name}: ${game.status}`);

        const art = document.createElement("div");
        art.className = `game-art ${game.artClass || ""}`;
        art.setAttribute("aria-hidden", "true");
        const glow = document.createElement("span");
        glow.className = "game-art-glow";
        const symbol = document.createElement("span");
        symbol.className = "game-art-symbol";
        symbol.textContent = game.icon;
        art.append(glow, symbol);

        const information = document.createElement("div");
        information.className = "game-information";
        const topline = document.createElement("div");
        topline.className = "game-card-topline";
        const name = document.createElement("h3");
        name.textContent = game.name;
        const status = document.createElement("span");
        status.className = `game-status${game.disabled ? " coming-soon" : ""}`;
        status.textContent = game.status;
        topline.append(name, status);

        const description = document.createElement("p");
        description.textContent = game.description;
        const action = document.createElement("div");
        action.className = "game-card-action";
        const actionText = document.createElement("span");
        actionText.textContent = game.action || "Open game";
        const arrow = document.createElement("span");
        arrow.textContent = game.disabled ? "·" : "↗";
        action.append(actionText, arrow);
        information.append(topline, description, action);
        card.append(art, information);

        if (!game.disabled) {
            card.addEventListener("click", () => openGame(game.id));
        }
        gameGrid.appendChild(card);
    });
}
