/*
 * Catch Game balance configuration.
 * Values below are copied from the finalized game specification and the
 * supplied Streamer.bot configuration. Keep balance values here; engine
 * logic must not silently override them.
 */
(function (root, factory) {
  const config = factory();
  if (typeof module === 'object' && module.exports) module.exports = config;
  else root.CatchGameConfig = config;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const freezeRows = rows => Object.freeze(rows.map(row => Object.freeze(row)));
  return Object.freeze({
    catch: Object.freeze({
      baseChancePercent: 90,
      difficultyCoefficient: 0.03426
    }),
    rankDifficultyMultipliers: Object.freeze({
      Follower: 1,
      VIP: 1.75,
      Tier1Subscriber: 2.25,
      Tier2Subscriber: 2.75,
      Tier3Subscriber: 3.25,
      Moderator: 3,
      HeadModerator: 7,
      Broadcaster: 9
    }),
    watchtime: Object.freeze({
      scale: 1.5,
      divisor: 100,
      milestones: freezeRows([
        { hours: 0, multiplier: 1.0 },
        { hours: 10, multiplier: 1.06 },
        { hours: 25, multiplier: 1.14 },
        { hours: 50, multiplier: 1.26 },
        { hours: 100, multiplier: 1.43 },
        { hours: 250, multiplier: 1.74 },
        { hours: 500, multiplier: 2.08 },
        { hours: 750, multiplier: 2.32 },
        { hours: 1000, multiplier: 2.5 },
        { hours: 1500, multiplier: 2.77 },
        { hours: 2000, multiplier: 2.97 },
        { hours: 3000, multiplier: 3.24 },
        { hours: 5000, multiplier: 3.63 },
        { hours: 10000, multiplier: 4.17 }
      ])
    }),
    followAge: freezeRows([
      { months: 0, multiplier: 1.0 },
      { months: 3, multiplier: 1.15 },
      { months: 6, multiplier: 1.35 },
      { months: 9, multiplier: 1.6 },
      { months: 12, multiplier: 1.85 },
      { months: 18, multiplier: 2.15 },
      { months: 24, multiplier: 2.5 },
      { months: 36, multiplier: 2.8 },
      { months: 48, multiplier: 3.0 },
      { months: 60, multiplier: 3.15 },
      { months: 72, multiplier: 3.25 }
    ]),
    subscriptionTenure: Object.freeze({
      tiers: Object.freeze({
        Tier1: freezeRows([
          { months: 0, multiplier: 1.0 }, { months: 1, multiplier: 1.15 },
          { months: 3, multiplier: 1.35 }, { months: 6, multiplier: 1.6 },
          { months: 12, multiplier: 2.0 }, { months: 24, multiplier: 2.25 },
          { months: 36, multiplier: 2.5 }
        ]),
        Tier2: freezeRows([
          { months: 0, multiplier: 1.0 }, { months: 1, multiplier: 1.25 },
          { months: 3, multiplier: 1.55 }, { months: 6, multiplier: 1.9 },
          { months: 12, multiplier: 2.25 }, { months: 24, multiplier: 2.75 },
          { months: 36, multiplier: 3.25 }
        ]),
        Tier3: freezeRows([
          { months: 0, multiplier: 1.0 }, { months: 1, multiplier: 1.35 },
          { months: 3, multiplier: 1.75 }, { months: 6, multiplier: 2.2 },
          { months: 12, multiplier: 2.6 }, { months: 24, multiplier: 3.25 },
          { months: 36, multiplier: 4.0 }
        ])
      })
    }),
    moderatorTenure: freezeRows([
      { months: 0, multiplier: 1.0 }, { months: 1, multiplier: 1.2 },
      { months: 3, multiplier: 1.45 }, { months: 6, multiplier: 1.75 },
      { months: 12, multiplier: 2.2 }, { months: 24, multiplier: 2.75 },
      { months: 36, multiplier: 3.25 }, { months: 48, multiplier: 4.25 }
    ]),
    headModeratorTenure: freezeRows([
      { months: 0, multiplier: 1.0 }, { months: 1, multiplier: 1.2 },
      { months: 3, multiplier: 1.4 }, { months: 6, multiplier: 1.7 },
      { months: 12, multiplier: 1.8 }, { months: 24, multiplier: 3.0 },
      { months: 36, multiplier: 4.25 }, { months: 48, multiplier: 5.5 }
    ]),
    badgeMultipliers: Object.freeze({
      Top3ClipCreator: 1.25,
      Top3BitsDonator: 1.35,
      Top3SubGifter: 1.4,
      HypeTrainLeader: 1.5,
      Founder: 2.5
    }),
    useHighestBadgeOnly: true,
    traitRollTiers: Object.freeze([
      Object.freeze({ name: 'Common', chance: 50, traits: ['Prismatic', 'Golden Soul'] }),
      Object.freeze({ name: 'Uncommon', chance: 25, traits: ['Celestial Bloodline', 'Blessed'] }),
      Object.freeze({ name: 'Rare', chance: 15, traits: ['Voidborn', 'Elusive'] }),
      Object.freeze({ name: 'Epic', chance: 7, traits: ['Unstable'] }),
      Object.freeze({ name: 'Legendary', chance: 2, traits: ['Legendary'] }),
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
      Unobtainable: 3,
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
    catcherProgression: freezeRows([
      { level: 1, catches: 0, mutationLuck: 0 },
      { level: 2, catches: 5, mutationLuck: 0.02 },
      { level: 3, catches: 10, mutationLuck: 0.04 },
      { level: 4, catches: 15, mutationLuck: 0.06 },
      { level: 5, catches: 20, mutationLuck: 0.09 },
      { level: 6, catches: 30, mutationLuck: 0.12 },
      { level: 7, catches: 40, mutationLuck: 0.16 },
      { level: 8, catches: 50, mutationLuck: 0.2 },
      { level: 9, catches: 60, mutationLuck: 0.25 },
      { level: 10, catches: 75, mutationLuck: 0.3 },
      { level: 11, catches: 80, mutationLuck: 0.31 }
    ]),
    baseRarities: freezeRows([
      { minimum: 1, maximum: 2, name: 'Common' },
      { minimum: 2, maximum: 4, name: 'Uncommon' },
      { minimum: 4, maximum: 8, name: 'Rare' },
      { minimum: 8, maximum: 15, name: 'Epic' },
      { minimum: 15, maximum: 25, name: 'Legendary' },
      { minimum: 25, maximum: 40, name: 'Mythic' },
      { minimum: 40, maximum: 65, name: 'Radiant' },
      { minimum: 65, maximum: 100, name: 'Celestial' },
      { minimum: 100, maximum: 150, name: 'Divine' },
      { minimum: 150, maximum: 225, name: 'Transcendent' },
      { minimum: 225, maximum: 325, name: 'Eternal' },
      { minimum: 325, maximum: 475, name: 'Immortal' },
      { minimum: 475, maximum: 700, name: 'Primordial' },
      { minimum: 700, maximum: 1000, name: 'Ascendant' },
      { minimum: 1000, maximum: 1400, name: 'Cosmic' },
      { minimum: 1400, maximum: 1850, name: 'Infinite' },
      { minimum: 1850, maximum: 2500, name: 'Absolute' },
      { minimum: 2500, maximum: null, name: 'Absolute' }
    ]),
    // StreamElements historical watchtime backfill is opt-in. Live tracking
    // remains enabled independently of this switch.
    historicalWatchtimeImportEnabled: false
  });
});
