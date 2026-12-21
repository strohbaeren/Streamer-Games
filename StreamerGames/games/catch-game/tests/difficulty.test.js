const assert = require('node:assert/strict');
const difficulty = require('../engine/difficulty.js');

const progression = {
  catch: { baseChancePercent: 90, difficultyCoefficient: 0.03426 },
  watchtime: { scale: 0, divisor: 0, milestones: [{ hours: 100, multiplier: 2 }] },
  followAge: [{ months: 12, multiplier: 1.5 }],
  subscriptionTenure: { tiers: { Tier1: [{ months: 12, multiplier: 1.25 }], Tier2: [], Tier3: [] } },
  moderatorTenure: [{ months: 12, multiplier: 1.4 }],
  headModeratorTenure: [{ months: 1, multiplier: 1.1 }],
  baseRarities: [{ name: 'Common', minimum: 1 }, { name: 'Rare', minimum: 5 }]
};
const now = Date.parse('2026-12-20T00:00:00Z');
const base = { playerId: '1', username: 'viewer', watchtimeSeconds: 0 };
const result = difficulty.calculateDifficulty(base, progression, { now });
assert.equal(result.rankName, 'Follower');
assert.equal(result.difficultyMultiplier, 1);
assert.equal(result.catchChancePercent, 90);
assert.equal(result.rarityTier, 'Common');

const founder = difficulty.calculateDifficulty({
  ...base, badges: ['founder'], activeTrait: 'Celestial Bloodline'
}, progression, { now });
assert.equal(founder.badgeMultiplier, 2.5);
assert.equal(founder.traitMultiplier, 1.5);
assert.equal(founder.difficultyMultiplier, 3.75);

const moderator = difficulty.calculateDifficulty({
  ...base, moderator: { isModerator: true, moderatorSeconds: 12 * 86400 * 30.436875 }
}, progression, { now });
assert.equal(moderator.moderatorMultiplier, 1.4);

const headModWithoutConfiguredRank = {
  ...base, moderator: { isModerator: true, isHeadModerator: true }
};
const headModerator = difficulty.calculateDifficulty({\n  ...headModWithoutConfiguredRank,\n  moderator: { isModerator: true, isHeadModerator: true }\n}, progression, { now });\nassert.equal(headModerator.rankName, 'HeadModerator');\nassert.equal(headModerator.rankMultiplier, 7);

const manual = difficulty.calculateDifficulty({
  ...base, manualCatchChancePercent: 12.5
}, progression, { now });
assert.equal(manual.catchChancePercent, 12.5);
assert.equal(manual.manualOverrideActive, true);
console.log('Catch Game difficulty tests passed.');
