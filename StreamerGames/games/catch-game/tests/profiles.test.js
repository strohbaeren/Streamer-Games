const assert = require('node:assert/strict');
const profiles = require('../engine/profiles.js');

const created = profiles.createPlayerProfile({
  id: '123', login: 'ExampleUser', displayName: 'Example User'
}, '2026-12-20T00:00:00.000Z');
assert.equal(created.twitchUserId, '123');
assert.equal(created.username, 'exampleuser');
assert.equal(created.successfulCatches, 0);
assert.deepEqual(created.collection, []);
assert.equal(created.subscription.currentTier, 0);
assert.equal(created.moderator.isHeadModerator, false);

const normalized = profiles.normalizePlayerProfile({
  twitchUserId: '123',
  username: 'ExampleUser',
  successfulCatches: -5,
  watchtimeSeconds: '7200',
  subscription: { currentTier: 3, lifetimeSeconds: '3600', isSubscribed: true },
  moderator: { isHeadModerator: true, headModeratorSeconds: 100 }
});
assert.equal(normalized.successfulCatches, 0);
assert.equal(normalized.watchtimeSeconds, 7200);
assert.equal(normalized.moderator.isModerator, true);
assert.equal(normalized.moderator.isHeadModerator, true);
assert.equal(normalized.subscription.currentTier, 3);

const expected = new Map([[0,1],[4,1],[5,2],[10,3],[15,4],[20,5],[30,6],[40,7],[50,8],[60,9],[74,9],[75,10],[79,10],[80,11],[100,15]]);
for (const [catches, level] of expected) assert.equal(profiles.getCatcherLevel(catches), level);
assert.equal(profiles.getCatchesRequiredForLevel(11), 80);
const luckRows = Array.from({ length: 11 }, (_, index) => ({
  level: index + 1, catches: profiles.getCatchesRequiredForLevel(index + 1),
  mutationLuck: index * 0.25
}));
assert.equal(profiles.getConfiguredMutationLuck(10, luckRows), 2.25);
assert.throws(() => profiles.getConfiguredMutationLuck(12, luckRows), /missing or invalid/);
assert.deepEqual(profiles.getProgressToNextLevel(77), {
  level: 10, successfulCatches: 77, catchesIntoLevel: 2,
  catchesForLevel: 5, catchesUntilNextLevel: 3, progressPercent: 40
});
const recorded = profiles.recordSuccessfulCatch(created);
assert.equal(recorded.profile.successfulCatches, 1);
assert.equal(created.successfulCatches, 0, 'recording a catch must not mutate the input profile');
console.log('Catch Game profile/progression tests passed.');
