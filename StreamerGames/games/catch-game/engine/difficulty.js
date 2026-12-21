/* Catch difficulty calculation ported from the original Catch Game rules.
 * Progression tables remain data-driven so the finalized thresholds are not
 * duplicated or silently changed by calculation code.
 */
(function (root, factory) {
  const engine = typeof module === 'object' && module.exports
    ? factory(require('./config.js'))
    : factory(root.CatchGameConfig);
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.CatchGameDifficulty = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (config) {
  'use strict';

  const MONTH_SECONDS = 86400 * 30.436875;
  const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const truthy = value => value === true || value === 'true';
  const dateSeconds = (value, now) => {
    if (!value) return 0;
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) ? Math.max(0, Math.floor((now - timestamp) / 1000)) : 0;
  };
  const months = seconds => Math.max(0, finite(seconds)) / MONTH_SECONDS;

  function tableMultiplier(rows, value, key) {
    if (!Array.isArray(rows)) return 1;
    let bestThreshold = -Infinity;
    let bestMultiplier = 1;
    for (const row of rows) {
      const threshold = finite(row?.[key], 0);
      if (value + 1e-7 >= threshold && threshold >= bestThreshold) {
        bestThreshold = threshold;
        bestMultiplier = finite(row.multiplier, 1);
      }
    }
    return bestMultiplier > 0 ? bestMultiplier : 1;
  }

  function getRank(profile, ranks, now) {
    const subscription = profile.subscription || {};
    const activeSub = truthy(subscription.isSubscribed) &&
      (!subscription.paidThroughUtc || Date.parse(subscription.paidThroughUtc) > now);
    const tier = activeSub ? finite(subscription.currentTier) : 0;
    if (truthy(profile.isBroadcaster)) return { name: 'Broadcaster', multiplier: finite(ranks.Broadcaster, 1) };
    const candidates = [
      ['HeadModerator', truthy(profile.moderator?.isHeadModerator)],
      ['Moderator', truthy(profile.moderator?.isModerator)],
      [tier === 3 ? 'Tier3Subscriber' : tier === 2 ? 'Tier2Subscriber' : 'Tier1Subscriber', tier >= 1 && tier <= 3],
      ['VIP', truthy(profile.isVip)]
    ];
    let selected = { name: 'Follower', multiplier: finite(ranks.Follower, 1) };
    for (const [name, applies] of candidates) {
      if (!applies) continue;
      if (ranks[name] == null) {
        if (name === 'HeadModerator') throw new Error('Missing finalized HeadModerator rank multiplier in config.');
        continue;
      }
      const multiplier = finite(ranks[name], 1);
      if (multiplier > selected.multiplier) selected = { name, multiplier };
    }
    return selected;
  }

  function calculateDifficulty(profile, progression, options = {}) {
    if (!profile || typeof profile !== 'object') throw new Error('A target profile is required.');
    if (!progression || typeof progression !== 'object') throw new Error('Progression tables are required.');
    const now = options.now == null ? Date.now() : new Date(options.now).getTime();
    const ranks = config.rankDifficultyMultipliers;
    const rank = getRank(profile, ranks, now);
    const subscription = profile.subscription || {};
    const moderator = profile.moderator || {};

    const watchtimeHours = Math.max(0, finite(profile.watchtimeSeconds)) / 3600;
    const watch = progression.watchtime || {};
    let watchtimeMultiplier = 1;
    if (finite(watch.scale) > 0 && finite(watch.divisor) > 0) {
      watchtimeMultiplier = 1 + (watch.scale / Math.log2(11)) * Math.log2(1 + watchtimeHours / watch.divisor);
    } else {
      watchtimeMultiplier = tableMultiplier(watch.milestones, watchtimeHours, 'hours');
    }

    const followSeconds = Math.max(0, finite(profile.followSeconds)) +
      (truthy(profile.isFollowing) ? dateSeconds(profile.followStartedUtc, now) : 0);
    const followMonths = months(followSeconds);
    const followMultiplier = tableMultiplier(progression.followAge, followMonths, 'months');

    const subTier = truthy(subscription.isSubscribed) ? finite(subscription.currentTier) : 0;
    const storedSubSeconds = Math.max(0, finite(subscription.lifetimeSeconds));
    const paidThrough = Date.parse(subscription.paidThroughUtc || '');
    const lastUpdated = Date.parse(subscription.lastUpdatedUtc || '');
    let subscriptionLiveAccrualSeconds = 0;
    if (subTier >= 1 && subTier <= 3 && Number.isFinite(paidThrough) &&
        Number.isFinite(lastUpdated) && paidThrough > lastUpdated) {
      subscriptionLiveAccrualSeconds = Math.max(0, Math.floor((Math.min(now, paidThrough) - lastUpdated) / 1000));
    }
    const subscriptionMonths = months(storedSubSeconds + subscriptionLiveAccrualSeconds);
    const tierName = subTier === 3 ? 'Tier3' : subTier === 2 ? 'Tier2' : subTier === 1 ? 'Tier1' : null;
    const subscriptionMultiplier = tierName
      ? tableMultiplier(progression.subscriptionTenure?.tiers?.[tierName], subscriptionMonths, 'months') : 1;

    const moderatorSeconds = Math.max(0, finite(moderator.moderatorSeconds)) +
      (truthy(moderator.isModerator) ? dateSeconds(moderator.moderatorStartedUtc, now) : 0);
    const headModeratorSeconds = Math.max(0, finite(moderator.headModeratorSeconds)) +
      (truthy(moderator.isHeadModerator) ? dateSeconds(moderator.headModeratorStartedUtc, now) : 0);
    const moderatorMonths = months(moderatorSeconds);
    const headModeratorMonths = months(headModeratorSeconds);
    const moderatorMultiplier = truthy(moderator.isModerator)
      ? tableMultiplier(progression.moderatorTenure, moderatorMonths, 'months') : 1;
    const headModeratorMultiplier = truthy(moderator.isHeadModerator)
      ? tableMultiplier(progression.headModeratorTenure, headModeratorMonths, 'months') : 1;

    const badgeNames = [
      ['Founder', hasBadge(profile.badges, 'founder')],
      ['HypeTrainLeader', hasBadge(profile.badges, 'hype_train_leader')],
      ['Top3ClipCreator', isTopThree(profile.leaderboardBadges, 'top_clipper')],
      ['Top3BitsDonator', isTopThree(profile.leaderboardBadges, 'top_bits_cheerer')],
      ['Top3SubGifter', isTopThree(profile.leaderboardBadges, 'top_sub_gifter')]
    ];
    let badgeMultiplier = 1;
    let highestBadge = 'None';
    let badgeProduct = 1;
    for (const [name, applies] of badgeNames) {
      if (!applies || config.badgeMultipliers[name] == null) continue;
      const value = Math.max(1, finite(config.badgeMultipliers[name], 1));
      badgeProduct *= value;
      if (value > badgeMultiplier) { badgeMultiplier = value; highestBadge = name; }
    }
    if (!config.useHighestBadgeOnly) badgeMultiplier = badgeProduct;

    const rawTrait = typeof profile.activeTrait === 'string'
      ? profile.activeTrait : profile.activeTrait?.name || profile.activeTrait?.trait || profile.activeTrait?.traitName || '';
    const traitName = ['Untouchable', 'Unobtainable'].includes(rawTrait) ? 'Critical' : rawTrait;
    const traitMultiplier = finite(config.traitDifficultyMultipliers[traitName], 1);

    let difficulty = rank.multiplier * watchtimeMultiplier * followMultiplier *
      subscriptionMultiplier * moderatorMultiplier * headModeratorMultiplier *
      badgeMultiplier * traitMultiplier;
    if (!Number.isFinite(difficulty) || difficulty < 1) difficulty = 1;

    const baseChancePercent = finite(progression.catch?.baseChancePercent, 90);
    const coefficient = finite(progression.catch?.difficultyCoefficient, 0.03426);
    let catchChancePercent = Math.min(baseChancePercent,
      Math.max(0, baseChancePercent / (1 + coefficient * (difficulty - 1))));
    const manual = Number(profile.manualCatchChancePercent);
    const manualOverrideActive = profile.manualCatchChancePercent != null &&
      Number.isFinite(manual) && manual >= 0 && manual <= 100;
    if (manualOverrideActive) {
      catchChancePercent = manual;
      difficulty = catchChancePercent <= 0 ? 2500
        : catchChancePercent < baseChancePercent && coefficient > 0
          ? 1 + ((baseChancePercent / catchChancePercent) - 1) / coefficient : 1;
    }
    const oneIn = catchChancePercent > 0 ? 100 / catchChancePercent : Infinity;
    const rarityTier = getRarityTier(progression.baseRarities, difficulty);
    return {
      targetId: profile.twitchUserId || profile.playerId || null,
      username: profile.displayName || profile.username || profile.playerId || '',
      rankName: rank.name,
      rankMultiplier: rank.multiplier,
      watchtimeHours, watchtimeMultiplier,
      followMonths, followMultiplier,
      subscriptionMonths, subscriptionLiveAccrualSeconds, subscriptionMultiplier,
      moderatorMonths, moderatorMultiplier,
      headModeratorMonths, headModeratorMultiplier,
      highestBadge, badgeMultiplier, traitName, traitMultiplier,
      difficultyMultiplier: difficulty,
      catchChancePercent,
      catchChanceFraction: Number.isFinite(oneIn)
        ? `${Number(catchChancePercent.toFixed(3))}% (1 in ${Number(oneIn.toFixed(3))})`
        : '0% (impossible)',
      manualOverrideActive,
      rarityTier
    };
  }

  function hasBadge(badges, name) {
    return Array.isArray(badges) && badges.some(badge =>
      (typeof badge === 'string' ? badge : badge?.name || '').toLowerCase() === name.toLowerCase());
  }
  function isTopThree(badges, category) {
    const rank = finite(badges?.[category], 0);
    return rank >= 1 && rank <= 3;
  }
  function getRarityTier(rows, difficulty) {
    if (!Array.isArray(rows)) return 'Unclassified';
    let selected = null;
    for (const row of rows) {
      const minimum = finite(row.minimum, 0);
      const maximum = row.maximum == null ? Infinity : finite(row.maximum, Infinity);
      if (difficulty >= minimum && difficulty <= maximum &&
          (!selected || minimum >= finite(selected.minimum, 0))) selected = row;
    }
    return selected?.name || 'Unclassified';
  }

  return Object.freeze({ calculateDifficulty, tableMultiplier, getRarityTier });
});
