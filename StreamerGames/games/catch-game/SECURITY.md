# Catch Game extension security model

## Viewer page

The viewer page (`index.html`) is a read-only display. It:
- listens for Twitch Extension PubSub broadcasts;
- renders activity, profiles, collections, leaderboard, and public game rates;
- does not calculate catch chances, rarity, mutation odds, points, or progression;
- does not send game commands or write requests to Streamer.bot.

Viewers can alter their own browser's HTML, JavaScript, local state, or displayed numbers. Those edits stay local to that viewer and do not change the broadcaster's data or other viewers' screens.

Catch and trait commands are entered in Twitch chat:
- `!catch <username>`
- `!trait`
- `!cgsilent` — broadcaster/authorized Head Mods toggle deletion of only incoming `!catch` command messages; catch announcements and ordinary chat remain.

Streamer.bot processes the actual commands and owns the results.

## Broadcaster live relay

The broadcaster live page is `live.html`. Set the Twitch Extension **Live Config Path** to this file.

The broadcaster opens the Live module in the Twitch Dashboard and connects it to Streamer.bot on the same computer:

- Host: `127.0.0.1`
- Port: `8080` (unless changed in Streamer.bot)
- WebSocket password: enter it into the page if authentication is enabled.

The password is held only in the live page's memory and is not written to Twitch configuration or viewer messages. Keep the Streamer.bot WebSocket Server bound to localhost. Never expose its port to the internet or LAN.

The live page uses the official `@streamerbot/client` browser library, subscribes to `General.Custom`, requests the `CatchGame - Publish Snapshot` action, and forwards the resulting read-only data through `Twitch.ext.send("broadcast", ...)`. Add `cdn.jsdelivr.net` to the extension's allowed script domains so the official client library can load.

The live page must remain open and connected while the extension is in use. If it closes, viewers stop receiving new updates until it reconnects and publishes a fresh snapshot.

## PubSub transport

- Catch events are forwarded as small `catchgame.event` messages.
- Snapshots are UTF-8 JSON encoded as base64 and split into chunks of 2,800 base64 characters.
- The relay sends at most one PubSub message per second.
- Viewer pages reconstruct a snapshot only after receiving all chunks with the same snapshot ID.

## Important implementation status

The display-only viewer and broadcaster relay pages are now in the extension branch. The Streamer.bot repository contains the C# source for the snapshot publisher and catch-event publisher.

The importable Streamer.bot package is being built and statically validated. End-to-end Twitch and Streamer.bot testing is still required. Do not replace the existing live Catch Game 1.1.8 setup until the replacement package has been tested.
