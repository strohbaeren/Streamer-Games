"use strict";

// =========================================
// CATCH GAME - VISUAL PROTOTYPE
// =========================================

// SAMPLE ACTIVITY

const activities = [];

// SAMPLE COLLECTION

const collectibles = [];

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
    const wasAtBottom = !activityWindow ||
        activityWindow.scrollHeight - activityWindow.scrollTop - activityWindow.clientHeight <= 48;
    const previousScrollTop = activityWindow ? activityWindow.scrollTop : 0;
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
        if (activityWindow) activityWindow.scrollTop = 0;
        return;
    }

    visibleActivities.forEach((activity) => {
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

    // Follow new messages only while the viewer is already at the bottom.
    // If they scroll upward to read history, preserve their position.
    if (activityWindow) {
        activityWindow.scrollTop = wasAtBottom
            ? activityWindow.scrollHeight
            : previousScrollTop;
    }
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
    if (!command) return;
    if (!command.toLowerCase().startsWith("!catch ")) {
        catchInput.setCustomValidity("Enter !catch followed by a Twitch username.");
        catchInput.reportValidity();
        catchInput.setCustomValidity("");
        return;
    }
    document.getElementById("command-note").textContent =
        "Now paste that command into Twitch chat. Streamer.bot processes the real catch.";
});

// =========================================
// COLLECTION
// =========================================

// Temporary visual-only collection samples. These never enter Streamer.bot data.
const TEMPORARY_PREVIEW_USERNAME = "ca11meoskar";
const TEMPORARY_MUTATION_PREVIEWS = [
    { displayName: "Golden Preview", mutations: ["Golden"], odds: 667 },
    { displayName: "Frozen Preview", mutations: ["Frozen"], odds: 1250 },
    { displayName: "Void Preview", mutations: ["Void"], odds: 2000 },
    { displayName: "Rainbow Preview", mutations: ["Rainbow"], odds: 3333 },
    { displayName: "Celestial Preview", mutations: ["Celestial"], odds: 6667 },
    { displayName: "Corrupted Preview", mutations: ["Corrupted"], odds: 10000 },
    { displayName: "Just_ Preview", mutations: ["Just_"], odds: 200000 },
    { displayName: "Golden + Frozen", mutations: ["Golden", "Frozen"], odds: 8333 },
    { displayName: "Void + Rainbow", mutations: ["Void", "Rainbow"], odds: 66667 },
    { displayName: "Celestial + Corrupted", mutations: ["Celestial", "Corrupted"], odds: 666667 },
    { displayName: "Corrupted + Just_", mutations: ["Corrupted", "Just_"], odds: 20000000 },
    { displayName: "All Mutations Preview", mutations: ["Golden", "Frozen", "Void", "Rainbow", "Celestial", "Corrupted", "Just_"], odds: 1000000000 }
];

function getTemporaryMutationPreviews(profile) {
    const username = String(profile?.username || "").replace(/^@/, "").toLowerCase();
    if (username !== TEMPORARY_PREVIEW_USERNAME) return [];
    return TEMPORARY_MUTATION_PREVIEWS.map((item) => ({
        displayName: item.displayName,
        username: TEMPORARY_PREVIEW_USERNAME,
        profileImageUrl: profile?.profileImageUrl || "",
        baseOddsDenominator: 100,
        combinedOddsDenominator: item.odds,
        baseRarityTier: "Preview",
        mutations: item.mutations
    }));
}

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
        const mutations = Array.isArray(item.mutations)
            ? item.mutations
            : (item.mutation ? String(item.mutation).split(/\s+\+\s+/) : []);
        const mutationKeys = mutations.map((name) =>
            String(name).toLowerCase().replace(/[^a-z0-9_-]/g, "")
        );
        const mutationPriority = {
            just_: 7,
            corrupted: 6,
            celestial: 5,
            rainbow: 4,
            void: 3,
            frozen: 2,
            golden: 1
        };
        const highestMutation = mutationKeys
            .filter((key) => Object.prototype.hasOwnProperty.call(mutationPriority, key))
            .sort((a, b) => mutationPriority[b] - mutationPriority[a])[0] || "";

        card.className = "collectible-card";
        if (highestMutation) card.classList.add("theme-" + highestMutation);
        card.innerHTML = `
            <div class="collectible-avatar-wrap">
                <div class="collectible-art" aria-label="${mutations.length ? mutations.join(", ") + " mutations" : "No mutation"} avatar preview">${item.icon || "✦"}</div>
                <div class="mutation-effects" aria-hidden="true"></div>
            </div>
            <div class="collectible-details">
                <strong>${item.name}</strong>
                <small>${item.username ? "@" + item.username + " · " : ""}${mutations.join(" + ") || "No mutation"} · ${item.baseRarityTier || "Unclassified"}</small>
                <div class="rarity">1 / ${item.rarity.toLocaleString()}</div>
            </div>
        `;
        const art = card.querySelector(".collectible-art");
        if (item.profileImageUrl) setAvatarImage(art, item.profileImageUrl, item.icon || "✦", "collection-user-avatar");

        const effects = card.querySelector(".mutation-effects");
        mutations.forEach((name) => {
            const key = String(name).toLowerCase().replace(/[^a-z0-9_-]/g, "");
            if (!Object.prototype.hasOwnProperty.call(mutationPriority, key)) return;
            const effect = document.createElement("span");
            effect.className = "mutation-effect mutation-" + key;
            effect.setAttribute("aria-label", key + " mutation decoration");
            effects.appendChild(effect);
        });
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

const collectionPlayerSearch = document.getElementById("collection-player-search");
if (collectionPlayerSearch) {
    collectionPlayerSearch.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && event.target.value.trim()) {
            window.dispatchEvent(new CustomEvent("catchgame:collection-search", {
                detail: event.target.value.trim()
            }));
        }
    });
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
            window.dispatchEvent(new CustomEvent("catchgame:profile-search", {
                detail: event.target.value.trim()
            }));
        }
    }
);

// =========================================
// TRAIT ROLL - VISUAL DEMO
// =========================================

document.getElementById("roll-trait").addEventListener("click", () => {
    document.getElementById("roll-message").textContent =
        "Type !trait in Twitch chat. Streamer.bot handles your daily trait roll.";
});

// =========================================
// PUBLIC CONFIG DISPLAY (VALUES COME FROM STREAMER.BOT)
// =========================================

function renderPublicConfig(config) {
    const traitRatesContainer = document.getElementById("trait-rates");
    const mutationRatesContainer = document.getElementById("mutation-rates");
    if (!traitRatesContainer || !mutationRatesContainer) return;

    traitRatesContainer.innerHTML = "";
    mutationRatesContainer.innerHTML = "";

    (config?.traitRollTiers || []).forEach((tier) => {
        const row = document.createElement("div");
        row.className = "rate-row";
        row.innerHTML = `
            <span class="tier-dot ${String(tier.name || "").toLowerCase()}"></span>
            <strong>${tier.name || "Unknown"}</strong>
            <span>${Number(tier.chance || 0)}%</span>
        `;
        traitRatesContainer.appendChild(row);
    });

    Object.entries(config?.mutationBaseChancePercent || {}).forEach(([name, chance]) => {
        const row = document.createElement("div");
        row.className = "rate-row";
        const mutationClass = "mutation-" + String(name).toLowerCase().replace(/[^a-z0-9_-]/g, "");
        row.innerHTML = `
            <span class="tier-dot ${mutationClass}"></span>
            <strong>${name}</strong>
            <span>${Number(chance || 0)}%</span>
        `;
        mutationRatesContainer.appendChild(row);
    });
}

// =========================================
// STARTUP
// =========================================

displayFeed();
displayCollection();

function setAvatarImage(container, imageUrl, fallbackText, className = 'twitch-avatar-image') {
    if (!container) return;
    container.textContent = '';
    if (imageUrl && /^https:\/\//i.test(String(imageUrl))) {
        const image = document.createElement('img');
        image.className = className;
        image.src = imageUrl;
        image.alt = '';
        image.loading = 'lazy';
        image.referrerPolicy = 'no-referrer';
        image.addEventListener('error', () => { image.remove(); container.textContent = fallbackText || '?'; }, { once: true });
        container.appendChild(image);
    } else {
        container.textContent = fallbackText || '?';
    }
}
/* Read-only display API used by the Twitch PubSub client. */
window.CatchGameUI = {
    applyBranding(config) {
        const isHttpsUrl = (value) => {
            try { return new URL(String(value || "")).protocol === "https:"; }
            catch (_) { return false; }
        };
        const iconUrl = isHttpsUrl(config?.iconUrl) ? String(config.iconUrl) : "";
        document.querySelectorAll(".brand-icon").forEach((container) => {
            container.replaceChildren();
            if (!iconUrl) { container.textContent = "C"; return; }
            const image = document.createElement("img");
            image.className = "brand-icon-image";
            image.src = iconUrl;
            image.alt = "Catch Game";
            image.referrerPolicy = "no-referrer";
            image.addEventListener("error", () => { container.textContent = "C"; }, { once: true });
            container.appendChild(image);
        });

        const bannerUrl = isHttpsUrl(config?.bannerUrl) ? String(config.bannerUrl) : "";
        document.querySelectorAll(".topbar").forEach((topbar) => {
            let image = topbar.querySelector(".topbar-banner");
            if (!image && bannerUrl) {
                image = document.createElement("img");
                image.className = "topbar-banner";
                image.alt = "";
                image.setAttribute("aria-hidden", "true");
                topbar.prepend(image);
            }
            if (!image) return;
            if (!bannerUrl) {
                image.remove();
                topbar.classList.remove("has-banner");
                return;
            }
            image.onload = () => topbar.classList.add("has-banner");
            image.onerror = () => topbar.classList.remove("has-banner");
            image.src = bannerUrl;
        });
    },
    setActivities(items) {
        activities.splice(0, activities.length, ...(Array.isArray(items) ? items : []));
        displayFeed();
    },
    addActivity(item) {
        if (!item) return;
        activities.push(item);
        while (activities.length > 50) activities.shift();
        displayFeed();
    },
    setCollection(profile) {
        const realCollection = Array.isArray(profile?.collection) ? profile.collection : [];
        const previewCollection = getTemporaryMutationPreviews(profile);
        const collection = [...realCollection, ...previewCollection];
        collectibles.splice(0, collectibles.length, ...collection.map((item) => {
            const mutations = Array.isArray(item.mutations) ? item.mutations : [];
            return {
                name: item.displayName || item.username || "Unknown",
                username: item.username || "",
                profileImageUrl: item.profileImageUrl || "",
                rarity: Number(item.combinedOddsDenominator || item.baseOddsDenominator || 0),
                baseRarityTier: item.baseRarityTier || "Unclassified",
                mutations,
                mutation: mutations.join(" + ") || null,
                icon: "✦",
                style: mutations.includes("Golden") ? "golden" : ""
            };
        }));
        displayCollection();
        const playerStatus = document.getElementById("collection-player-status");
        if (playerStatus) {
            const playerName = profile?.displayName || profile?.username || "";
            playerStatus.textContent = !profile
                ? "Search for a player to view their collection."
                : (collection.length
                    ? "Showing " + playerName + "'s collection (" + collection.length + " catches)."
                    : playerName + " has no catches in their collection yet.");
            playerStatus.classList.remove("error");
        }
        const playerHeading = document.getElementById("collection-player-search");
        if (playerHeading && profile) playerHeading.value = profile.username || profile.displayName || "";
        const summary = document.querySelector("#collections .collection-summary");
        if (summary) {
            summary.innerHTML = `
                <div><span>COLLECTED</span><strong>${Number(profile?.collectionCount || realCollection.length) + previewCollection.length}</strong></div>
                <div><span>UNIQUE PLAYERS</span><strong>${Number(profile?.uniquePlayersCount || 0)}</strong></div>
                <div><span>RAREST CATCH</span><strong>${Number(profile?.rarestCatchDenominator || 0) > 0 ? "1 / " + Number(profile.rarestCatchDenominator).toLocaleString() : "—"}</strong></div>
            `;
        }
    },
    setViewer(user) {
        const username = document.getElementById("viewer-username");
        const avatar = document.querySelector(".viewer-avatar");
        const login = user?.login || user?.username || "";
        if (username) username.textContent = login ? "@" + login : "Twitch Viewer";
        setAvatarImage(avatar, user?.profile_image_url || user?.profileImageUrl || "", login ? login.slice(0, 1).toUpperCase() : "?");
    },
    renderProfile(profile) {
        if (!profile) return;
        const name = profile.displayName || profile.username || "Unknown player";
        const identity = document.querySelector(".profile-identity h2");
        if (identity) identity.textContent = name;
        const avatar = document.querySelector(".large-avatar");
        setAvatarImage(avatar, profile.profileImageUrl || "", name.slice(0, 1).toUpperCase());

        const stats = document.querySelector(".profile-stats");
        if (stats) {
            const rank = Number(profile.leaderboardRank || 0);
            stats.innerHTML = `
                <div class="stat"><span>CATCHER LEVEL</span><strong>${Number(profile.catcherLevel || 1)}</strong></div>
                <div class="stat"><span>SUCCESSFUL CATCHES</span><strong>${Number(profile.successfulCatches || 0).toLocaleString()}</strong></div>
                <div class="stat"><span>COLLECTED</span><strong>${Number(profile.collectionCount || 0).toLocaleString()}</strong></div>
                <div class="stat"><span>MUTATION LUCK</span><strong>${Number(profile.mutationLuckMultiplier || 1).toFixed(2)}×</strong></div>
                <div class="stat"><span>CATCH DIFFICULTY</span><strong>${profile.catchDifficultyMultiplier == null ? "—" : Number(profile.catchDifficultyMultiplier).toFixed(2) + "×"}</strong></div>
                <div class="stat"><span>CATCH CHANCE</span><strong>${profile.catchChancePercent == null || Number(profile.catchChancePercent) < 0 ? "—" : Number(profile.catchChancePercent).toFixed(2) + "%"}</strong></div>
                <div class="stat leaderboard-rank-stat"><span>LEADERBOARD RANK</span><strong>${rank > 0 ? "#" + rank : "—"}</strong></div>
            `;
        }
        const rankLabel = document.querySelector(".rank-label");
        if (rankLabel) rankLabel.textContent = String(profile.rankName || "Follower").toUpperCase();

        const level = Number(profile.catcherLevel || 1);
        const progressHeading = document.querySelector("#profiles .content-heading span");
        if (progressHeading) progressHeading.textContent = "LEVEL " + level;
        const progressInfo = document.querySelector(".progress-info");
        if (progressInfo) progressInfo.innerHTML = `<strong>Next level</strong><span>${Number(profile.catchesIntoLevel || 0)} / ${Number(profile.catchesForLevel || 5)} catches</span>`;
        const progressFill = document.querySelector(".progress-fill");
        if (progressFill) progressFill.style.width = Number(profile.progressPercent || 0) + "%";
        const progressText = document.querySelector(".progress-card small");
        if (progressText) progressText.textContent = Number(profile.catchesUntilNextLevel || 0) +
            " more successful catches to reach level " + Number(profile.nextLevel || level + 1) + ".";

        const trait = profile.activeTrait || "None";
        const traitSummary = document.querySelector(".trait-summary");
        if (traitSummary) {
            const strong = traitSummary.querySelector("strong");
            if (strong) strong.textContent = trait;
            const span = traitSummary.querySelector("span:not(.tier-tag)");
            if (span) span.textContent = trait === "Critical" ? "Mythic trait · Just_ mutation bonus" : (trait === "None" ? "No active trait" : "Active trait");
            const tag = traitSummary.querySelector(".tier-tag");
            if (tag) {
                const tier = String(profile.traitTier || "None").toLowerCase();
                tag.textContent = String(profile.traitTier || "NONE").toUpperCase();
                tag.className = "tier-tag " + tier;
            }
        }
        const activeCard = document.querySelector(".active-trait-card");
        if (activeCard) {
            const heading = activeCard.querySelector("h2");
            if (heading) heading.textContent = trait;
            const description = activeCard.querySelector(".trait-description");
            if (description) description.textContent = trait === "Critical"
                ? "Your Just_ mutation chance is increased to 5%."
                : (trait === "None" ? "This player does not currently have an active trait." : "Trait effects are applied by Streamer.bot.");
            const detail = activeCard.querySelector(".active-trait-content p");
            if (detail) detail.textContent = trait === "Critical"
                ? "A Mythic trait with a special Just_ mutation bonus."
                : (trait === "None" ? "No active trait." : "This player's active trait.");
            const tag = activeCard.querySelector(".tier-tag");
            if (tag) {
                const tier = String(profile.traitTier || "None").toLowerCase();
                tag.textContent = String(profile.traitTier || "NONE").toUpperCase();
                tag.className = "tier-tag " + tier;
            }
        }
        const rollMessage = document.getElementById("roll-message");
        if (rollMessage) rollMessage.textContent = profile.traitLastRolledUtc
            ? "Last rolled: " + new Date(profile.traitLastRolledUtc).toLocaleString()
            : "Type !trait in Twitch chat to roll your daily trait.";
    },
    renderLeaderboard(leaders) {
        const rows = Array.isArray(leaders) ? leaders : [];
        const podium = document.querySelector(".podium");
        const podiumRows = [
            { selector: ".podium-player.second", player: rows[1], rank: "2ND" },
            { selector: ".podium-player.first", player: rows[0], rank: "1ST" },
            { selector: ".podium-player.third", player: rows[2], rank: "3RD" }
        ];
        podiumRows.forEach(({ selector, player, rank }) => {
            const card = podium?.querySelector(selector);
            if (!card) return;
            const avatar = card.querySelector(".podium-avatar");
            const place = card.querySelector(".podium-place");
            const name = card.querySelector("strong");
            const points = card.querySelector(".podium-points");
            const unique = card.querySelector("small");
            if (avatar) setAvatarImage(avatar, player?.profileImageUrl || "", player ? String(player.displayName || "?").slice(0, 1).toUpperCase() : "—");
            if (place) place.textContent = player ? rank : "—";
            if (name) name.textContent = player ? (player.displayName || "Unknown") : "Waiting";
            if (points) points.textContent = player ? Math.round(Number(player.rarityPoints || 0)).toLocaleString() + " pts" : "—";
            if (unique) unique.textContent = player ? Number(player.uniquePeople || 0) + " unique people" : "No data yet";
        });

        const list = document.querySelector("#leaderboard .leaderboard-list");
        if (!list) return;
        list.innerHTML = '<div class="leaderboard-header"><span>PLAYER</span><span>COLLECTION POINTS</span><span>UNIQUE PEOPLE</span></div>' +
            rows.slice(3).map((player) => '<div class="leader-row"><span class="leader-name"><b>' +
                String(player.rank).padStart(2, "0") + '</b> ' + String(player.displayName || "Unknown") +
                '</span><strong class="leader-points">' + Math.round(Number(player.rarityPoints || 0)).toLocaleString() +
                '</strong><span class="leader-unique">' + Number(player.uniquePeople || 0) + '</span></div>').join("");
        if (rows.length <= 3) list.innerHTML += '<p class="empty-state">No additional players yet.</p>';
    },
    clearProfile() {
        const identity = document.querySelector(".profile-identity h2");
        if (identity) identity.textContent = "No profile selected";
        const avatar = document.querySelector(".large-avatar");
        if (avatar) setAvatarImage(avatar, "", "?");
        const rankLabel = document.querySelector(".rank-label");
        if (rankLabel) rankLabel.textContent = "NO PROFILE";
        const stats = document.querySelector(".profile-stats");
        if (stats) stats.innerHTML = '<div class="stat"><span>CATCHER LEVEL</span><strong>—</strong></div><div class="stat"><span>SUCCESSFUL CATCHES</span><strong>—</strong></div><div class="stat"><span>COLLECTED</span><strong>—</strong></div><div class="stat"><span>MUTATION LUCK</span><strong>—</strong></div><div class="stat leaderboard-rank-stat"><span>LEADERBOARD RANK</span><strong>—</strong></div>';
        const progressInfo = document.querySelector(".progress-info");
        if (progressInfo) progressInfo.innerHTML = "<strong>Progression</strong><span>Waiting for profile data</span>";
        const progressFill = document.querySelector(".progress-fill");
        if (progressFill) progressFill.style.width = "0%";
        const progressText = document.querySelector(".progress-card small");
        if (progressText) progressText.textContent = "Search for a player or connect your Twitch account.";
        const trait = document.querySelector(".trait-summary strong");
        if (trait) trait.textContent = "No active trait";
        const tier = document.querySelector(".trait-summary .tier-tag");
        if (tier) { tier.textContent = "NONE"; tier.className = "tier-tag"; }
        const activeCard = document.querySelector(".active-trait-card");
        if (activeCard) {
            const heading = activeCard.querySelector("h2");
            if (heading) heading.textContent = "No active trait";
            const description = activeCard.querySelector(".trait-description");
            if (description) description.textContent = "Select a player to view their active trait.";
            const detail = activeCard.querySelector(".active-trait-content p");
            if (detail) detail.textContent = "No active trait selected.";
            const tag = activeCard.querySelector(".tier-tag");
            if (tag) { tag.textContent = "NONE"; tag.className = "tier-tag"; }
        }
    },
    showCollectionSearchMessage(message, error = false) {
        const status = document.getElementById("collection-player-status");
        if (!status) return;
        status.textContent = message;
        status.classList.toggle("error", !!error);
    },
    renderPublicConfig,
    showMessage(message, error = false) {
        const note = document.getElementById("command-note");
        if (!note) return;
        note.textContent = message;
        note.classList.toggle("error", !!error);
    }
};



console.log("Catch Game visual prototype loaded!");

