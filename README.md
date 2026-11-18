# Cric Auction Frontend

React app for running cricket auctions: email OTP sign-in, auction workspaces, real-time bidding, in-app video, and season points.

> **Status:** `refactor` branch, fresh rewrite. Vite scaffold in place. The previous version lives on `master`.

## Stack

- React with Vite, plain JavaScript
- Floodlights design: night stadium theme, LED scoreboard numbers, red leather ball brand mark

## Structure

```
src/
  app/                 router, providers, layout shells
  features/            one folder per area of the app
    auth/  profile/  lobby/  workspace/  players/  teams/  live/  season/
  components/
    ui/                buttons, pills, segmented controls, cards
    atmosphere/        sky, towers, beams, turf, red ball, effects canvas
  lib/                 api client, websocket client, livekit
  styles/              Floodlights design tokens
  assets/
public/
```

## Setup

```bash
cp .env.example .env   # fill in the values
npm install
npm run dev            # dev server
npm run build          # production build to dist/
npm run size           # gzip budget check (run after build)
npm run lint
```

Budgets (gzip, fonts excluded): entry chunk plus first-screen route <= 90 KB; any other route <= 150 KB.

## Hosting

Static build in `dist/`, deployable to Cloudflare Pages (recommended, free) or Netlify:

- Build command `npm run build`, output directory `dist`.
- `public/_redirects` sends every route to `index.html` (SPA fallback).
- `public/_headers` sets a Content-Security-Policy on all paths and immutable caching on `/assets/*` (hashed files). HTML keeps the host default (revalidated on every load), so a deploy is picked up immediately.
- Replace the placeholder API origin `https://api.example.com` in the CSP `connect-src` with the origin of `VITE_API_URL` before deploying.
- Set the `VITE_*` variables in the host's build environment.

## Live room and season notes

- `VITE_WS_URL` is the socket URL (for example `wss://api.example.com/ws`). The access token goes only in the first socket message, never in the URL.
- LiveKit loads on demand: the `livekit-client` chunk (about 205 KB gzip) is fetched only when someone presses Join call. Its URL comes from the media-token response, so `VITE_LIVEKIT_URL` stays unused.
- CSP at deploy: `connect-src` needs the API origin (`https://...`) and the socket origin (`wss://...`; the `wss:` scheme is already allowed), plus `https://*.livekit.cloud` for calls. Also set `CORS_ORIGINS` on the backend to the site origin, since the socket checks the origin too.
- Budgets: `npm run size` caps the entry at 90 KB gzip, every route at 150 KB, and the on-demand LiveKit chunk at 260 KB.
