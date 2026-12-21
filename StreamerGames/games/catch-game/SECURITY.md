# Catch Game extension security model

## Viewer page

The viewer page (`index.html`) is a read-only display. It:
- listens to Twitch Extension PubSub broadcasts;
- renders activity, profiles, collections, leaderboard, and public game rates;
- does not calculate catch chances, rarity, mutation odds, points, or progression;
- does not send game commands or write requests to Streamer.bot.

Viewers can alter their own browser's HTML, JavaScript, local state, or displayed numbers. Those edits stay local to that viewer and do not change the broadcaster's data or other viewers' screens.

Catch and trait commands are entered in Twitch chat:
- `!catch <username>`
- `!trait`
- `!cgsilent` — broadcaster/authorized Head Mods toggle deletion of only incoming `!catch` command messages; catch announcements and ordinary chat remain.

Streamer.bot processes the actual commands and owns the results.

## Direct PubSub transport

Streamer.bot signs a short-lived external JWT using the Twitch Extension shared secret and publishes read-only updates directly to Twitch's Extension PubSub API. The viewer page listens on the `broadcast` topic.

- The shared secret stays in the broadcaster's local Streamer.bot `config.json`.
- The shared secret must never be embedded in `index.html`, `runtime.js`, or any other viewer-facing file.
- The extension viewer page does not connect to Streamer.bot, localhost, or any companion relay.
- The Twitch Extension Live Config Path remains blank.
- The broadcaster does not need to keep a separate browser relay page open.

Catch events are sent as small `catchgame.event` messages. Snapshots are gzip-compressed, base64 encoded, split into bounded chunks, and reassembled by the viewer. Streamer.bot spaces channel sends to respect Twitch PubSub limits. Periodic snapshots provide current state to viewers who join after earlier messages have been sent.

## Important implementation status

The viewer page is display-only and consumes only Twitch Extension PubSub messages. The Streamer.bot 1.2.0 package contains the authoritative game actions and direct PubSub publisher.

Automated source/package validation is not a substitute for testing against a real Twitch Extension and a separate Streamer.bot test profile. Do not replace the existing live Catch Game 1.1.8 setup until the 1.2.0 package has passed that end-to-end test.
