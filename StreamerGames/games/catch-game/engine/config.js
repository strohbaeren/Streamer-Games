/*
 * Catch Game balance configuration.
 * Values below are copied from the finalized game specification. Keep balance
 * values here; engine logic must not silently override them.
 */
(function (root, factory) {
  const config = factory();
  if (typeof module === 'object' && module.exports) module.exports = config;
  else root.CatchGameConfig = config;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  return Object.freeze({
    rankDifficultyMultipliers: Object.freeze({
      Follower: 1,
      VIP: 1.75,
      Tier1Subscriber: 2.25,
      Tier2Subscriber: 2.75,
      Tier3Subscriber: 3.25,
      Moderator: 3,
      // Head Moderator is a separate rank; its finalized value is retained
      // in the original config source and will be ported with the full profile engine.
      Broadcaster: 9
    }),
    badgeMultipliers: Object.freeze({ Founder: 2.5 }),
    useHighestBadgeOnly: true,
    traitRollTiers: Object.freeze([
      Object.freeze({ name: 'Common', chance: 50, traits: ['Prismatic', 'Golden Soul'] }),
      Object.freeze({ name: 'Uncommon', chance: 25, traits: ['Celestial Bloodline', 'Blessed'] }),
      Object.freeze({ name: 'Rare', chance: 15, traits: ['Voidborn', 'Elusive'] }),
      Object.freeze({ name: 'Epic', chance: 7, traits: ['Unstable'] }),
      Object.freeze({ name: 'Legendary', chance: 2.5, traits: ['Legendary'] }),
      Object.freeze({ name: 'Mythic', chance: 1, traits: ['Unobtainable'] })
    ]),
    traitDifficultyMultipliers: Object.freeze({
      Prismatic: 1.25,
      'Golden Soul': 1.25,
      'Celestial Bloodline': 1.5,
      Blessed: 1.25,
      Voidborn: 1.5,
      Elusive: 2,
      Unstable: 1.75,
      Legendary: 1.75,
      Critical: 3
    }),
    mutationBaseChancePercent: Object.freeze({
      Golden: 15,
      Frozen: 8,
      Void: 5,
      Rainbow: 3,
      Celestial: 1.5,
      Corrupted: 1,
      Just_: 0.05
    }),
    catcherTraitMutationMultipliers: Object.freeze({
      Prismatic: Object.freeze({ Rainbow: 2 }),
      'Golden Soul': Object.freeze({ Golden: 3 }),
      Voidborn: Object.freeze({ Void: 3 }),
      'Celestial Bloodline': Object.freeze({ Celestial: 2 }),
      Critical: Object.freeze({ Just_: 100 })
    }),
    justMutationCriticalChancePercent: 5,
    justMutationIgnoresMutationLuck: true,
    // StreamElements historical watchtime backfill is opt-in. Live tracking
    // remains enabled independently of this switch.
    historicalWatchtimeImportEnabled: false
  });
});