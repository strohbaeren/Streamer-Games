"use strict";
(() => {
  const { CatchGameConfig: c, CatchGameEngine: e, CatchGameDifficulty: d,
    CatchGameProfiles: p, CatchGameTransactions: t } = window;
  const note = document.getElementById("command-note");
  const targetSelect = document.getElementById("catch-target");
  const catchButton = document.getElementById("catch-button");
  if (!c || !e || !d || !p || !t) {
    if (note) note.textContent = "Game engine failed to load. Check the browser console.";
    console.error("Catch Game engine modules are missing.");
    return;
  }
  const now = () => new Date().toISOString();
  const state = { users: new Map(), current: "1001", feed: [] };
  const seeds = [
    ["1001","playerone","PlayerOne",{isBroadcaster:true}],
    ["1002","stargazer","StarGazer",{watchtimeSeconds:900000,isFollowing:true,followStartedUtc:"2021-01-01T00:00:00Z",badges:["founder"]}],
    ["1003","moonlight","Moonlight",{watchtimeSeconds:180000,isFollowing:true,followStartedUtc:"2024-01-01T00:00:00Z",subscription:{currentTier:1,lifetimeSeconds:15552000,isSubscribed:true}}],
    ["1004","nightowl","NightOwl",{watchtimeSeconds:3600000,isFollowing:true,followStartedUtc:"2022-01-01T00:00:00Z",moderator:{isModerator:true,moderatorSeconds:31536000}}],
    ["1005","pixelfox","PixelFox",{watchtimeSeconds:36000,isFollowing:true,followStartedUtc:"2025-01-01T00:00:00Z"}],
    ["1006","crimson","Crimson",{watchtimeSeconds:720000,isFollowing:true,followStartedUtc:"2023-01-01T00:00:00Z",subscription:{currentTier:3,lifetimeSeconds:63072000,isSubscribed:true}}]
  ];
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const fmt = value => Math.round(Number(value) || 0).toLocaleString();
  const me = () => state.users.get(state.current);
  const luck = profile => {
    const level = p.getCatcherLevel(profile.successfulCatches);
    const rows = c.catcherProgression;
    const row = rows.find(item => item.level === level);
    return row ? row.mutationLuck : rows[rows.length - 1].mutationLuck + Math.max(0, level - 11) * .01;
  };
  function say(message, error = false) {
    if (!note) return;
    note.textContent = message;
    note.classList.toggle("error", error);
  }
  function updateTargetOptions() {
    if (!targetSelect) return;
    const previous = targetSelect.value;
    targetSelect.innerHTML = '<option value="">Choose a player…</option>' +
      [...state.users.values()].filter(user => user.twitchUserId !== state.current)
        .map(user => '<option value="' + esc(user.twitchUserId) + '">' + esc(user.displayName) + '</option>').join("");
    if ([...targetSelect.options].some(option => option.value === previous)) targetSelect.value = previous;
    if (catchButton) catchButton.disabled = !targetSelect.value;
  }
  function renderRates() {
    const traitRates = document.getElementById("trait-rates");
    if (traitRates) traitRates.innerHTML = c.traitRollTiers.map(row =>
      '<div class="rate-row"><span>' + esc(row.name) + '</span><strong>' + row.chance + '%</strong></div>').join("");
    const mutationRates = document.getElementById("mutation-rates");
    if (mutationRates) mutationRates.innerHTML = Object.entries(c.mutationBaseChancePercent).map(([name, chance]) =>
      '<div class="rate-row"><span>' + esc(name) + '</span><strong>' + chance + '%</strong></div>').join("");
  }
  function draw() {
    activities.length = 0;
    state.feed.slice(-100).forEach(item => activities.push(item));
    displayFeed();
    collectibles.length = 0;
    me().collection.forEach(item => collectibles.push({
      name: item.displayName, rarity: Math.round(item.combinedOddsDenominator),
      mutation: item.mutations.length ? item.mutations.join(" + ") : null,
      icon: "✦", style: item.mutations.includes("Golden") ? "golden" : ""
    }));
    displayCollection();
    const summary = document.querySelector("#collections .collection-summary");
    if (summary) {
      const list = me().collection;
      const rarest = list.reduce((best, item) => !best || item.combinedOddsDenominator > best.combinedOddsDenominator ? item : best, null);
      summary.innerHTML = '<div><span>COLLECTED</span><strong>' + list.length + '</strong></div><div><span>UNIQUE PLAYERS</span><strong>' +
        new Set(list.map(item => item.targetUserId)).size + '</strong></div><div><span>RAREST CATCH</span><strong>' +
        (rarest ? '1 / ' + fmt(rarest.combinedOddsDenominator) : '—') + '</strong></div>';
    }
    const leaders = e.getTopCatchers([...state.users.values()], 10);
    const leaderboard = document.querySelector("#leaderboard .leaderboard-list");
    if (leaderboard) leaderboard.innerHTML = '<div class="leaderboard-header"><span>PLAYER</span><span>COLLECTION POINTS</span><span>UNIQUE PEOPLE</span></div>' +
      (leaders.length ? leaders.map(item => '<div class="leader-row"><span class="leader-name"><b>' + String(item.rank).padStart(2,"0") +
        '</b> ' + esc(item.displayName) + '</span><strong class="leader-points">' + fmt(item.rarityPoints) +
        '</strong><span class="leader-unique">' + item.uniqueCollectibles + '</span></div>').join("") :
        '<div class="empty-state"><strong>No rankings yet</strong><small>Successful catches will earn collection points.</small></div>');
    const viewer = document.querySelector(".viewer");
    const viewerName = viewer?.querySelector("span:not(.online-dot)");
    if (viewerName) viewerName.textContent = me().displayName;
    const avatar = document.querySelector(".viewer-avatar");
    if (avatar) avatar.textContent = me().displayName.charAt(0).toUpperCase();
    const profile = me(), progress = p.getProgressToNextLevel(profile.successfulCatches);
    const profileStats = document.querySelector("#profiles .profile-stats");
    if (profileStats) profileStats.innerHTML =
      '<div class="stat"><span>CATCHER LEVEL</span><strong>' + progress.level + '</strong></div>' +
      '<div class="stat"><span>SUCCESSFUL CATCHES</span><strong>' + profile.successfulCatches + '</strong></div>' +
      '<div class="stat"><span>COLLECTED</span><strong>' + profile.collection.length + '</strong></div>' +
      '<div class="stat"><span>MUTATION LUCK</span><strong class="accent-text">' + luck(profile) + '%</strong></div>';
    const profileName = document.querySelector("#profiles .profile-identity h2");
    if (profileName) profileName.textContent = profile.displayName;
    const trait = profile.activeTrait || "None";
    const traitCard = document.querySelector("#traits .active-trait-card");
    if (traitCard) {
      traitCard.querySelector("h2").textContent = trait;
      traitCard.querySelector(".trait-description").textContent =
        trait === "Critical" ? "Your Just_ mutation chance is increased to 5%." : "Your active trait's configured effects are applied to your game.";
    }
    const traitSummary = document.querySelector("#profiles .trait-summary");
    if (traitSummary) traitSummary.querySelector("strong").textContent = trait;
    const rollMessage = document.getElementById("roll-message");
    if (rollMessage) rollMessage.textContent = profile.traitLastRolledUtc
      ? "Last rolled: " + new Date(profile.traitLastRolledUtc).toLocaleString()
      : "You have not rolled a trait today.";
    updateTargetOptions();
  }
  function catchSelectedPlayer() {
    const catcher = me(), target = state.users.get(targetSelect?.value);
    if (!target) return say("Choose a player first.", true);
    if (target.twitchUserId === catcher.twitchUserId) return say("You can't catch yourself.", true);
    const result = t.executeCatch({
      catcherProfile: catcher, targetProfile: target, progression: c,
      mutationLuckPercent: luck(catcher), now: now()
    });
    state.users.set(catcher.twitchUserId, result.catcherProfile);
    state.feed.push({ ...result.event, time: "Just now", rarity: result.event.rarity || 0 });
    say(result.success
      ? "You caught " + target.displayName + (result.collectible.mutations.length ? " with " + result.collectible.mutations.join(" + ") : "") +
        "! Rarity: 1 / " + fmt(result.collectible.combinedOddsDenominator) + "."
      : "You failed to catch " + target.displayName + ". Catch chance: " + result.targetOdds.catchChanceFraction + ".");
    draw();
  }
  seeds.forEach(([id, login, displayName, extra]) => {
    const profile = p.createPlayerProfile({ id, login, displayName }, now());
    Object.assign(profile, extra);
    state.users.set(id, profile);
  });
  const previewViewer = document.querySelector(".viewer");
  if (previewViewer) {
    const select = document.createElement("select");
    select.id = "preview-player-select";
    select.setAttribute("aria-label", "Switch local preview player");
    select.innerHTML = seeds.map(row => '<option value="' + row[0] + '">' + esc(row[2]) + '</option>').join("");
    select.addEventListener("change", () => {
      state.current = select.value;
      draw();
      say("Local preview: viewing as " + me().displayName + ". Twitch sign-in is not connected.");
    });
    previewViewer.append(select);
  }
  catchButton?.addEventListener("click", catchSelectedPlayer);
  targetSelect?.addEventListener("change", () => { if (catchButton) catchButton.disabled = !targetSelect.value; });
  document.getElementById("roll-trait")?.addEventListener("click", () => {
    const profile = me(), today = new Date().toISOString().slice(0,10);
    if (profile.traitLastRolledUtc && new Date(profile.traitLastRolledUtc).toISOString().slice(0,10) === today) {
      return say("You've already rolled a trait today.", true);
    }
    const result = e.rollTrait();
    state.users.set(profile.twitchUserId, { ...profile, activeTrait: result.trait, traitLastRolledUtc: now() });
    say("You rolled " + result.trait + " (" + result.tier + ")!");
    draw();
  });
  const profileSearch = document.getElementById("profile-search");
  profileSearch?.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    const query = profileSearch.value.trim().replace(/^@/,"").toLowerCase();
    const found = [...state.users.values()].find(user => user.username === query || user.displayName.toLowerCase() === query);
    if (!found) return say("No matching preview profile found.", true);
    state.current = found.twitchUserId;
    const selector = document.getElementById("preview-player-select");
    if (selector) selector.value = state.current;
    draw();
    say("Showing " + found.displayName + "'s local preview profile.");
  });
  renderRates();
  draw();
  say("Local game preview ready. Choose a player above, then select someone to catch. Progress is temporary in this preview.");
  console.info("Catch Game UI-first local runtime initialized.");
})();
