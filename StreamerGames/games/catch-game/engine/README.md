# Catch Game domain engine migration

This directory begins the platform-independent port of the Streamer.bot Catch Game.

- `config.js` centralizes the finalized balance values migrated in this slice.
- `core.js` contains pure domain functions for trait rolls, independent mutation rolls,
  mutation rarity, unique collectible selection, and Top Catchers scoring.
- `tests/core.test.js` runs with Node.js and needs no third-party dependencies:
  `node StreamerGames/games/catch-game/tests/core.test.js`

The engine deliberately has no persistence or Twitch dependency. Those are adapters
that will be connected in later migration slices. The existing frontend is not wired
to this engine yet in this first PR.

## Migration guardrails

Mutation acquisition probability is separate from displayed rarity. Catcher trait
bonuses and mutation luck affect acquisition rolls; rarity always uses the configured
base mutation chance. `Just_` ignores mutation-level luck, and Critical sets it to
exactly 5%. Mutation rolls are independent and can stack.
