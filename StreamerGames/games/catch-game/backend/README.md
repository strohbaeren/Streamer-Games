# Catch Game Extension Backend (EBS)

This is the standalone backend for Catch Game. Streamer.bot is **not required**.

## What it currently handles

- Verifies Twitch Extension JWTs before accepting game requests.
- Uses Twitch's Extension Helper Helix JWT to resolve the signed-in viewer and the target of \`!catch @username\`.
- Keeps every channel's players, collections, catches, and activity feed in a separate persistent data partition.
- Processes catch chances, mutations, rarity, catcher progression, and daily trait rolls on the server.
- Returns channel leaderboard and recent activity data to the extension.

The standalone version does not have historical watchtime, follow tenure, subscription tenure, VIP history, or moderator tenure tracking. Those are not exposed by the Extension JWT or the basic Get Users lookup. The game therefore uses the progression information available to the standalone extension, with those additional bonuses left at their defaults until a future optional integration is added.

## Requirements

- Node.js 20 or newer
- The Extension Client ID from Twitch Extension Manager
- The active Twitch Extension Secret from Extension Manager (base64-encoded)
- A public HTTPS host for the backend when testing from Twitch
- Persistent disk storage for the JSON data file

## Run locally

PowerShell:

\`\`\`powershell
$env:TWITCH_EXTENSION_CLIENT_ID = "your-extension-client-id"
$env:TWITCH_EXTENSION_SECRET = "your-base64-extension-secret"
$env:EXTENSION_ALLOWED_ORIGINS = "https://your-extension-origin"
$env:CATCH_GAME_DATA_FILE = "C:\catch-game-data\players.json"
$env:PORT = "8080"
node StreamerGames/games/catch-game/backend/server.js
\`\`\`

Then open \`http://localhost:8080/health\`. The authenticated API routes are:

- \`GET /v1/session\` — verified Twitch session details.
- \`GET /v1/state\` — creates/loads the viewer profile and returns channel players, feed, and leaderboard.
- \`POST /v1/catch\` — accepts \`{"targetLogin":"username"}\`, resolves the target through Twitch Helix, and processes the catch.
- \`POST /v1/trait\` — performs the viewer's once-per-UTC-day trait roll.

All game routes require:
- \`Authorization: Bearer <Twitch Extension JWT>\`
- \`X-Twitch-Helix-Token: <helixToken from onAuthorized>\`

## Connect the extension to this backend

In \`StreamerGames/games/catch-game/index.html\`, find the \`CATCH_GAME_API_URL\` setting near the bottom and replace the empty string with your backend's public HTTPS URL, for example:

\`\`\`js
window.CATCH_GAME_API_URL = "https://your-catch-game-api.example";
\`\`\`

Do not include a trailing slash. The backend must be reachable over HTTPS from Twitch's extension iframe.

Set \`EXTENSION_ALLOWED_ORIGINS\` to the exact origin shown by the browser for the extension iframe. The server deliberately does not enable wildcard CORS. Add any separate local-testing origin explicitly.

## Security and persistence

- The extension secret is read only from the server environment; never put it in frontend JavaScript, Git, or a public hosting setting.
- The backend verifies the Twitch JWT signature, HS256 algorithm, expiry, issue time, extension audience, channel ID, role, and viewer identity.
- The Helix token is forwarded only to Twitch's Get Users endpoint by the backend; do not log it.
- Anonymous \`A-\` Twitch identifiers are rejected because they are not stable between sessions. Signed-in Twitch viewers can use the extension.
- Player records use Twitch numeric user IDs. Every channel's records and feed are isolated by channel ID.
- Store the data file outside the public web root on a host with persistent disk. The JSON adapter is for one backend process; do not run multiple replicas against the same file.
- Back up the data file regularly. Responses are marked \`no-store\`.

## Tests

From the repository root:

\`\`\`sh
npm test
\`\`\`

Twitch references:
- https://dev.twitch.tv/docs/extensions/frontend-api-usage/
- https://dev.twitch.tv/docs/extensions/building/
