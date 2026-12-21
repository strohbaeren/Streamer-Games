"use strict";

// =========================================
// CATCH GAME - VISUAL PROTOTYPE
// =========================================

// SAMPLE ACTIVITY

const activities = [
    {
        catcher: "PlayerOne",
        target: "PlayerTwo",
        tier: "Absolute",
        rarity: 250,
        mutation: null,
        type: "catch",
        time: "Just now"
    },
    {
        catcher: "StarGazer",
        target: "Moonlight",
        tier: "Mythic",
        rarity: 10000,
        mutation: "Golden",
        type: "special",
        time: "1 min ago"
    },
    {
        catcher: "NightOwl",
        target: "PixelFox",
        tier: "Transcendent",
        rarity: 500,
        mutation: null,
        type: "catch",
        time: "2 min ago"
    },
    {
        catcher: "Crimson",
        target: "DarkMatter",
        tier: "Legendary",
        rarity: 25000,
        mutation: "Void",
        type: "special",
        time: "3 min ago"
    },
    {
        catcher: "Moonlight",
        target: "StarGazer",
        tier: "Mythic",
        rarity: 1000,
        mutation: null,
        type: "catch",
        time: "4 min ago"
    },
    {
        catcher: "PlayerOne",
        target: "NightOwl",
        tier: "Absolute",
        rarity: 100000,
        mutation: "Celestial",
        type: "special",
        time: "5 min ago"
    },
    {
        catcher: "Moonlight", target: "PlayerOne", rarity: 0,
        mutation: null, type: "failed", time: "6 min ago"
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
    { name: "StarDust", rarity: 1000, mutation: null, icon: "✦", style: "" },
    { name: "Ember", rarity: 50, mutation: null, icon: "🔥", style: "" },
    { name: "FrostByte", rarity: 2500, mutation: "Frozen", icon: "❄", style: "" },
    { name: "Echo", rarity: 750, mutation: null, icon: "◉", style: "" },
    { name: "SilverWing", rarity: 5000, mutation: "Golden", icon: "✦", style: "golden" },
    { name: "Nova", rarity: 125, mutation: null, icon: "✧", style: "" },
    { name: "Raven", rarity: 2000, mutation: "Void", icon: "◈", style: "void" },
    { name: "SolarFlare", rarity: 10000, mutation: "Rainbow", icon: "✺", style: "golden" }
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
const activityWindow = document.querySelector("#feed .activity-window");
const mutationFilter = document.getElementById("mutation-filter");
const rarityFilter = document.getElementById("rarity-filter");
const failedCatchFilter = document.getElementById("failed-catch-filter");

function getActivityMutations(activity) {
    // New activity records use an array so every mutation can be shown.
    // Older records with a single "mutation" field remain supported.
    if (Array.isArray(activity.mutations)) {
        return activity.mutations;
    }

    return activity.mutation ? [activity.mutation] : [];
}

function displayFeed() {
    const mutationsOnly = mutationFilter.checked;
    const hideFailedCatches = failedCatchFilter.checked;

    const minimumRarity = Math.max(
        1,
        Number(rarityFilter.value) || 1
    );

    const visibleActivities = activities.filter((activity) => {
        if (activity.type === "failed") return !hideFailedCatches;
        if (mutationsOnly && getActivityMutations(activity).length === 0) {
            return false;
        }

        if (activity.rarity < minimumRarity) {
            return false;
        }return true;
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

    [...visibleActivities].reverse().forEach((activity) => {
        const item = document.createElement("div");

        item.className = `activity-item${activity.type === "failed" ? " failed-activity" : ""}`;

        if (activity.type === "failed") {
            item.innerHTML = `<div class="activity-copy"><div class="activity-main"><strong>${activity.catcher}</strong><span> failed to catch </span><strong>${activity.target}</strong></div><p class="activity-meta"><span>FAILED CATCH</span></p></div><span class="activity-time">${activity.time}</span>`;
            activityList.appendChild(item);
            return;
        }
        const rarityText = `1 / ${activity.rarity.toLocaleString()}`;
        const mutations = getActivityMutations(activity);
        const mutationText = mutations.map((mutation) => {
            const mutationClass = `mutation-${mutation.toLowerCase().replace(/[^a-z0-9_-]/g, "")}`;
            return `<span class="mutation-label ${mutationClass}">${mutation}</span>`;
        }).join('<span class="activity-separator"> + </span>');
        const tierText = activity.tier
            ? `<span class="rarity-tier">${activity.tier}</span>`
            : "";

        item.innerHTML = `
            <div class="activity-copy">
                <div class="activity-main">
                    <strong>${activity.catcher}</strong>
                    <span>has caught</span>
                    ${mutations.length ? `${mutationText} ` : ""}
                    ${tierText ? `${tierText} ` : ""}
                    <strong>${activity.target}</strong>
                </div>
                <p class="activity-meta"><span>${rarityText}</span></p>
            </div>
            <span class="activity-time">${activity.time}</span>
        `;

        activityList.appendChild(item);
    });

    // Keep the newest chat messages in view, like Twitch chat.
    activityList.scrollTop = activityList.scrollHeight;
}

mutationFilter.addEventListener("change", displayFeed);
failedCatchFilter.addEventListener("change", displayFeed);
rarityFilter.addEventListener("input", displayFeed);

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
const collectionPagination = document.getElementById("collection-pagination");
const COLLECTIONS_PER_PAGE = 12;
let currentCollectionPage = 1;

function displayCollection() {
    const search = collectionSearch.value.toLowerCase().trim();

    let results = collectibles.filter((item) => {
        return (
            item.name.toLowerCase().includes(search) ||
            (item.mutation && item.mutation.toLowerCase().includes(search))
        );
    });

    if (collectionSort.value === "rarest") {
        results.sort((a, b) => b.rarity - a.rarity);
    } else if (collectionSort.value === "common") {
        results.sort((a, b) => a.rarity - b.rarity);
    } else if (collectionSort.value === "name") {
        results.sort((a, b) => a.name.localeCompare(b.name));
    }

    const totalPages = Math.max(1, Math.ceil(results.length / COLLECTIONS_PER_PAGE));
    currentCollectionPage = Math.min(currentCollectionPage, totalPages);
    const startIndex = (currentCollectionPage - 1) * COLLECTIONS_PER_PAGE;
    const pageResults = results.slice(startIndex, startIndex + COLLECTIONS_PER_PAGE);

    collectionGrid.innerHTML = "";
    collectionPagination.innerHTML = "";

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

    pageResults.forEach((item) => {
        const card = document.createElement("div");
        const mutationClass = item.mutation
            ? `mutation-${item.mutation.toLowerCase().replace(/[^a-z0-9_-]/g, "")}`
            : "";

        card.className = `collectible-card ${item.style || ""}`;
        card.innerHTML = `
            <div class="collectible-art ${mutationClass}" aria-label="${item.mutation ? item.mutation + " mutation" : "No mutation"} avatar preview">
                ${item.icon}
            </div>
            <div class="collectible-details">
                <strong>${item.name}</strong>
                <small>${item.mutation || "No mutation"}</small>
                <div class="rarity">1 / ${item.rarity.toLocaleString()}</div>
            </div>
        `;
        collectionGrid.appendChild(card);
    });

    if (totalPages > 1) {
        const previous = document.createElement("button");
        previous.className = "collection-page-button";
        previous.textContent = "‹";
        previous.setAttribute("aria-label", "Previous page");
        previous.disabled = currentCollectionPage === 1;
        previous.addEventListener("click", () => {
            currentCollectionPage--;
            displayCollection();
        });
        collectionPagination.appendChild(previous);

        for (let page = 1; page <= totalPages; page++) {
            const button = document.createElement("button");
            button.className = "collection-page-button";
            button.textContent = page;
            button.setAttribute("aria-label", `Page ${page}`);
            button.setAttribute("aria-current", page === currentCollectionPage ? "page" : "false");
            if (page === currentCollectionPage) button.classList.add("active");
            button.addEventListener("click", () => {
                currentCollectionPage = page;
                displayCollection();
            });
            collectionPagination.appendChild(button);
        }

        const next = document.createElement("button");
        next.className = "collection-page-button";
        next.textContent = "›";
        next.setAttribute("aria-label", "Next page");
        next.disabled = currentCollectionPage === totalPages;
        next.addEventListener("click", () => {
            currentCollectionPage++;
            displayCollection();
        });
        collectionPagination.appendChild(next);

        const status = document.createElement("span");
        status.className = "collection-page-status";
        status.textContent = `${currentCollectionPage} / ${totalPages}`;
        collectionPagination.appendChild(status);
    }
}

collectionSearch.addEventListener("input", () => {
    currentCollectionPage = 1;
    displayCollection();
});
collectionSort.addEventListener("change", () => {
    currentCollectionPage = 1;
    displayCollection();
});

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
// CONFIGURED TRAIT AND MUTATION RATES
// =========================================

const gameConfig = window.CatchGameConfig;
const traitRatesContainer = document.getElementById("trait-rates");

(gameConfig?.traitRollTiers || []).forEach((tier) => {
    const row = document.createElement("div");
    row.className = "rate-row";
    row.innerHTML = `
        <span class="tier-dot ${tier.name.toLowerCase()}"></span>
        <strong>${tier.name}</strong>
        <span>${tier.chance}%</span>
    `;
    traitRatesContainer?.appendChild(row);
});

const mutationRatesContainer = document.getElementById("mutation-rates");
Object.entries(gameConfig?.mutationBaseChancePercent || {}).forEach(([name, chance]) => {
    const row = document.createElement("div");
    row.className = "rate-row";
    row.innerHTML = `
        <span class="tier-dot mythic"></span>
        <strong>${name}</strong>
        <span>${chance}%</span>
    `;
    mutationRatesContainer?.appendChild(row);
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