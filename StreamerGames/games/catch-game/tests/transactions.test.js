const assert = require('node:assert/strict');
const transactions = require('../engine/transactions.js');

const progression = {
  catch: { baseChancePercent: 90, difficultyCoefficient: 0.03426 },
  baseRarities: [{ name: 'Common', minimum: 1, maximum: 100000 }],
  watchtime: { scale: 0, divisor: 1, milestones: [] },
  followAge: [],
  subscriptionTenure: { tiers: { Tier1: [], Tier2: [], Tier3: [] } },
  moderatorTenure: [],
  headModeratorTenure: []
};
const catcher = {
  twitchUserId: 'catcher', username: 'catcher', displayName: 'Catcher',
  activeTrait: null, successfulCatches: 4, collection: []
};
const target = {
  twitchUserId: 'target', username: 'target', displayName: 'Target',
  watchtimeSeconds: 0, followSeconds: 0, isFollowing: false,
  subscription: {}, moderator: {}, badges: [], activeTrait: null
};
const fixed = values => { let i = 0; return () => values[i++] ?? 0.99; };

const failed = transactions.executeCatch({
  catcherProfile: catcher, targetProfile: target, progression,
  random: fixed([0.99]), now: '2026-01-01T00:00:00.000Z'
});
assert.equal(failed.success, false);
assert.equal(failed.catcherProfile.successfulCatches, 4);
assert.equal(failed.catcherProfile.collection.length, 0);

const caught = transactions.executeCatch({
  catcherProfile: catcher, targetProfile: target, progression,
  random: fixed([0, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99]),
  now: '2026-01-01T00:00:00.000Z'
});
assert.equal(caught.success, true);
assert.equal(caught.catcherProfile.successfulCatches, 5);
assert.equal(caught.collectible.mutations.length, 0);
assert.equal(caught.collectionUpdate, 'Added');
assert.equal(caught.collectible.combinedOddsDenominator, caught.collectible.baseOddsDenominator);
assert.equal(catcher.successfulCatches, 4, 'input profile remains unchanged');

const rarerCopy = { ...caught.collectible, combinedOddsDenominator: caught.collectible.combinedOddsDenominator * 2 };
const collection = [caught.collectible];
assert.equal(transactions.upsertCollectible(collection, rarerCopy), 'Upgraded');
assert.equal(collection.length, 1);
assert.equal(collection[0].combinedOddsDenominator, rarerCopy.combinedOddsDenominator);
assert.equal(transactions.upsertCollectible(collection, caught.collectible), 'KeptExisting');

const withMutation = transactions.executeCatch({
  catcherProfile: catcher, targetProfile: target, progression,
  random: fixed([0, 0, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99]),
  now: '2026-01-01T00:00:00.000Z'
});
assert.equal(withMutation.collectible.mutations.includes('Golden'), true);
assert.ok(withMutation.collectible.combinedOddsDenominator > withMutation.collectible.baseOddsDenominator);
assert.equal(withMutation.collectible.mutationBaseChancePercent.Golden, 15);
console.log('Catch Game transaction tests passed.');
