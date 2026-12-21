"use strict";

// =========================================
// CATCH GAME - VISUAL PROTOTYPE
// =========================================

// SAMPLE ACTIVITY

const activities = [
    {
        catcher: "PlayerOne",
        target: "PlayerTwo",
        rarity: 250,
        mutation: null,
        type: "catch",
        time: "Just now"
    },
    {
        catcher: "StarGazer",
        target: "Moonlight",
        rarity: 10000,
        mutation: "Golden",
        type: "special",
        time: "1 min ago"
    },
    {
        catcher: "NightOwl",
        target: "PixelFox",
        rarity: 500,
        mutation: null,
        type: "catch",
        time: "2 min ago"
    },
    {
        catcher: "Crimson",
        target: "DarkMatter",
        rarity: 25000,
        mutation: "Void",
        type: "special",
        time: "3 min ago"
    },
    {
        catcher: "Moonlight",
        target: "StarGazer",
        rarity: 1000,
        mutation: null,
        type: "catch",
        time: "4 min ago"
    },
    {
        catcher: "PlayerOne",
        target: "NightOwl",
        rarity: 100000,
        mutation: "Celestial",
        type: "special",
        time: "5 min ago"
    }
];

// SAMPLE COLLECTION

const collectibles = [
    { name: "StarGazer", rarity: 10000, mutation: "Golden", icon: "✦", style: "golden" },
    { name: "Moonlight", rarity: 250, mutation: null, icon: "☾", style: "" },
    { name: "NightOwl", rarity: 5000, mutation: "Void", icon: "◈", style: "void" },
    { name: "PixelFox", rarity: 100, mutation: null, icon: "◆", style: "" },
    { name: "Crimson", rarity: 1000, mutation: "Frozen", icon: "❄", style: "" },
    { name: "DarkMatter", rarity: 25000, mutation: "Celestial", icon: "✧", style: "void" },
    { name: "PlayerTwo", rarity: 250, mutation: null, icon: "●", style: "" },
    { name: "MoonBeam", rarity: 10000, mutation: "Rainbow", icon: "✺", style: "golden" },
    { name: "StarDust", rarity: 1000, mutation: null, icon: "✦", style: "" }
];

// =========================================
// TAB NAVIGATION
// =========================================

const tabs = document.querySelectorAll(".tab");
const screens = document.querySelectorAll(".screen");

tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
        const selectedTab = tab.dataset.tab;

        tabs.forEach((item) => item.classList.remove("active"));
        screens.forEach((screen) => screen.classList.remove("active"));

        tab.classList.add("active");

        const selectedScreen = document.getElementById(selectedTab);

        if (selectedScreen) {
            selectedScreen.classList.add("active");
        }
    });
});

// =========================================
// FEED
// =========================================

const activityList = document.getElementById("activity-list");
const mutationFilter = document.getElementById("mutation-filter");
const rarityFilter = document.getElementById("rarity-filter");

let activityType = "all";

function displayFeed() {
    const mutationsOnly = mutationFilter.checked;

    const minimumRarity = Math.max(
        1,
        Number(rarityFilter.value) || 1
    );

    const visibleActivities = activities.filter((activity) => {
        if (mutationsOnly && !activity.mutation) {
            return false;
        }

        if (activity.rarity < minimumRarity) {
            return false;
        }

        if (activityType === "catches" && activity.type !== "catch") {
            return false;
        }

        if (activityType === "special" && activity.type !== "special") {
            return false;
        }

        return true;
    });

    activityList.innerHTML = "";

    document.getElementById("feed-count").textContent =
        `${visibleActivities.length} EVENTS`;

    if (visibleActivities.length === 0) {
        activityList.innerHTML = `
            <div class="empty-state">
                <span>⌕</span>
                <strong>No activity found</strong>
                <small>Try adjusting your feed filters.</small>
            </div>
        `;
        return;
    }

    visibleActivities.forEach((activity) => {
        const item = document.createElement("div");

        item.className = "activity-item";

        const icon = activity.mutation ? "✧" : "◎";
        const iconClass = activity.mutation ? "mutation" : "";

        const rarityText =
            `1 / ${activity.rarity.toLocaleString()}`;

        item.innerHTML = `
            <div class="activity-icon ${iconClass}">
                ${icon}
            </div>

            <div class="activity-copy">
                <strong>${activity.catcher}</strong>
                caught
                <strong>${activity.target}</strong>

                <p>
                    ${
                        activity.mutation
                            ? `<span class="mutation-label">${activity.mutation} Mutation</span> · `
                            : ""
                    }
                    ${rarityText}
                </p>
            </div>

            <span class="activity-time">${activity.time}</span>
        `;

        activityList.appendChild(item);
    });
}

mutationFilter.addEventListener("change", displayFeed);
rarityFilter.addEventListener("input", displayFeed);

document.querySelectorAll(".filter-button").forEach((button) => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".filter-button").forEach((item) => {
            item.classList.remove("active");
        });

        button.classList.add("active");
        activityType = button.dataset.filter;

        displayFeed();
    });
});

// =========================================
// COMMAND INPUT - VISUAL DEMO ONLY
// =========================================

const catchForm = document.getElementById("catch-form");
const catchInput = document.getElementById("catch-input");

catchForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const command = catchInput.value.trim();

    if (!command) {
        return;
    }

    if (!command.toLowerCase().startsWith("!catch ")) {
        catchInput.setCustomValidity("Enter a !catch command.");
        catchInput.reportValidity();
        catchInput.setCustomValidity("");
        return;
    }

    document.getElementById("command-note").textContent =
        "Preview only — real catching is not connected yet.";

    catchInput.value = "";
});

// =========================================
// COLLECTION
// =========================================

const collectionGrid = document.getElementById("collection-grid");
const collectionSearch = document.getElementById("collection-search");
const collectionSort = document.getElementById("collection-sort");

function displayCollection() {
    const search = collectionSearch.value.toLowerCase().trim();

    let results = collectibles.filter((item) => {
        return (
            item.name.toLowerCase().includes(search) ||
            (item.mutation &&
                item.mutation.toLowerCase().includes(search))
        );
    });

    if (collectionSort.value === "rarest") {
        results.sort((a, b) => b.rarity - a.rarity);
    }

    if (collectionSort.value === "common") {
        results.sort((a, b) => a.rarity - b.rarity);
    }

    if (collectionSort.value === "name") {
        results.sort((a, b) => a.name.localeCompare(b.name));
    }

    collectionGrid.innerHTML = "";

    if (results.length === 0) {
        collectionGrid.innerHTML = `
            <div class="empty-state">
                <span>⌕</span>
                <strong>No collectibles found</strong>
                <small>Try another search.</small>
            </div>
        `;
        return;
    }

    results.forEach((item) => {
        const card = document.createElement("div");

        card.className = `collectible-card ${item.style}`;

        card.innerHTML = `
            <div class="collectible-art">${item.icon}</div>
            <strong>${item.name}</strong>
            <small>${item.mutation || "No mutation"}</small>
            <div class="rarity">1 / ${item.rarity.toLocaleString()}</div>
        `;

        collectionGrid.appendChild(card);
    });
}

collectionSearch.addEventListener("input", displayCollection);
collectionSort.addEventListener("change", displayCollection);

// =========================================
// PROFILE SEARCH - VISUAL DEMO
// =========================================

document.getElementById("profile-search").addEventListener(
    "keydown",
    (event) => {
        if (event.key === "Enter" && event.target.value.trim()) {
            alert("Player profile browsing will be connected later.");
        }
    }
);

// =========================================
// TRAIT ROLL - VISUAL DEMO
// =========================================

document.getElementById("roll-trait").addEventListener("click", () => {
    document.getElementById("roll-message").textContent =
        "Trait rolling will be connected to your actual game system later.";
});

// =========================================
// MUTATION RATES - VISUAL REFERENCE
// =========================================

const mutationRates = [
    { name: "Golden", chance: "15%" },
    { name: "Frozen", chance: "8%" },
    { name: "Void", chance: "5%" },
    { name: "Rainbow", chance: "3%" },
    { name: "Celestial", chance: "1.5%" },
    { name: "Corrupted", chance: "1%" },
    { name: "Just_", chance: "0.05%" }
];

const mutationRatesContainer =
    document.getElementById("mutation-rates");

mutationRates.forEach((mutation) => {
    const row = document.createElement("div");

    row.className = "rate-row";

    row.innerHTML = `
        <span class="tier-dot mythic"></span>
        <strong>${mutation.name}</strong>
        <span>${mutation.chance}</span>
    `;

    mutationRatesContainer.appendChild(row);
});

// =========================================
// STARTUP
// =========================================

displayFeed();
displayCollection();

console.log("Catch Game visual prototype loaded!");

// =========================================
// EXIT TO GAME LIBRARY
// =========================================

document.getElementById("exit-game-button")?.addEventListener("click", () => {
    if (window.parent !== window) {
        window.parent.returnToLibrary();
    }
});