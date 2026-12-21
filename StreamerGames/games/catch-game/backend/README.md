# Catch Game Extension Backend (EBS)

This is the server-side foundation for the Twitch Video Component.

## Requirements

- Node.js 20 or newer
- The Extension Client ID from Twitch Extension Manager
- The active Twitch Extension Secret from Extension Manager (base64-encoded)

## Run locally

PowerShell:

```powershell
$env:TWITCH_EXTENSION_CLIENT_ID = "your-extension-client-id"
$env:TWITCH_EXTENSION_SECRET = "your-base64-extension-secret"
$env:PORT = "8080"
node StreamerGames/games/catch-game/backend/server.js
```

Then open `http://localhost:8080/health`. The authenticated endpoint is
`GET /v1/session` with `Authorization: Bearer <Twitch Extension JWT>`.

Optional CORS allowlist:
`EXTENSION_ALLOWED_ORIGINS=https://your-extension-host.example`
(use a comma-separated list for multiple exact origins). When the list is empty,
requests without an Origin header are allowed for local server-to-server tests,
but browser cross-origin requests are not granted CORS access.

## Security and persistence

- The extension secret is read only from the server environment; never put it in
  frontend JavaScript, Git, or a public hosting setting.
- Every session request verifies the JWT signature, HS256 algorithm, expiry,
  issue time, extension audience, channel ID, role, and viewer identity.
- The persistent JSON store partitions players and recent activity by Twitch
  channel. It supports numeric Twitch user IDs and opaque viewer IDs.
- Store the data file outside the public web root on a host with persistent disk.
  The JSON adapter is for one backend process; do not run multiple replicas
  against the same file. Back up the file regularly.
- Responses are marked `no-store`.

Twitch reference: https://dev.twitch.tv/docs/extensions/building/
