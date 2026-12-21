/* Pure Catch Game domain functions. No Twitch, browser UI, or storage coupling. */
(function (root, factory) {
  const config = typeof module === 'object' && module.exports
    ? require('./config.js') : root.CatchGameConfig;
  const engine = factory(config);
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.CatchGameEngine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (config) {
  'use strict';

  const MUTATIONS = Object.keys(config.mutationBaseChancePercent);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function weightedChoice(entries, random = Math.random) {
    const total = entries.reduce((sum, entry) => sum + entry.chance, 0);
    if (!Number.isFinite(total) || total <= 0) throw new Error('Weighted table must have a positive total chance.');
    let roll = random() * total;
    for (const entry of entries) {
      roll -= entry.chance;
      if (roll < 0) return entry;
    }
    return entries[entries.length - 1];
  }

  function rollTrait(random = Math.random) {
    const tier = weightedChoice(config.traitRollTiers, random);
    const trait = tier.traits[Math.min(tier.traits.length - 1, Math.floor(random() * tier.traits.length))];
    return { tier: tier.name, trait };
  }

  function getMutationChancePercent(mutation, catcherTrait, mutationLuckPercent = 0) {
    if (!Object.prototype.hasOwnProperty.call(config.mutationBaseChancePercent, mutation)) {
      throw new Error(`Unknown mutation: ${mutation}`);
    }
    const base = config.mutationBaseChancePercent[mutation];
    if (mutation === 'Just_' && catcherTrait === 'Critical') return config.justMutationCriticalChancePercent;
    const traitMultiplier = config.catcherTraitMutationMultipliers[catcherTrait]?.[mutation] ?? 1;
    const luckMultiplier = mutation === 'Just_' && config.justMutationIgnoresMutationLuck
      ? 1 : 1 + Math.max(0, mutationLuckPercent) / 100;
    return clamp(base * traitMultiplier * luckMultiplier, 0, 100);
  }

  function rollMutations(catcherTrait, mutationLuckPercent = 0, random = Math.random) {
    // Independent rolls intentionally allow multiple mutations on one catch.
    return MUTATIONS.filter(name => random() * 100 < getMutationChancePercent(name, catcherTrait, mutationLuckPercent));
  }

  function getCombinedOddsDenominator(baseCatchChancePercent, mutations = []) {
    if (!(baseCatchChancePercent > 0 && baseCatchChancePercent <= 100)) {
      throw new Error('Catch chance must be greater than 0 and no more than 100 percent.');
    }
    let probability = baseCatchChancePercent / 100;
    for (const mutation of mutations) {
      if (!Object.prototype.hasOwnProperty.call(config.mutationBaseChancePercent, mutation)) {
        throw new Error(`Unknown mutation: ${mutation}`);
      }
      // Displayed rarity uses base mutation odds, not catcher bonuses or luck.
      probability *= config.mutationBaseChancePercent[mutation] / 100;
    }
    return 1 / probability;
  }

  function getCollectibleIdentity(item) {
    return `${String(item.targetUserId ?? item.playerId ?? item.username ?? '').toLowerCase()}::${[...(item.mutations || [])].sort().join('|')}`;
  }

  function getBestUniqueCollectibles(collection = []) {
    const unique = new Map();
    for (const item of collection) {
      const key = getCollectibleIdentity(item);
      const previous = unique.get(key);
      const score = Number(item.combinedOddsDenominator) || 0;
      if (!previous || score > (Number(previous.combinedOddsDenominator) || 0)) unique.set(key, item);
    }
    return [...unique.values()];
  }

  function scorePlayer(player) {
    const unique = getBestUniqueCollectibles(player.collection || []);
    return {
      playerId: player.twitchUserId || player.playerId,
      username: player.username || '',
      displayName: player.displayName || player.username || player.playerId,
      successfulCatches: Number(player.successfulCatches) || 0,
      uniqueCollectibles: unique.length,
      rarityPoints: unique.reduce((sum, item) => sum + Math.max(0, Number(item.combinedOddsDenominator) || 0), 0)
    };
  }

  function getTopCatchers(players, limit = 3) {
    return players.map(scorePlayer)
      .filter(player => player.rarityPoints > 0)
      .sort((a, b) => b.rarityPoints - a.rarityPoints || b.uniqueCollectibles - a.uniqueCollectibles || b.successfulCatches - a.successfulCatches || a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }))
      .slice(0, limit)
      .map((player, index) => ({ ...player, rank: index + 1 }));
  }

  return Object.freeze({
    config, rollTrait, getMutationChancePercent, rollMutations,
    getCombinedOddsDenominator, getBestUniqueCollectibles, scorePlayer, getTopCatchers
  });
});