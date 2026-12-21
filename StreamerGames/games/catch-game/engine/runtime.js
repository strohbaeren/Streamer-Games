"use strict";
(() => {
  const { CatchGameConfig: config, CatchGameEngine: engine, CatchGameDifficulty: difficulty,
    CatchGameProfiles: profiles, CatchGameTwitchAuth: twitchAuth } = window;
  const note = document.getElementById("command-note");
  const apiBase = String(window.CATCH_GAME_API_URL || "").replace(/\/+$/, "");
  const state = { auth: null, viewer: null, profile: null, selectedProfile: null, players: [], events: [], leaderboard: [] };
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const showMessage = (message, error = false) => {
    if (!note) return;
    note.textContent = message;
    note.classList.toggle("error", error);
  };
  const formatOdds = value => Number.isFinite(Number(value)) ? Math.round(Number(value)).toLocaleString("en-CA") : "Impossible";
  const playerName = player => player?.displayName || player?.username || "Unknown player";
  const selected = () => state.selectedProfile || state.profile;

  function setEvents(events) {
    state.events = Array.isArray(events) ? events : [];
    activities.splice(0, activities.length, ...state.events.map(event => ({
      type: event.type, catcher: escapeHtml(event.catcher), target: escapeHtml(event.target),
      tier: event.tier, rarity: Number(event.rarity || 0),
      mutations: Array.isArray(event.mutations) ? event.mutations : [], time: event.time || "Recently"
    })));
  }

  function setCollection(profile) {
    const collection = Array.isArray(profile?.collection) ? profile.collection : [];
    collectibles.splice(0, collectibles.length, ...collection.map(item => ({
      name: escapeHtml(item.displayName || item.username || "Unknown"),
      rarity: Number(item.combinedOddsDenominator || item.baseOddsDenominator || 0),
      mutation: (item.mutations || []).join(" + ") || null,
      icon: "✦", style: (item.mutations || []).includes("Golden") ? "golden" : ""
    })));
  }

  function renderLeaderboard() {
    const leaders = state.leaderboard || [];
    const list = document.querySelector("#leaderboard .leaderboard-list");
    if (!list) return;
    list.innerHTML = '<div class="leaderboard-header"><span>PLAYER</span><span>COLLECTION POINTS</span><span>UNIQUE PEOPLE</span></div>' +
      leaders.map(player => '<div class="leader-row"><span class="leader-name"><b>' +
        String(player.rank).padStart(2, "0") + '</b> ' + escapeHtml(player.displayName) +
        '</span><strong class="leader-points">' + formatOdds(player.rarityPoints) +
        '</strong><span class="leader-unique">' + player.uniqueCollectibles + '</span></div>').join("");
  }

  function renderProfile() {
    const profile = selected();
    if (!profile) return;
    const identity = document.querySelector(".profile-identity h2");
    if (identity) identity.textContent = playerName(profile);
    const avatar = document.querySelector(".large-avatar");
    if (avatar) avatar.textContent = playerName(profile).slice(0, 1).toUpperCase();
    const viewerName = document.querySelector(".viewer span:not(.online-dot)");
    if (viewerName && state.viewer) viewerName.textContent = state.viewer.displayName;
    const viewerAvatar = document.querySelector(".viewer-avatar");
    if (viewerAvatar && state.viewer) viewerAvatar.textContent = state.viewer.displayName.slice(0, 1).toUpperCase();

    const stats = document.querySelector(".profile-stats");
    const progress = profiles.getProgressToNextLevel(profile.successfulCatches || 0);
    const progressionRow = config.catcherProgression.find(row => row.level === progress.level);
    const lastProgressionRow = config.catcherProgression[config.catcherProgression.length - 1];
    const mutationLuck = progressionRow ? progressionRow.mutationLuck : lastProgressionRow.mutationLuck + (progress.level - lastProgressionRow.level) * 0.01;
    const rarity = difficulty.calculateDifficulty(profile, config);
    const unique = engine.getBestUniqueCollectibles(profile.collection || []).length;
    if (stats) stats.innerHTML =
      '<div class="stat"><span>CATCHER LEVEL</span><strong>' + progress.level + '</strong></div>' +
      '<div class="stat"><span>SUCCESSFUL CATCHES</span><strong>' + (profile.successfulCatches || 0) + '</strong></div>' +
      '<div class="stat"><span>COLLECTED</span><strong>' + unique + '</strong></div>' +
      '<div class="stat"><span>MUTATION LUCK</span><strong>' + mutationLuck + '%</strong></div>';
    const rank = document.querySelector(".rank-label");
    if (rank) rank.textContent = rarity.rankName.toUpperCase();
    const progressHeading = document.querySelector("#profiles .content-heading span");
    if (progressHeading) progressHeading.textContent = "LEVEL " + progress.level;
    const progressInfo = document.querySelector(".progress-info");
    if (progressInfo) progressInfo.innerHTML = '<strong>Next level</strong><span>' +
      progress.catchesIntoLevel + ' / ' + progress.catchesForLevel + ' catches</span>';
    const progressFill = document.querySelector(".progress-fill");
    if (progressFill) progressFill.style.width = progress.progressPercent + "%";
    const progressText = document.querySelector(".progress-card small");
    if (progressText) progressText.textContent = progress.catchesUntilNextLevel +
      ' more successful catches to reach level ' + (progress.level + 1) + '.';
    const trait = profile.activeTrait || "None";
    const traitSummary = document.querySelector(".trait-summary");
    if (traitSummary) {
      const strong = traitSummary.querySelector("strong");
      if (strong) strong.textContent = trait;
      const span = traitSummary.querySelector("span:not(.tier-tag)");
      if (span) span.textContent = trait === "Critical" ? "Mythic trait · Just_ mutation bonus" : "Active trait";
    }
    const activeCard = document.querySelector(".active-trait-card");
    if (activeCard) {
      const heading = activeCard.querySelector("h2");
      if (heading) heading.textContent = trait;
      const description = activeCard.querySelector(".trait-description");
      if (description) description.textContent = trait === "Critical"
        ? "Your Just_ mutation chance is increased to 5%." : "Trait effects are applied by the game engine.";
    }
    const rollMessage = document.getElementById("roll-message");
    if (rollMessage) rollMessage.textContent = profile.traitLastRolledUtc
      ? "Last rolled: " + new Date(profile.traitLastRolledUtc).toLocaleString()
      : "You have not rolled a trait today.";
  }

  function render() {
    const profile = selected();
    if (!profile) return;
    setCollection(profile);
    displayFeed();
    displayCollection();
    renderProfile();
    renderLeaderboard();
    const summary = document.querySelector("#collections .collection-summary");
    if (summary) {
      const collection = profile.collection || [];
      const rarest = collection.reduce((best, item) =>
        !best || Number(item.combinedOddsDenominator) > Number(best.combinedOddsDenominator) ? item : best, null);
      summary.innerHTML = '<div><span>COLLECTED</span><strong>' + collection.length + '</strong></div>' +
        '<div><span>UNIQUE PLAYERS</span><strong>' + new Set(collection.map(item => item.targetUserId)).size + '</strong></div>' +
        '<div><span>RAREST CATCH</span><strong>' + (rarest ? "1 / " + formatOdds(rarest.combinedOddsDenominator) : "—") + '</strong></div>';
    }
  }

  function headers() {
    return { Authorization: "Bearer " + state.auth.token,
      "X-Twitch-Helix-Token": state.auth.helixToken, "Content-Type": "application/json" };
  }

  async function api(endpoint, options = {}) {
    if (!apiBase) throw new Error("The game service URL hasn't been configured yet.");
    if (!state.auth?.token || !state.auth?.helixToken) throw new Error("Waiting for Twitch authorization. Please try again.");
    const response = await fetch(apiBase + endpoint, {
      method: options.method || "GET", headers: headers(),
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    let payload = {};
    try { payload = await response.json(); } catch {}
    if (!response.ok) throw new Error(payload.error || "The game service couldn't complete that request.");
    return payload;
  }

  async function refresh() {
    const data = await api("/v1/state");
    state.viewer = data.viewer;
    state.profile = data.profile;
    state.selectedProfile = data.profile;
    state.players = data.players || [];
    state.leaderboard = data.leaderboard || [];
    setEvents(data.events);
    render();
    showMessage("Connected to Twitch. Your collection is saved to this channel.");
  }

  const auth = twitchAuth.createTwitchAuthBridge(window.Twitch);
  auth.subscribe(async snapshot => {
    state.auth = snapshot;
    if (!snapshot.authorized || !snapshot.helixToken) return;
    try { await refresh(); } catch (error) { showMessage(error.message, true); }
  });
  if (!auth.start()) showMessage("Open this game inside Twitch to authorize your account.", true);
  else if (!apiBase) showMessage("Twitch authorization is ready. The game backend URL still needs to be configured.", true);

  catchForm.addEventListener("submit", async event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const match = catchInput.value.trim().match(/^!catch\s+(.+)$/i);
    if (!match) { showMessage("Use !catch followed by a Twitch username.", true); return; }
    const targetLogin = match[1].trim().replace(/^@/, "");
    catchInput.value = "";
    showMessage("Trying to catch @" + targetLogin + "…");
    try {
      const result = await api("/v1/catch", { method: "POST", body: { targetLogin } });
      state.profile = result.profile;
      state.selectedProfile = result.profile;
      state.players = result.players || state.players;
      state.leaderboard = result.leaderboard || [];
      setEvents(result.events || state.events.concat(result.event));
      render();
      showMessage(result.message, !result.success);
    } catch (error) { showMessage(error.message, true); }
  }, true);

  document.getElementById("roll-trait")?.addEventListener("click", async event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    showMessage("Rolling your daily trait…");
    try {
      const result = await api("/v1/trait", { method: "POST", body: {} });
      state.profile = result.profile;
      state.selectedProfile = result.profile;
      const players = state.players.map(player =>
        player.twitchUserId === result.profile.twitchUserId ? result.profile : player);
      if (!players.some(player => player.twitchUserId === result.profile.twitchUserId)) players.push(result.profile);
      state.players = players;
      render();
      showMessage("You rolled " + result.roll.trait + " (" + result.roll.tier + ")!");
    } catch (error) { showMessage(error.message, true); }
  }, true);

  document.getElementById("profile-search")?.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const query = event.target.value.trim().replace(/^@/, "").toLowerCase();
    const player = state.players.find(item =>
      item.username.toLowerCase() === query || item.displayName.toLowerCase() === query);
    if (!player) { showMessage("That player hasn't opened the game or been caught in this channel yet.", true); return; }
    state.selectedProfile = player;
    render();
    showMessage("Showing " + playerName(player) + "'s profile.");
  }, true);

  activities.splice(0, activities.length);
  collectibles.splice(0, collectibles.length);
  displayFeed();
  displayCollection();
  showMessage(apiBase ? "Waiting for Twitch authorization…" : "Configure CATCH_GAME_API_URL to connect the game backend.", !apiBase);
  console.info("Catch Game standalone runtime loaded.");
})();
