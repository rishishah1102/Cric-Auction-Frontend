# Cric Auction Frontend

React app for running cricket auctions: email OTP sign-in, auction workspaces, real-time bidding, in-app video, and season points.

> **Status:** `refactor` branch, fresh rewrite. Folder skeleton only; no code yet. The previous version lives on `master`.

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
```

Install and run instructions will be added when the Vite app is set up.
