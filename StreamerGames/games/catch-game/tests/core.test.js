const assert = require('node:assert/strict');
const config = require('../engine/config.js');
const engine = require('../engine/core.js');

assert.equal(config.rankDifficultyMultipliers.VIP, 1.75);
assert.equal(config.rankDifficultyMultipliers.Tier1Subscriber, 2.25);
assert.equal(config.rankDifficultyMultipliers.Tier2Subscriber, 2.75);
assert.equal(config.rankDifficultyMultipliers.Tier3Subscriber, 3.25);
assert.equal(config.rankDifficultyMultipliers.Moderator, 3);
assert.equal(config.rankDifficultyMultipliers.Broadcaster, 9);
assert.equal(config.mutationBaseChancePercent.Just_, 0.05);
assert.equal(engine.getMutationChancePercent('Just_', 'Critical', 900), 5);
assert.equal(engine.getMutationChancePercent('Just_', null, 900), 0.05);
assert.equal(engine.getMutationChancePercent('Golden', 'Golden Soul', 0), 45);
assert.equal(engine.getCombinedOddsDenominator(10, ['Golden']), 1 / (0.1 * 0.15));

const fixedRandom = values => { let index = 0; return () => values[index++ % values.length]; };
const trait = engine.rollTrait(fixedRandom([0.995, 0]));
assert.deepEqual(trait, { tier: 'Mythic', trait: 'Unobtainable' });
const mutations = engine.rollMutations(null, 0, fixedRandom([0, 0, 0, 0, 0, 0, 0]));
assert.deepEqual(mutations, ['Golden', 'Frozen', 'Void', 'Rainbow', 'Celestial', 'Corrupted', 'Just_']);

const collection = [
  { playerId: 'target-1', mutations: ['Golden'], combinedOddsDenominator: 100 },
  { playerId: 'target-1', mutations: ['Golden'], combinedOddsDenominator: 250 },
  { playerId: 'target-1', mutations: ['Frozen'], combinedOddsDenominator: 50 }
];
assert.equal(engine.getBestUniqueCollectibles(collection).length, 2);
assert.equal(engine.scorePlayer({ playerId: 'catcher', collection }).rarityPoints, 300);
const top = engine.getTopCatchers([
  { playerId: 'a', displayName: 'Alpha', collection },
  { playerId: 'b', displayName: 'Beta', collection: [{ playerId: 'x', mutations: [], combinedOddsDenominator: 500 }] }
]);
assert.equal(top[0].displayName, 'Beta');
assert.equal(top[0].rank, 1);
console.log('Catch Game domain engine tests passed.');