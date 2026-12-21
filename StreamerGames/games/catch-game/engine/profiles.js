/* Player profile normalization and catcher progression.
 * This module is deliberately storage-agnostic: callers provide a profile
 * object and persist the returned copy through whichever backend is selected.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatchGameProfiles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_REQUIREMENTS = Object.freeze([0, 5, 10, 15, 20, 30, 40, 50, 60, 75]);
  const CATCHES_PER_LEVEL_AFTER_TEN = 5;

  function clone(value) {
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function createPlayerProfile(identity, now = new Date().toISOString()) {
    if (!identity || typeof identity !== 'object') throw new Error('A Twitch identity is required.');
    const id = String(identity.id || identity.twitchUserId || '').trim();
    const username = String(identity.login || identity.username || '').trim().toLowerCase();
    if (!id || !username) throw new Error('Twitch identity must include both user id and login.');
    return {
      twitchUserId: id,
      username,
      displayName: String(identity.displayName || identity.display_name || username),
      firstSeenUtc: now,
      watchtimeSeconds: 0,
      followSeconds: 0,
      isFollowing: false,
      followStartedUtc: null,
      followHistoryInitialized: false,
      isVip: false,
      isBroadcaster: false,
      activeTrait: null,
      traitLastRolledUtc: null,
      successfulCatches: 0,
      collection: [],
      badges: [],
      leaderboardBadges: {},
      subscription: {
        currentTier: 0,
        lifetimeSeconds: 0,
        isSubscribed: false,
        paidThroughUtc: null,
        lastUpdatedUtc: null
      },
      moderator: {
        isModerator: false,
        moderatorSeconds: 0,
        moderatorStartedUtc: null,
        moderatorLastUpdatedUtc: null,
        isHeadModerator: false,
        headModeratorSeconds: 0,
        headModeratorStartedUtc: null,
        headModeratorLastUpdatedUtc: null
      }
    };
  }

  function normalizePlayerProfile(input, identity = {}, now = new Date().toISOString()) {
    const source = input && typeof input === 'object' ? clone(input) : {};
    const seed = createPlayerProfile({
      id: identity.id || identity.twitchUserId || source.twitchUserId,
      login: identity.login || identity.username || source.username,
      displayName: identity.displayName || identity.display_name || source.displayName
    }, source.firstSeenUtc || now);
    const result = { ...seed, ...source };
    result.twitchUserId = String(identity.id || identity.twitchUserId || source.twitchUserId || seed.twitchUserId);
    result.username = String(identity.login || identity.username || source.username || seed.username).toLowerCase();
    result.displayName = String(identity.displayName || identity.display_name || source.displayName || result.username);
    result.watchtimeSeconds = nonNegativeInteger(result.watchtimeSeconds);
    result.followSeconds = nonNegativeInteger(result.followSeconds);
    result.successfulCatches = nonNegativeInteger(result.successfulCatches);
    result.isFollowing = result.isFollowing === true;
    result.isVip = result.isVip === true;
    result.isBroadcaster = result.isBroadcaster === true;
    result.followHistoryInitialized = result.followHistoryInitialized === true;
    result.collection = Array.isArray(result.collection) ? result.collection : [];
    result.badges = Array.isArray(result.badges) ? result.badges : [];
    result.leaderboardBadges = objectOrEmpty(result.leaderboardBadges);
    result.subscription = normalizeSubscription(result.subscription);
    result.moderator = normalizeModerator(result.moderator);
    return result;
  }

  function normalizeSubscription(value) {
    const source = objectOrEmpty(value);
    return {
      currentTier: [1, 2, 3].includes(Number(source.currentTier)) ? Number(source.currentTier) : 0,
      lifetimeSeconds: nonNegativeInteger(source.lifetimeSeconds),
      isSubscribed: source.isSubscribed === true,
      paidThroughUtc: validDateOrNull(source.paidThroughUtc),
      lastUpdatedUtc: validDateOrNull(source.lastUpdatedUtc)
    };
  }

  function normalizeModerator(value) {
    const source = objectOrEmpty(value);
    const isModerator = source.isModerator === true || source.isHeadModerator === true;
    return {
      isModerator,
      moderatorSeconds: nonNegativeInteger(source.moderatorSeconds),
      moderatorStartedUtc: validDateOrNull(source.moderatorStartedUtc),
      moderatorLastUpdatedUtc: validDateOrNull(source.moderatorLastUpdatedUtc),
      isHeadModerator: source.isHeadModerator === true,
      headModeratorSeconds: nonNegativeInteger(source.headModeratorSeconds),
      headModeratorStartedUtc: validDateOrNull(source.headModeratorStartedUtc),
      headModeratorLastUpdatedUtc: validDateOrNull(source.headModeratorLastUpdatedUtc)
    };
  }

  function getCatcherLevel(successfulCatches) {
    const catches = nonNegativeInteger(successfulCatches);
    if (catches < DEFAULT_REQUIREMENTS[9]) {
      let level = 1;
      for (let i = 1; i < DEFAULT_REQUIREMENTS.length; i++) {
        if (catches >= DEFAULT_REQUIREMENTS[i]) level = i + 1;
        else break;
      }
      return level;
    }
    const level = 10 + Math.floor((catches - DEFAULT_REQUIREMENTS[9]) / CATCHES_PER_LEVEL_AFTER_TEN);
    return Math.min(level, Number.MAX_SAFE_INTEGER);
  }

  function getConfiguredMutationLuck(level, progressionRows) {
    const targetLevel = Math.max(1, Math.floor(Number(level) || 1));
    if (!Array.isArray(progressionRows) || progressionRows.length < 10) {
      throw new Error('A complete catcherProgression table is required.');
    }
    const row = progressionRows.find(entry => Number(entry?.level) === targetLevel);
    if (!row || !Number.isFinite(Number(row.catches)) || !Number.isFinite(Number(row.mutationLuck)) ||
        Number(row.catches) < 0 || Number(row.mutationLuck) < 0) {
      throw new Error('The requested catcher progression level is missing or invalid.');
    }
    return Number(row.mutationLuck);
  }

  function getCatchesRequiredForLevel(level) {
    const target = Math.max(1, Math.floor(Number(level) || 1));
    if (target <= 10) return DEFAULT_REQUIREMENTS[target - 1];
    return 75 + (target - 10) * CATCHES_PER_LEVEL_AFTER_TEN;
  }

  function getProgressToNextLevel(successfulCatches) {
    const catches = nonNegativeInteger(successfulCatches);
    const level = getCatcherLevel(catches);
    const currentRequirement = getCatchesRequiredForLevel(level);
    const nextRequirement = getCatchesRequiredForLevel(level + 1);
    return {
      level,
      successfulCatches: catches,
      catchesIntoLevel: catches - currentRequirement,
      catchesForLevel: nextRequirement - currentRequirement,
      catchesUntilNextLevel: Math.max(0, nextRequirement - catches),
      progressPercent: Math.min(100, ((catches - currentRequirement) / (nextRequirement - currentRequirement)) * 100)
    };
  }

  function recordSuccessfulCatch(profile) {
    const updated = normalizePlayerProfile(profile, {
      id: profile?.twitchUserId,
      login: profile?.username,
      displayName: profile?.displayName
    });
    updated.successfulCatches += 1;
    return {
      profile: updated,
      progression: getProgressToNextLevel(updated.successfulCatches)
    };
  }

  function nonNegativeInteger(value) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
  }
  function objectOrEmpty(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  }
  function validDateOrNull(value) {
    if (!value) return null;
    return Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
  }

  return Object.freeze({
    createPlayerProfile,
    normalizePlayerProfile,
    normalizeSubscription,
    normalizeModerator,
    getCatcherLevel,
    getCatchesRequiredForLevel,\n    getConfiguredMutationLuck,
    getProgressToNextLevel,
    recordSuccessfulCatch
  });
});
