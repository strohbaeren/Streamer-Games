/* Storage-agnostic Catch Game transaction.
 * Callers supply current profiles and persistence; this module returns an
 * updated catcher profile and a feed-ready result without writing storage.
 */
(function (root, factory) {
  const api = typeof module === 'object' && module.exports
    ? factory(require('./core.js'), require('./difficulty.js'))
    : factory(root.CatchGameEngine, root.CatchGameDifficulty);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatchGameTransactions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (engine, difficultyEngine) {
  'use strict';

  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function canonicalTrait(value) {
    const name = typeof value === 'string' ? value : value?.name || value?.trait || value?.traitName || '';
    return ['Unobtainable', 'Untouchable'].includes(name) ? 'Critical' : name;
  }

  function collectionKey(item) {
    const target = String(item.targetUserId || item.playerId || item.username || '').toLowerCase();
    const mutations = [...(item.mutations || [])].sort((a, b) => a.localeCompare(b)).join('|').toLowerCase();
    return target + '::' + mutations;
  }

  function upsertCollectible(collection, candidate) {
    const key = collectionKey(candidate);
    const index = collection.findIndex(item => collectionKey(item) === key);
    if (index < 0) {
      collection.push(candidate);
      return 'Added';
    }
    if (Number(candidate.combinedOddsDenominator) > Number(collection[index].combinedOddsDenominator)) {
      collection[index] = candidate;
      return 'Upgraded';
    }
    return 'KeptExisting';
  }

  function executeCatch({
    catcherProfile, targetProfile, progression, mutationLuckPercent = 0,
    random = Math.random, now = new Date().toISOString()
  }) {
    if (!catcherProfile || typeof catcherProfile !== 'object') throw new Error('A catcher profile is required.');
    if (!targetProfile || typeof targetProfile !== 'object') throw new Error('A target profile is required.');
    if (!progression || typeof progression !== 'object') throw new Error('Catch progression settings are required.');
    if (typeof random !== 'function') throw new Error('A random number function is required.');

    const targetOdds = difficultyEngine.calculateDifficulty(targetProfile, progression, { now });
    const chance = targetOdds.catchChancePercent;
    const caught = random() * 100 < chance;
    const catcher = copy(catcherProfile);
    const catcherTrait = canonicalTrait(catcher.activeTrait);
    const targetId = String(targetProfile.twitchUserId || targetProfile.playerId || '');
    const targetUsername = targetProfile.username || targetProfile.displayName || targetId;
    const targetDisplayName = targetProfile.displayName || targetUsername;

    if (!caught) {
      return {
        success: false,
        catcherProfile: catcher,
        targetOdds,
        event: {
          type: 'failed', catcher: catcher.displayName || catcher.username || catcher.twitchUserId,
          target: targetDisplayName, caughtAtUtc: now, catchChancePercent: chance
        }
      };
    }

    const mutations = engine.rollMutations(catcherTrait, mutationLuckPercent, random);
    const baseOddsDenominator = chance > 0 ? 100 / chance : Infinity;
    const combinedOddsDenominator = engine.getCombinedOddsDenominator(chance, mutations);
    const baseMutationProbability = mutations.reduce((probability, mutation) =>
      probability * engine.config.mutationBaseChancePercent[mutation] / 100, 1);
    const actualMutationProbability = mutations.reduce((probability, mutation) =>
      probability * engine.getMutationChancePercent(mutation, catcherTrait, mutationLuckPercent) / 100, 1);

    const collectible = {
      targetUserId: targetId,
      username: targetProfile.username || targetUsername,
      displayName: targetDisplayName,
      baseRarityTier: targetOdds.rarityTier,
      baseCatchChancePercent: chance,
      baseOddsDenominator,
      mutations,
      mutationProbability: baseMutationProbability,
      mutationRarityProbability: baseMutationProbability,
      actualMutationRollProbability: actualMutationProbability,
      mutationBaseChancePercent: Object.fromEntries(mutations.map(name =>
        [name, engine.config.mutationBaseChancePercent[name]])),
      rarityCalculationVersion: 2,
      combinedChancePercent: 100 / combinedOddsDenominator,
      combinedOddsDenominator,
      caughtAtUtc: now
    };

    if (!Array.isArray(catcher.collection)) catcher.collection = [];
    const collectionUpdate = upsertCollectible(catcher.collection, collectible);
    catcher.successfulCatches = (Number(catcher.successfulCatches) || 0) + 1;
    catcher.lastCatchUtc = now;

    return {
      success: true,
      catcherProfile: catcher,
      targetOdds,
      collectible,
      collectionUpdate,
      event: {
        type: 'catch',
        catcher: catcher.displayName || catcher.username || catcher.twitchUserId,
        target: targetDisplayName,
        tier: targetOdds.rarityTier,
        rarity: combinedOddsDenominator,
        baseRarity: baseOddsDenominator,
        mutations,
        caughtAtUtc: now,
        catchChancePercent: chance
      }
    };
  }

  return Object.freeze({ executeCatch, upsertCollectible, collectionKey });
});
