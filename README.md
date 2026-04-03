# Spotify Auth Server

Small Node server for Spotify iOS SDK token swap and refresh.

## Endpoints

- `POST /api/token`
- `POST /api/refresh`
- `GET /health`

## Environment

Copy `.env.example` into your hosting provider's environment settings and fill in:

- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `SPOTIFY_REDIRECT_URI`
- `PORT`

Use the same redirect URI as the iOS app:

`sirmixalot://spotify-callback`

## Run locally

```bash
cd spotify-auth-server
PORT=3000 \
SPOTIFY_CLIENT_ID=... \
SPOTIFY_CLIENT_SECRET=... \
SPOTIFY_REDIRECT_URI=sirmixalot://spotify-callback \
npm start
```

## Deploy

Deploy this folder to a public host such as Render, Railway, Fly.io, or similar.

After deployment, set these values in the iOS app secrets plist:

- `SPOTIFY_TOKEN_SWAP_URL=https://your-host/api/token`
- `SPOTIFY_TOKEN_REFRESH_URL=https://your-host/api/refresh`

## Notes

- This prototype returns the raw Spotify `refresh_token` back to the app, which is acceptable for development but not ideal for production hardening.
- Never place the Spotify client secret in the iOS app.
