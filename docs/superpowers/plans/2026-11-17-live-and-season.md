# Live Room and Season Screens Implementation Plan (Plan 5 of 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The live auction room (WebSocket board, owner and auctioneer bidding, admin controls, walk-out and SOLD scenes, opt-in LiveKit call) and the fantasy season screens (rounds and fixtures, weekly XI, points table, admin points entry), built on the Plan 4 foundation against the Plan 2 and Plan 3 backends.

**Architecture:**
- `WorkspaceLayout` becomes a provider only (auction, role, team, `LiveProvider`). The header and tabs move to a pathless `WorkspaceChrome` layout route. The live room route sits outside it with route `handle: {chrome: 'none'}`, which `AppShell` reads through `useMatches()` to render full-bleed.
- `LiveProvider` is tiny. It dynamically imports `live-runtime.js` (socket, store, query-cache bridge) only when the auction is `live`/`paused` or the user is on the live route, so no other workspace route pays for live code.
- Live state lives in an external store read with `useSyncExternalStore` and narrow selectors (spec §11). Socket events also patch or invalidate the existing React Query keys, so hub, teams and players stay current during an auction.
- `livekit-client` is imported only when someone presses **Join call** (`import('../../lib/livekit.js')`).
- Season screens are plain React Query pages under `src/features/season/`, one shared `season-api.js` for keys and fetchers.

**Tech Stack:** Plan 4 stack (Vite, React 19, react-router 7, TanStack Query 5, plain CSS). New dependency: `livekit-client` 2.x (exact version pinned in `package.json`, loaded on demand only).

**Spec:** `/home/rishabh-shah/Documents/individual/Cricket-Auction-Backend/docs/superpowers/specs/2026-11-16-cric-auction-rewrite-design.md` (§4.2, §7.1–7.5, §11). Design reference `docs/design/floodlights-reference.html` screens 11–16 (default `:root` look only).

**Backend contracts (truth = implemented code where it differs from the plans):**
- Live: backend `docs/superpowers/plans/2026-11-16-live-room.md` (Plan 2), ledger `.superpowers/sdd/2026-11-16-live-room/progress.md`, code `internal/realtime/protocol.go`, `internal/modules/live/{engine,lifecycle,lots,bids}.go`.
- Season: backend `docs/superpowers/plans/2026-11-16-season.md` (Plan 3), ledger `.superpowers/sdd/2026-11-16-season/progress.md`, code `internal/modules/season/{model,routes}.go`.
- Frontend inputs: `.superpowers/sdd/2026-11-16-frontend-foundation/final-review-findings.md` ("Plan 5 notes") and that ledger's rulings.

## Global Constraints

- Everything in Plan 4's Global Constraints still applies: plain JS, no TypeScript; **no test files**; Conventional Commits with **no `Co-Authored-By` or any trailer**; 320–1920 px with no horizontal page scroll, tap targets ≥ 44 px, safe areas respected; animations only `transform`/`opacity`, paused when hidden, off under `prefers-reduced-motion`; no `dangerouslySetInnerHTML`.
- Verification per task: `npm run build && npm run size && npm run lint` clean, plus functional checks against the real backend (`go run ./cmd/server`, `APP_ENV=development`, `MAIL_PROVIDER=log`) and `node scripts/shots.mjs` screenshots at 320, 360, 768, 1024, 1280 and 1920 px saved under `.superpowers/plan5/task-N/`. Backend smoke tools drive the other participants: `go run scripts/smoke/wsclient/main.go -base ws://localhost:8080 < scenario` and the fixtures `scripts/smoke/live_fixture.sh` / `season_fixture.sh` (they export tokens and ids). A `session.json` for shots is `{"accessToken":"$TA","refreshToken":"","expiresAt":"<now+14 min ISO>"}`.
- Size budgets (`npm run size`): entry + Splash ≤ 90 KB gzip; every route ≤ 150 KB gzip including entry. `src/lib/livekit.js` (with `livekit-client`) is an on-demand chunk with its own cap of 260 KB (Task 5). Keep the always-on `LiveProvider` under 2 KB gzip.
- Money: every amount through `formatCr` → `₹1.25 Cr`. Activity `price` is display text: render `₹{price} Cr`, never parse it or do arithmetic on it. Bid arithmetic runs in integer hundredths (`toCents`) and sends a 2-decimal number.
- **No timers on lots.** No countdown, ring timer, "bidding opens in 3" or "next lot in 5" from screens 11–14. Only an admin closes a lot (Sold / Unsold). The walk-out intro never blocks bidding. Round lock countdowns on season screens are fine (they are deadlines, not bid timers).
- **All admins are equal.** Every admin control shows for every admin.
- **Never auto-resend an op.** Bids and admin ops are sent once. A timeout, socket drop or `INTERNAL` ack tells the user to check the board; the user decides. (Ruling: the `sold` dup check ignores `bidId`, so a replay after an undo would resell.)
- `sold` carries the `bidId` of `lot.top` **as the admin saw it when pressing**, read from the store at click time, never re-read at send or after an ack.
- The access token is sent only in the first WS message (`{"t":"auth","token"}`), never in a URL, never logged.
- LiveKit: everyone enters the room with no audio or video (0 call minutes). Anyone, viewers included, may press **Join call**. Video publishes at ≤ 360p / 15 fps. 5 minutes of hidden tab leaves the **call only** (socket stays), with a Rejoin button; the timer resets on return. Admins have Mute all and Lock mics.
- Hosting is Cloudflare Pages (`public/_headers`, `public/_redirects`). No Firebase.
- Env: `VITE_WS_URL` (e.g. `ws://localhost:8080/ws`) is the socket URL. The LiveKit URL comes from the media-token response; `VITE_LIVEKIT_URL` stays unused.

## Review Focus

1. **Sold pressed while a higher bid is in flight, double-click, or two admins at once:** the request carries the `bidId` on screen at press time; the button is busy until the ack; `CONFLICT` flashes the new top and asks for another press; `ok,dup` is treated as success with no second SOLD scene; nothing is resent after a drop. (Task 4)
2. **Network drop or server restart mid-lot** (1001 after `server.restarting`, 1006, Render cold start up to ~30 s): a "Reconnecting…" banner, backoff with jitter, a fresh snapshot replaces state (new `epoch`), pending ops reject as "result unknown, check the board", and the board never shows a stale top. A `seq` gap or a server `resync` event triggers `{"t":"resync"}`. (Task 2)
3. **Access token expired after a long idle tab** (WS checks the token only at connect): the socket refreshes proactively from `expiresAt` before each connect; a 4401 `TOKEN_EXPIRED` refreshes once and reconnects; a failed refresh ends at sign-in with `next` back to the room. (Tasks 1, 2)
4. **Owner on a 320–360 px phone with the call open:** the hold-to-bid button, current price and purse stay on screen above the video strip and the on-screen keyboard is never needed; backgrounding for 5 min leaves the call but bids still arrive on return. (Tasks 4, 5)
5. **XI save at the lock deadline or with a client clock that is off:** the server decides. `ROUND_LOCKED` switches the page to the locked view and offers the next round with the picks kept in state; `LINEUP_INVALID` fields light the matching meters. (Task 7)

---

## Tracks

```
Task 1 (shared infra)
   ├── Track A — live:   Task 2 → Task 3 → Task 4 → Task 5
   └── Track B — season: Task 6 → Task 7
                         Task 6 → Task 8 → Task 9
Task 10 (integration pass) after both tracks
```
- Track A owns `src/features/live/**`, `src/lib/ws.js`, `src/lib/livekit.js`, `scripts/check-size.mjs`, `package.json`.
- Track B owns `src/features/season/**`.
- Only Tasks 1 and 10 touch shared files (`src/app/**`, `src/features/workspace/**`, `src/features/lobby/Home.jsx`, `src/lib/api.js`, `scripts/shots.mjs`). Tracks can run in parallel worktrees with no file overlap; Tasks 7 and 8 can also run in parallel.
- Backend gating (check the backend ledgers before dispatch): Task 2 after live Plan 2 Task 6 is merged; Task 5 after live Tasks 7 and 8; Task 7 after season Task 4; Task 8 after season Task 5; Task 9 after season Tasks 6 and 7. Tasks 1, 3, 4 and 6 can start now.

## Assumptions on unfinished backend tasks (verify against code before each task)

| Backend task (status at writing) | Contract this plan assumes (from the plan text) |
|---|---|
| Live T6 (in progress) | `GET /auctions/:id/live` → `{data: Snapshot}` (same shape as WS snapshot, may lack `seq`/`epoch`); `teams.updated {teams}`; 4409 on member change |
| Live T7 (not started) | `POST /live/media-token {failedProject?}` → `{url, token, project, identity, expiresAt, micsLocked}`; 503 `MEDIA_UNAVAILABLE`; `POST /live/media/mute-all` → `{muted}`; `POST /live/media/mics {locked}`; `POST /live/media/project {project}`; events `media.state {project, micsLocked}`, `media.muted {by, count}`; snapshot `media.configured` |
| Live T8 (not started) | WS `{"t":"call","on":bool}` (no ack); `presence.inCall` and `people[].inCall`; `GET /live/media/usage` → `{month, limit, projects:[{name, configured, active, minutes, reachable}]}` |
| Season T4 (in progress) | `GET /rounds/:roundId/lineups` → `[{teamId, teamName, playerIds, carriedFrom, frozen, dropped, missing, valid, errors, hidden}]` (ids only, **no names**); `PUT /rounds/:roundId/lineups/:teamId {playerIds}`; 422 `LINEUP_INVALID` fields `playerIds|batters|bowlers|allrounders|keepers|overseas`; 409 `ROUND_LOCKED`; activity `lineup.saved {team, round, byAdmin}` |
| Season T5 (not started) | `PUT/GET /fixtures/:id/points`; `GET /standings` → `{teams:[{teamId,name,shortCode,color,logoUrl,rank,earned,benched,total,rounds:[…]}], rounds:[…], sync:{lastSyncAt,running}}`; `GET /standings/players?teamId=&limit=` → rows `{playerId,name,role,teamId,teamName,points,fixtures}`; activity `points.manual {fixture, count, changes}` |
| Season T6 (not started) | `POST /fixtures/:id/points/cricbuzz?apply=&refresh=&overwriteManual=` preview `{fixture, hash, changed, rows, unmatched, quota}`; `PUT /cricbuzz/mappings {mappings}` → `{reapplied}`; player `cricbuzzId`; activity `points.synced`, `points.corrected`, `cricbuzz.mapped` |
| Season T7 (not started) | `POST /season/sync` → `Report` or 202 `{running:true}`; `GET /season/status` → `{lastSyncAt, lastTrigger, lastReport, nextDueAt, running, usage}` |

If the merged code differs, follow the code and record the difference in the task report. Lineup names are resolved client-side (Task 7) because the lineups response carries ids only.

## File Structure

```
src/lib/api.js                         + freshAccessToken()
src/lib/ws.js                          live socket: handshake, backoff, close codes, acks
src/lib/livekit.js                     the only importer of livekit-client (on-demand chunk)
src/app/shells/useChrome.js            route handle → 'full' | 'none'
src/features/workspace/WorkspaceLayout.jsx   provider only (+ LiveProvider)
src/features/workspace/WorkspaceChrome.jsx   header + tabs (moved from WorkspaceLayout)
src/features/live/LiveProvider.jsx     always-on, lazy-starts the runtime
src/features/live/live-runtime.js      socket + store + query-cache bridge (dynamic chunk)
src/features/live/live-store.js        reducer + external store
src/features/live/live-context.js      LiveContext, useLive, useLiveActions, useLiveStatus
src/features/live/money.js             cents math, stepFor, bid chips
src/features/live/LiveRoom.jsx + live.css and board parts (Task 3), bid/admin parts (Task 4)
src/features/live/call/*               call dock, tiles, admin media, auto-leave (Task 5)
src/features/season/season-api.js      keys + fetchers for every season endpoint
src/features/season/FantasyOnly.jsx    gate for kind:fantasy
src/features/season/{Fixtures,XiPicker,PointsTable,…}.jsx + season.css
```

---

### Task 1: Shared infra — workspace split, full-bleed route, entry points, token freshness

**Files:**
- Create: `src/app/shells/useChrome.js`, `src/features/workspace/WorkspaceChrome.jsx`, `src/features/live/LiveProvider.jsx` (pass-through stub), `src/features/live/LiveRoom.jsx` (stub), `src/features/season/FantasyOnly.jsx`, `src/features/season/{Fixtures,XiPicker,PointsTable}.jsx` (stubs).
- Modify: `src/app/router.jsx`, `src/app/shells/AppShell.jsx`, `src/app/shells/DesktopShell.jsx`, `src/app/shells/shell.css`, `src/features/workspace/{WorkspaceLayout.jsx,workspace-context.js,Hub.jsx,workspace.css}`, `src/features/lobby/Home.jsx`, `src/lib/api.js`, `scripts/shots.mjs`.

**Interfaces:**
- Produces:
  - `api.js`: `export async function freshAccessToken(minValidityMs = 120_000) → Promise<string|null>`. No session → `null`. When `expiresAt` parses and expires within `minValidityMs` and a `refreshToken` exists → `await refresh()` (the existing single-flight; it signs out on fatal failure). Returns `getSession()?.accessToken ?? null`.
  - `useChrome() → 'full' | 'none'`: `'none'` when any `useMatches()` entry has `handle.chrome === 'none'`.
  - `useAuction()` context gains `teamId` (from the `/me/auctions` row, `null` if none) and `isFantasy` (`auction.kind === 'fantasy'`). Existing fields unchanged: `{auction, role, isAdmin, base}`.
  - `workspace-context.js`: `liveKey(id) = ['auctions', id, 'live']`, `seasonKey(id) = ['auctions', id, 'season']`.
  - Routes under `/a/:auctionId` (element `WorkspaceLayout`):
    - pathless `{ element: <WorkspaceChrome/> }` with the existing children plus `{ element: <FantasyOnly/>, children: [season, xi, points] }`
    - `{ path: 'live', handle: { chrome: 'none' }, element: <LiveRoom/> }` outside `WorkspaceChrome`
    - all new elements `React.lazy`
  - `LiveProvider` stub: `export default function LiveProvider({ children }) { return children }`. Task 2 replaces the body; `WorkspaceLayout` wraps its `<Outlet/>` in it and is not touched again by Track A.
  - Stubs (`LiveRoom`, `Fixtures`, `XiPicker`, `PointsTable`) render `EmptyState` titled with the screen name; each track replaces its own.
  - `FantasyOnly`: when `!isFantasy` → `EmptyState` "Season points are for fantasy auctions only." with a Hub link; else `<Outlet/>`.

**Decisions:**
- `WorkspaceLayout` keeps the data loading, error and loading states and the context; the header (`ws-head`) and tabs (`ws-tabs`) move verbatim into `WorkspaceChrome`, which renders its own `Suspense` + `Outlet`.
- Tabs: Hub, Players, Teams, Members, then **Live** (only when status is `live|paused`, with a red dot), then **XI**, **Points**, **Fixtures** (fantasy only). The tab strip scrolls horizontally inside its own box (`overflow-x: auto`, scroll-snap), never the page.
- `AppShell` with `useChrome() === 'none'`: no `Sky`, rail or dock; `<main className="bleed">` fills `100dvh` with safe-area padding. The command palette still works.
- `DesktopShell` rail inside an auction: Live (`${base}/live`) replaces the "soon" item; Points (`${base}/points`) shows only for fantasy, read from the cached auction via `useQuery({ queryKey: auctionKey(id), enabled: false })`. Rules stays "soon".
- `Hub`: the disabled "Go live" becomes a link **Open live room** for admins when status ≠ `completed`, and **Join live room** for everyone when `live|paused`. Add `ACTIVITY` labels:
  - `auction.live` "started the live auction"; `auction.paused` "paused bidding"; `auction.resumed` "resumed bidding"; `auction.ended` `d.auto ? 'closed the auction (no players left)' : 'ended the auction'`; `auction.unsold_round` "started the unsold round"
  - `lot.sold` `sold ${d.name} to ${d.team} for ₹${d.price} Cr`; `lot.unsold` `${d.name} went unsold`; `lot.sale_undone` `undid ${d.name}'s sale to ${d.team} (₹${d.price} Cr)`
  - `round.created|updated|deleted` `… round ${d.number} · ${d.name}`; `fixture.created|updated|deleted` `… fixture ${d.number} · ${d.title}`
  - `lineup.saved` `saved ${d.team}'s XI for round ${d.round}`; `points.manual` `entered points for ${d.fixture}`; `points.synced` `synced points for ${d.fixture}`; `points.corrected` `applied a scorecard correction to ${d.fixture}`; `cricbuzz.mapped` `mapped ${d.count} players to Cricbuzz`
- `Home` `LiveCard`: shown for `live` and `paused`; "Rejoin room" → `/a/:id/live`.
- `shots.mjs`: add routes `live`, `season`, `xi`, `points`, `points-players` (`?tab=players`), `points-enter` (`?tab=enter`) under `--aid`, plus `--wait-for <css selector>` so a shot waits for live content.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify:**
  - All Plan 4 routes behave as before: the 1024 px crossing doesn't remount pages, and the hub, players and teams screenshots at the 6 widths match the Plan 4 baseline (`.superpowers/task-10`).
  - `/a/$AID/live` renders full-bleed (no rail, dock or sky) and back navigation restores the chrome.
  - A local auction shows the fantasy-only state on `/season`, `/xi` and `/points`. The XI, Points and Fixtures tabs show only on fantasy auctions, and Live only while live or paused (flip the status with backend dbtool).
  - Set `expiresAt` 60 s ahead in `localStorage` and call `freshAccessToken()` from the console: exactly one `/auth/refresh` in the network panel. With 10 min ahead: none.
  - The hub activity feed renders a `lot.sold` entry from `live_sell.sh` as "sold <name> to <team> for ₹0.25 Cr".
  - `npm run size`: no route grew more than 1 KB.
- [ ] **Step 3: Commit** `feat: split workspace layout and add live and season entry points`

---

### Task 2 (Track A): Live socket, store and provider

**Files:**
- Create: `src/lib/ws.js`, `src/features/live/{live-runtime.js,live-store.js,live-context.js,money.js}`.
- Modify: `src/features/live/LiveProvider.jsx`.

**Interfaces:**
- Consumes: `freshAccessToken`, `refresh` (Task 1, `api.js`); `useAuction()`; `auctionKey`, `liveKey`, `hubKey`, `teamsKey`, `playersKey`, `MINE_KEY`; `useToast()`.
- Produces:
  - `ws.js`: `createLiveSocket({ url, auctionId, getToken, onMessage, onStatus }) → { request(msg, { timeoutMs = 8000 }) → Promise<{ ok: true, dup: boolean }>, fire(msg) → boolean, close(), retryNow() }`
    - `request` adds `ref: 'c' + n`, resolves on `{t:'ack', ok:true}` and rejects with `LiveOpError {code, message, fields}` on `ok:false`, with code `ACK_TIMEOUT` after `timeoutMs`, and with `UNKNOWN_RESULT` for every pending ref when the socket closes. It never resends.
    - `fire` sends without a ref (`react`, `call`, `resync`) and returns false when not open.
    - `onStatus({ state: 'connecting'|'open'|'reconnecting'|'stopped', code, reason, attempt, retryAt })`.
  - `export class LiveOpError extends Error { code; fields }` (in `ws.js`).
  - `live-store.js`: `createLiveStore() → { getState, subscribe, apply(msg), setConn(status), mark(kind, data) }` and a pure `reduce(state, msg)`. State: `{ conn, epoch, seq, auction, lot, lastClosed, teams, teamOrder, me, presence, media, reactions, scene }`. `teams` is a map by id; `scene` is `{ kind: 'walkout'|'sold'|'unsold'|null, key, data }`.
  - `live-context.js`: `LiveContext`; `useLive(selector) → any` (via `useSyncExternalStore`; selectors return primitives or stable references); `useLiveActions() → { bid(amountCr, teamId?), admin(op, args), react(emoji), call(on), resync() }` (each returns the `request`/`fire` result); `useLiveReady() → boolean`.
  - `money.js`: `toCents(n) → int`, `fromCents(c) → number`, `stepFor(increments, topCents) → cents` (first band with `upTo == 0 || top < upTo`, strict, matching backend `StepFor`), `bidChips({ nextMin, increments, maxBid }) → number[]` (`nextMin`, `+1`, `+2` and `+5` steps, each step from `stepFor` at the running amount, kept only when ≤ `maxBid`).
  - `live-runtime.js` (default export, dynamic chunk): `startLive({ auctionId, qc, toast }) → { store, actions, stop() }`.

**Decisions:**
- Handshake: on open, send `{t:'auth', token: await getToken()}` then `{t:'join', auctionId}`. `getToken` = `freshAccessToken(120_000)`. The state stays `connecting` until the first `snapshot`.
- Close codes:

  | Code | Action |
  |---|---|
  | 1000 | our own close: stop |
  | 1001 (after `server.restarting`) | banner "Server restarting…"; reconnect with backoff |
  | 1006, 1011, 4408, 4429 | reconnect with backoff |
  | 4401 | `await refresh()` once, then reconnect at once. A second 4401 within 30 s, or a refresh failure → `stopped` (sign-out already redirects) |
  | 4404 | `stopped`; invalidate `MINE_KEY`; the room shows `ErrorState` `NOT_FOUND` |
  | 4409 | invalidate `MINE_KEY` and `auctionKey`; toast "Your role changed."; reconnect at once |
  | 4400, 1009 | log once; reconnect; a second within 30 s → `stopped` with Retry (client bug, don't loop) |
  | 4503 | reason `server shutting down` → as 1001; otherwise banner "The room is full right now." and backoff from 5 s |

- Backoff: 0.5, 1, 2, 4, 8, then 15 s cap, ±30% jitter. `online` and `visibilitychange → visible` call `retryNow()`. No retries while `navigator.onLine === false`.
- Ordering: the snapshot sets `epoch` and `seq`. An event with a different `epoch`, or `seq !== state.seq + 1`, is dropped and triggers `fire({t:'resync'})` once until the next snapshot. Events with `seq <= state.seq` are ignored. The server's `resync` event triggers the same `fire({t:'resync'})`.
- Reducer (event → state):
  - `snapshot` → replace everything except `reactions`
  - `presence` → `presence`; `react` → push to `reactions` (keep the last 12, each with a local id)
  - `auction.live` → status `live`; `lot.paused` → status `paused` and `pausedAt`; `lot.resumed` → status `live`, `pausedAt: null`
  - `lot.opened` → `lot`, `teams`; `scene: walkout`
  - `bid` → `lot.top`, `lot.nextMin`, prepend `bid` to `lot.bids` (max 20)
  - `bid.undone` → remove that bid, set `top` and `nextMin`
  - `lot.sold` → `lot: null`, `lastClosed` from the event (`status: 'sold'`), replace `teams[team.id]`, `auction.counts`; `scene: sold`
  - `lot.unsold` → `lot: null`, `lastClosed` (`status: 'unsold'`, `teamId: null`), `counts`; `scene: unsold`
  - `lot.skipped` → `lot: null`
  - `sale.undone` → `lot`, replace team, `counts`, `lastClosed: null`
  - `round.unsold` → `auction.round = 'unsold'`, `counts.unsold = max(0, unsold − count)`
  - `auction.ended` → status `completed`, `lot: null`
  - `teams.updated` → `teams`; `media.state` → `media.project`, `media.micsLocked`; `media.muted` → `mark('muted', data)`
  - `server.restarting` → `conn.reason = 'restarting'`; unknown types → ignored
- Query-cache bridge (in `live-runtime.js`):
  - on snapshot and status events → `setQueryData(auctionKey)` merging `status` and `counts`, and the matching `MINE_KEY` row's `status`
  - on `lot.sold`, `lot.unsold`, `sale.undone`, `teams.updated` and `auction.*` → invalidate `teamsKey`, `playersKey` and `hubKey`, debounced 1.5 s (trailing)
  - the live store is the source of truth for the room. `liveKey` (REST seed) uses `staleTime: Infinity` and `refetchOnWindowFocus: false`.
- REST seed: before the WS snapshot arrives, `GET /auctions/:id/live` fills the store (display only, `epoch: null`). Skip it silently on any error.
- `LiveProvider`: `want = ['live','paused'].includes(auction.status) || onLiveRoute` (`useMatch('/a/:auctionId/live')`). When `want` turns true it runs `import('./live-runtime.js').then(m => m.default(...))`; it stops when `want` turns false, on unmount, or when `auctionId` changes. A hidden tab keeps the socket.
- DEV only: `window.__cricLive = { store, actions }`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** (backend running; `source scripts/smoke/live_fixture.sh` in the backend repo; browser signed in as A via a session file; checks run in the console or over CDP):
  - Opening `/a/$AID` (draft) opens no socket; `/a/$AID/live` opens one: the network panel shows a `/ws` with no token in the URL; the first frame is `auth`, then `join`; `__cricLive.store.getState().me.canAdmin === true`.
  - With wsclient as A2: `goLive`, `next`, O1 bid 0.20, O2 bid 0.25 → the store shows status `live`, `lot.top.amount === 0.25`, `nextMin === 0.30`, 2 bids. The workspace tabs show Live without a reload (query-cache bridge).
  - `kill -TERM` the server → `conn.reason === 'restarting'` then `reconnecting`. Restart → state `open`, new `epoch`, same lot and top.
  - `kill -9` plus a 30 s pause → backoff (check `attempt` and `retryAt`), then recovery.
  - DEV-only `__cricLive.store.mark('seqGap')` raises the stored `seq` by 2 → the next event triggers exactly one `resync` frame, and the following snapshot clears the gap.
  - `__cricLive.actions.admin('pause')` then kill the server before the ack arrives (wsclient `sleep`) → rejects `UNKNOWN_RESULT`; nothing is resent after the reconnect (frames panel).
  - PATCH A2's role to viewer via REST while A2 is in a second profile → A2 gets 4409, the toast, then `me.canAdmin === false`. Remove V from the auction → V's tab shows `stopped` with code 4404.
  - Put an expired token (wsclient `-mint-expired`) plus a valid refresh token in `cric.session` with `expiresAt` in the past → a single `/auth/refresh`, then connect. Same with `expiresAt` in the future but the server answering 4401 → one refresh, one reconnect.
  - Switching to another workspace or back to `/home` closes the socket (Network panel: closed 1000).
  - `npm run size`: the `LiveProvider` change adds < 2 KB to workspace routes; `live-runtime` is its own chunk.
- [ ] **Step 3: Commit** `feat: add live socket, room store and live provider`

---

### Task 3 (Track A): Live room board, walk-out and SOLD scenes

**Files:**
- Create: `src/features/live/{live.css,slots.js,TopBar.jsx,Stage.jsx,BidLadder.jsx,Paddles.jsx,Reactions.jsx,WalkOut.jsx,SoldScene.jsx,ConnBanner.jsx,PreLive.jsx,RoomSummary.jsx}`.
- Modify: `src/features/live/LiveRoom.jsx`.

**Interfaces:**
- Consumes: `useLive`, `useLiveActions().react`, `useLiveReady` (Task 2); `Crest`, `Jersey`, `Money`, `Avatar`, `Pill`, `ErrorState`, atmosphere `Sky`, `Towers`, `Turf`, lazy `FxCanvas`.
- Produces: `LiveRoom` layout with named slots that Task 4 fills: `<LiveRoom>` renders `<BidSlot/>` and `<AdminSlot/>` from `./slots.js` (`export const BidSlot = () => null`, `export const AdminSlot = () => null`). Task 4 replaces only `slots.js`.

**Decisions:**
- Layouts:
  - **≥ 1024 px** (screen 11): CSS grid. Top bar across. Bid ladder on the left (220 px). Stage in the centre. Right column 300 px for call tiles (Task 5) and `AdminSlot`. Team paddles along the bottom; the leader lifts with `translateY(-8px)`.
  - **≥ 1600 px (TV):** type scales with `clamp()`, and the price LED is at least 12 vw.
  - **< 1024 px:** stacked. Compact top bar; stage (jersey, name, meta, LED price, leader line); `BidSlot` pinned to the bottom with safe-area padding; ladder and paddles in a `Segmented` (Bids / Teams) below the stage. Admins get `AdminSlot` as a bottom sheet toggle.
- `TopBar`: back to hub, status pill (`Live`, `Paused`, `Unsold round`), "Lot N", "sold · unsold · left" counts, watching = `admins + owners + viewers`. The name ellipsizes.
- `Stage`: player card fields (number, name, role, country, overseas badge, batting/bowling style, set, base price, stats matches/runs/SR/wickets, photo via `imgUrl` 2× with width and height). LED price `Money` of `top.amount`, else the base price with "Opening bid · base price". Leader line "`<Team>` lead" in the team colour. Only the price, the leader and the ladder subscribe to `lot.top`/`lot.bids` (narrow selectors).
- `BidLadder`: the newest 20 bids (crest, team, amount, "auctioneer" tag when `source === 'auctioneer'`); a new row enters with a transform slide; `content-visibility: auto`.
- `Paddles`: each team shows crest, short code, `purse.left`, `squad.count/squadMax`, `maxBid` ("can bid ₹x Cr"). Scrolls horizontally inside its own container when the teams don't fit. A team with `maxBid < lot.nextMin` or a full squad is dimmed.
- `Reactions`: the 6 allowed emoji `🔥 👏 😮 😂 💸 🏏` as buttons; client throttle 500 ms; incoming reactions float up (transform/opacity, 2.4 s, at most 12 nodes). Hidden under reduced motion except for a static counter.
- `WalkOut`: plays on `scene.kind === 'walkout'` only (not on snapshot or reconnect). Spotlight drop, jersey rise, name typed on the LED board, stats count up; 1.6 s total, `pointer-events: none`, **no countdown**, bidding is never blocked.
- `SoldScene`: on `sold`: LED "SOLD", crest drop, "<player> goes to <team>", price, a toast-like line "`<Team>` squad n/max · ₹x Cr left", fireworks via lazy `FxCanvas` (only on the first scene of that key). On `unsold`: "UNSOLD" board, no fireworks. Auto-hides after 3 s or on the next `lot.opened`; `pointer-events: none` so admin controls stay usable. No "next lot in" counter.
- `ConnBanner`: `connecting` (skeleton stage), `reconnecting` ("Reconnecting… attempt n", Retry now), `stopped` (ErrorState with Retry → `retryNow`), "Server restarting…", "Room is full". Inputs in `BidSlot`/`AdminSlot` disable while not `open`.
- `PreLive` (status `draft|ready`): "Waiting for the auctioneer" plus team purses; admins see `AdminSlot` (Go live lives there).
- `RoomSummary` (status `completed`): final table per team (spent, left, squad), totals, links to Teams, and to XI and Points when fantasy.
- Paused: a "Bidding paused" scrim over the price; the board stays readable.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** (fixture auction; the browser as V, a second profile as O1; wsclient drives A):
  - Shots at 6 widths plus 740×360 landscape for: pre-live, lot open with 0 and 5 bids, paused, SOLD scene (shot taken 500 ms after the event), UNSOLD, reconnecting, completed. No horizontal page overflow; with 10 teams the paddles scroll inside their row.
  - A 60-character player name and team name ellipsize on the stage, the ladder and the paddles.
  - React DevTools profiler: a new `bid` re-renders only the price, leader, ladder and paddles, not the stage card.
  - The walk-out plays on `next`, not on a page reload; under reduced motion no animation runs and the content is static.
  - Hidden tab: the FxCanvas loop stops (DEV counter).
  - `npm run size`: `src/features/live/LiveRoom.jsx` route ≤ 150 KB.
- [ ] **Step 3: Commit** `feat: add live room board, walk-out and sold scenes`

---

### Task 4 (Track A): Owner bidding, auctioneer bids and admin controls

**Files:**
- Create: `src/features/live/{OwnerBid.jsx,AuctioneerBid.jsx,AdminConsole.jsx,PickPlayerSheet.jsx,ConfirmSheet.jsx,op-errors.js}`.
- Modify: `src/features/live/slots.js`, `src/features/live/live.css`.

**Interfaces:**
- Consumes: `useLive`, `useLiveActions` (Task 2), `bidChips`, `toCents` (Task 2), slots (Task 3), `Button hold`, `Sheet`, `Segmented`, `useToast`.
- Produces: `slots.js` exports `BidSlot` (OwnerBid for `me.canBid && me.role === 'owner'`, AuctioneerBid for admins when `rules.bidMode ∈ {auctioneer, both}`, else null) and `AdminSlot` (AdminConsole when `me.canAdmin`). `op-errors.js`: `opMessage(err: LiveOpError, op) → { tone, title, body }`.

**Decisions:**
- **OwnerBid** (screen 12): player strip; "Current bid" ring with the price and leader (no seconds); my purse left, squad n/max, overseas n/max, my `maxBid`; increment chips from `bidChips({ nextMin: lot.nextMin, increments: rules.increments, maxBid: myTeam.maxBid })` with the first selected by default. If the selected chip falls below `nextMin` after a new bid, the selection moves to the first chip.
  - A big `Button hold` (300 ms) "Raise to ₹x Cr". Disabled when I'm top ("You're top bidder"), when paused, when the socket isn't open, when the squad is full, or when `nextMin > maxBid` ("Out of purse for this lot (max ₹x Cr)").
  - `pending` state until the ack. On reject → `opMessage` inline under the button for 4 s; no resend.
  - Win state: when a `sold` scene's `teamId === me.teamId` → "Won!" panel.
- **AuctioneerBid** (admin): a team grid (crest, short code, `maxBid`) plus an amount `Stepper` starting at `nextMin` with the step from `stepFor`. Tapping a team sends `bid {lotId, amount, teamId}`. Teams that can't afford it or are full are disabled, and the current top team is disabled.
- **AdminConsole** by state:

  | State | Controls |
  |---|---|
  | `draft`/`ready` | **Go live** |
  | `live`, no lot | **Next player**, **Random**, **Pick player…**, **Undo last sale** (when `lastClosed.status === 'sold'`), **Unsold round**, **Pause**, **End auction** |
  | `live`, lot open | **Sold** (top present), **Unsold** (no bids), **Undo bid** (bids), **Skip** (no bids), **Pause** |
  | `paused` | **Resume**, plus Sold, Unsold, Undo bid and Undo last sale as above; Next, Random and Pick are hidden |
  | `completed` | none |

  The server is the authority: buttons are hints, and every rejection shows `opMessage`.
- Payloads: `goLive|pause|resume|random|unsoldRound|end|skip` → `{op}`; `next` → `{op, playerId?}`; `undo` → `{op, lotId}`; `sold` → `{op, lotId, bidId}` where both are read from the store **at press time**; `unsold` → `{op, lotId}`; `undoSale` → `{op, lotId: lastClosed.lotId}`.
- Each control is busy from press to ack. A second press while busy is ignored. Different controls stay independent.
- `ConfirmSheet` for **End auction**, **Undo last sale** and **Unsold round** only. Sold is one press (a dup is harmless; undo exists).
- **PickPlayerSheet**: search `GET /players?q=&status=upcoming` and `status=unsold` (two small queries, limit 20) → `next {playerId}`.
- `op-errors.js` mapping (default: server `message`, tone warn):
  - `CONFLICT` on `sold` → "A new bid just came in." plus the current top from the store; the Sold button pulses once
  - `CONFLICT` on `goLive` → by store status: `paused` → "Auction is paused. Press Resume."; `completed` → "This auction has ended."
  - `NOT_READY`, `NO_PLAYERS`, `BID_TOO_LOW`, `PURSE_EXCEEDED`, `SQUAD_FULL`, `OVERSEAS_LIMIT`, `LOT_CLOSED`, `ALREADY_TOP`, `AUCTION_PAUSED`, `NOT_LIVE`, `LOT_OPEN`, `NO_BIDS`, `FORBIDDEN`, `BUSY` → server message
  - `INTERNAL`, `ACK_TIMEOUT`, `UNKNOWN_RESULT` → "We couldn't confirm that. Check the board before trying again." (tone error; never retried)
  - `ok:true, dup:true` → treated as success, with no toast and no scene.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** (A in the browser; O1 in a second profile at 360 px with device emulation; wsclient as A2 and O2):
  - The whole flow from the browser: Go live (on a 1-team auction → `NOT_READY` message), Next, O1 holds to bid 0.20, a quick tap does nothing, O2 (wsclient) 0.25, O1's chips move up, Sold → SOLD scene for everyone, Undo last sale → lot reopens, Sold again, Unsold on a no-bid lot, Skip, Pick player, Pause → O1's button disabled, Resume, Unsold round, End (confirm).
  - Sold race: run wsclient `race O2 {bid next amount}` while A presses Sold, 3 times. Each time the browser shows either SOLD at the price seen, or the `CONFLICT` message and new top, then a second Sold succeeds. The network frames show exactly one `sold` frame per press.
  - Double-click Sold and Sold from A2 (wsclient) at once → one SOLD scene; purse moved once (`GET /teams`).
  - Kill the server between Sold press and ack → the "couldn't confirm" message; after the reconnect no `sold` frame is resent and the board shows the real outcome.
  - goLive while paused (dbtool) → "Auction is paused. Press Resume."
  - Auctioneer mode (second fixture auction with `bidMode: auctioneer`): O1 sees no bid panel; A bids for T2 by team tap.
  - Phone shots of OwnerBid at 320, 360 and 740×360: hold button, price and purse all visible without scrolling; tap targets ≥ 44 px.
- [ ] **Step 3: Commit** `feat: add owner bidding, auctioneer bids and admin controls`

---

### Task 5 (Track A): On-demand LiveKit call, mute-all and auto-leave

**Files:**
- Create: `src/lib/livekit.js`, `src/features/live/call/{CallDock.jsx,VideoTiles.jsx,CallAdmin.jsx,useCall.js,useAutoLeave.js,media-api.js,call.css}`.
- Modify: `src/features/live/LiveRoom.jsx` (mount `CallDock`, `VideoTiles` and, for admins, `CallAdmin`), `scripts/check-size.mjs`, `package.json`, `package-lock.json`.

**Interfaces:**
- Consumes: `useLive` (`media`, `presence`, `me`), `useLiveActions().call` (Task 2); `api`.
- Produces:
  - `lib/livekit.js` (the only static importer of `livekit-client`): `connectCall({ url, token, onChange }) → Promise<CallHandle>`. `CallHandle = { setMic(on) → Promise, setCam(on) → Promise, leave() → Promise, room }`. `Room` options: `adaptiveStream: true`, `dynacast: true`, camera capture 640×360 at 15 fps, publish `maxBitrate` 450_000 and `maxFramerate` 15, simulcast off. Joins with mic and camera **off**.
  - `media-api.js`: `getMediaToken(auctionId, failedProject?)`, `muteAll(auctionId)`, `setMicsLocked(auctionId, locked)`, `setProject(auctionId, project)`, `getUsage(auctionId)`.
  - `useCall() → { state: 'idle'|'joining'|'in'|'left-hidden'|'error', mic, cam, micAllowed, join(), leave(), toggleMic(), toggleCam(), participants, speaking }`.
  - `useAutoLeave(active, onLeave, ms = 300_000)`.

**Decisions:**
- `join()`:
  1. `getMediaToken`
  2. `await import('../../../lib/livekit.js')`
  3. `connectCall`; if connect throws and the token's `project === 'primary'` → request again with `failedProject: 'primary'` and connect once more to the returned url
  4. on success `call(true)` over the WS
- `leave()` → `handle.leave()` then `call(false)`. Leaving the page, closing the socket or `pagehide` also leaves.
- `media.state` with a new `project` while in the call → leave and re-join on the new project (one attempt). `micsLocked: true` → mic off and the toggle disabled with "Mics locked by an admin" (the server permission is the real lock). `media.muted` → toast "An admin muted everyone." and local mic state off.
- 503 `MEDIA_UNAVAILABLE` or `snapshot.media.configured === false` → the Join button is replaced by "Calls aren't available right now"; bidding unaffected.
- Auto-leave: hidden ≥ 5 min while `in` → `leave()`, state `left-hidden`, a banner "You left the call after 5 minutes away" with **Rejoin**. Returning before 5 min cancels the timer.
- `CallDock`: Join call / Leave, mic, camera, "n in call" (`presence.inCall`). Phone: a slim strip above the room header; tiles become a horizontal strip of at most 4 with "+n".
- `VideoTiles`: attaches tracks to `<video>`; a speaking ring via `ActiveSpeakersChanged`; avatar initials when the camera is off; hidden entirely when nobody is in the call.
- `CallAdmin`: **Mute all**, **Lock mics** toggle, project indicator with "Switch to primary/fallback" (only when both are configured), usage "x / limit min this month" per project from `getUsage` (fetched when the panel opens; manual refresh).
- `check-size.mjs`: an `ON_DEMAND` map `{ 'src/lib/livekit.js': 260 }`. Such chunks are reported in their own row as "on demand" against their own cap (entry + closure) and skipped from the 150 KB route check.
- `public/_headers` already allows `wss:` and `https://*.livekit.cloud`; leave it, and add a README deploy note only if the fallback project uses another domain.

- [ ] **Step 1:** Implement (`npm i livekit-client@2`, then pin the exact installed version without `^`).
- [ ] **Step 2: Verify** (real LiveKit keys in the backend `.env`; A and V in two profiles):
  - Opening the room downloads no livekit chunk (network panel). Join call → the chunk loads, the WS sends `call on:true`, presence `inCall` = 1. Mic toggle → the speaking ring appears on the other profile.
  - V joins with the camera on → the tile shows on A; `chrome://webrtc-internals` shows ≤ 360p and ≤ 15 fps.
  - A presses Mute all → V's mic is muted, with the toast. Lock mics → V can't unmute; unlock restores it.
  - Hidden tab: V's tab hidden for 5 min (or a DEV override `?autoLeaveMs=10000`) → V leaves the call and `inCall` drops while V's socket stays open (bids still arrive). Rejoin works. Returning at 4 min keeps the call.
  - Backend with `LIVEKIT_URL` empty → "Calls aren't available right now"; bidding still works.
  - With `_2` keys and the primary URL broken → join falls back; everyone gets `media.state` and re-joins on fallback.
  - The usage panel shows minutes after 2 minutes in the call (Plan 2 Task 8 meter).
  - `npm run size`: LiveRoom route ≤ 150 KB; `src/lib/livekit.js` reported on demand ≤ 260 KB.
- [ ] **Step 3: Commit** `feat: add on-demand livekit call with mute-all and auto-leave`

---

### Task 6 (Track B): Season API layer, rounds and fixtures

**Files:**
- Create: `src/features/season/{season-api.js,season.css,RoundSheet.jsx,FixtureSheet.jsx,MatchPicker.jsx,season-format.js}`.
- Modify: `src/features/season/Fixtures.jsx`.

**Interfaces:**
- Consumes: `useAuction()` (`isAdmin`, `isFantasy`, `teamId`), `seasonKey` (Task 1), `api`, `serverErrors`, `Sheet`, `Field`, `Segmented`, `Countdown`, `formatDate`, `formatTime`, `toLocalInput`.
- Produces (`season-api.js`). Keys are all under `seasonKey(id)`: `roundsKey(id)`, `fixturesKey(id, roundId = 'all')`, `lineupsKey(id, roundId)`, `standingsKey(id)`, `playerStandingsKey(id, teamId = 'all')`, `fixturePointsKey(id, fixtureId)`, `seasonStatusKey(id)`, `cbMatchesKey(id, q)`, `cbUsageKey(id)`.

  | Function | Request |
  |---|---|
  | `listRounds(id)` | `GET /auctions/:id/rounds` |
  | `createRound(id, {name, locksAt})` | `POST /rounds` |
  | `updateRound(id, roundId, patch)` | `PATCH /rounds/:roundId` |
  | `deleteRound(id, roundId)` | `DELETE /rounds/:roundId` |
  | `listFixtures(id, roundId?)` | `GET /fixtures?roundId=` |
  | `createFixture`, `updateFixture`, `deleteFixture` | `POST`, `PATCH`, `DELETE /fixtures[/:fixtureId]` |
  | `getLineups(id, roundId)`, `saveLineup(id, roundId, teamId, playerIds)` | `GET /rounds/:roundId/lineups`, `PUT …/lineups/:teamId` |
  | `getStandings(id)`, `getPlayerStandings(id, {teamId, limit})` | `GET /standings`, `GET /standings/players` |
  | `getFixturePoints(id, fixtureId)`, `putFixturePoints(id, fixtureId, rows)` | `GET`, `PUT /fixtures/:fixtureId/points` |
  | `cricbuzzPoints(id, fixtureId, {apply, refresh, overwriteManual})` | `POST /fixtures/:fixtureId/points/cricbuzz` |
  | `putMappings(id, mappings)` | `PUT /cricbuzz/mappings` |
  | `syncNow(id)`, `getSeasonStatus(id)` | `POST /season/sync`, `GET /season/status` |
  | `getCbMatches(id, {q, refresh})`, `getCbUsage(id)` | `GET /cricbuzz/matches`, `GET /cricbuzz/usage` |

  `invalidateSeason(qc, id)` invalidates `seasonKey(id)`.
- `season-format.js`: `ROUND_STATUS = { open: ['Open','ok'], locked: ['Locked','warn'], scored: ['Scored','muted'] }`; `lockLabel(locksAt) → 'Locks Sat 23:59'`; `nextOpenRound(rounds) → round|null` (first by number with derived `status === 'open'`).

**Decisions:**
- **Fixtures** page (`/a/:id/season`): rounds as cards in number order. Each card: "Round N · name", status pill, lock time, and a `Countdown` while open. Below, the fixtures: number, title (ellipsis), `formatDate · formatTime`, teams `A v B`, status pill (`scheduled`/`scored`), source pill (`cricbuzz|manual|mixed`), `syncNote` in small text. The round with the next lock is expanded; the others collapse.
- A fixture row links to `points?fixture=<id>` (Task 8 renders the fixture points sheet there).
- Admin:
  - "+ Round" → `RoundSheet` (name ≤ 40, `datetime-local` → ISO). Errors `fields.locksAt` inline; `CONFLICT` (frozen) in the banner.
  - Edit and delete per round; `CONFLICT` "has fixtures or lineups" shown in the sheet.
  - "+ Fixture" → `FixtureSheet` (round select, title ≤ 80, starts at, optional Cricbuzz match via `MatchPicker`, teams 2 short codes). `fields.startsAt` "Starts before round N locks"; `ALREADY_EXISTS` on a duplicate match.
- `MatchPicker`: search box (debounced 300 ms → `q`), list from `getCbMatches` (series, `team1.short v team2.short`, state, date). "Refresh" passes `refresh: true` and shows `cbUsage` "calls / quota this month". Picking fills title (`desc` or `A v B`), `startsAt` and teams. `NOT_CONFIGURED` and `QUOTA_EXHAUSTED` show their messages and keep manual entry possible.
- Every season mutation: `meta: { silent: true }` with inline errors, then `invalidateSeason`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** (backend `season_fixture.sh` in fixture mode with `CRICBUZZ_FIXTURE_DIR`):
  - As A: create R1–R3; R4 with an earlier lock → inline `locksAt` error. Add F1 from the match picker (M1) and F2 by hand; a duplicate M1 → message; F3 starting before its round lock → inline error. Edit and delete work; deleting a round with fixtures shows the message.
  - As V: read-only, no admin buttons. On the local auction: the fantasy-only state.
  - The match picker shows usage, and "Refresh" increments it by one.
  - Shots at 6 widths: rounds with long names, empty state, sheets.
- [ ] **Step 3: Commit** `feat: add season rounds and fixtures`

---

### Task 7 (Track B): Weekly playing XI picker

**Files:**
- Create: `src/features/season/{Ground.jsx,XiMeters.jsx,xi-rules.js,useSquad.js,LineupsList.jsx}`.
- Modify: `src/features/season/XiPicker.jsx`, `src/features/season/season.css`.

**Interfaces:**
- Consumes: `listRounds`, `getLineups`, `saveLineup`, `lineupsKey`, `roundsKey`, `nextOpenRound`, `lockLabel` (Task 6); `useAuction()` (`teamId`, `isAdmin`); `useTeams` (`features/teams/useTeams.js`); `Jersey`, `Segmented`, `Button`.
- Produces:
  - `xi-rules.js`: `XI_RULES = { size: 11, batter: 2, bowler: 3, allrounder: 1, keeper: 1, overseasMax: 4 }` and `checkXI(ids, squadById) → { ok, meters: { count, batters, bowlers, allrounders, keepers, overseas }, errors: { [key]: message } }`. The keys and messages match the server's `LINEUP_INVALID` fields: `playerIds`, `batters`, `bowlers`, `allrounders`, `keepers`, `overseas`.
  - `useSquad(auctionId, teamId) → { byId: Map, list, isPending }`: `GET /players?teamId=&limit=100`.
  - `usePlayerNames(auctionId, ids) → Map<id, {name, role, overseas}>`: squad first, then `GET /players/:id` (via `useQueries`) for ids not in it (released or dropped players).

**Decisions:**
- Route `/a/:id/xi?round=<roundId>&team=<teamId>`. Defaults: round = `nextOpenRound`, else the latest; team = mine for owners; admins pick any team from a select; viewers see `LineupsList` only.
- Editable when the caller is that team's owner and the round is `open`, or is an admin (any round; on a locked round the server validates against the frozen squad: show "Editing a locked round: changes recompute points").
- `Ground` (screen 15): an oval with 11 slots laid out by role (keeper, batters, all-rounders, bowlers). The bench lists the rest of the squad. Tap moves a player between XI and bench (or drag on pointer devices); each slot shows `Jersey` with number and name, plus an overseas badge.
- `XiMeters`: count n/11, BAT ≥2, BOWL ≥3, AR ≥1, WK ≥1, OS ≤4. Each turns green when met and red when broken. Save is disabled until `checkXI.ok`: "Save XI · n/11".
- Banners: `carriedFrom` > 0 → "Carried from round N; save to confirm"; `missing` → "`<names>` left your squad; pick replacements"; `frozen` with `dropped` → "Dropped at lock: …". Pill `lockLabel(round.locksAt)` with `Countdown` while open.
- Save is optimistic: `setQueryData(lineupsKey)` with the new ids, rollback on error. 422 `LINEUP_INVALID` → `fieldsFlat()` drives the meter errors. 409 `ROUND_LOCKED` → show the server message, refetch rounds and lineups, keep the local picks, and offer "Use these for round N+1" (switches `?round=` and keeps the picks).
- `LineupsList`: a card per team (crest, name, valid or invalid pill, players by role). `hidden` → "Hidden until round locks".
- Picks survive an accidental reload: a per-viewer draft in `sessionStorage` `cric.xi.<auctionId>.<roundId>.<teamId>` (try/catch), cleared on a successful save.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** (season fixture; O1, O2, A, V):
  - O1: pick 10 → Save disabled, the count meter shows 10/11. Pick 5 overseas → the OS meter is red. A valid XI → saved; reload → it persists.
  - Send a deliberately invalid XI with DevTools (edit the request) → the server's 422 lights the same meters.
  - O2 sees T1 "Hidden until round locks"; A sees T1's XI.
  - R1 locking at now+60 s (dbtool): save at −5 s works; after the lock O1 sees the locked view, and a save attempt → `ROUND_LOCKED` handling, "Use these for round 2" works.
  - Carry-forward banner on R2; release a T1 XI player via REST → the "left your squad" banner with the name resolved.
  - Shots at 6 widths: ground with 11, bench, meters, locked view, rivals list.
- [ ] **Step 3: Commit** `feat: add weekly playing xi picker`

---

### Task 8 (Track B): Points table, player standings, fixture points

**Files:**
- Create: `src/features/season/{TeamsBoard.jsx,PlayersBoard.jsx,FixturePointsSheet.jsx,useFlip.js,SyncLine.jsx}`.
- Modify: `src/features/season/PointsTable.jsx`, `src/features/season/season.css`.

**Interfaces:**
- Consumes: `getStandings`, `getPlayerStandings`, `getFixturePoints`, keys (Task 6); `useAuction()`; `Crest`, `Segmented`, `Sheet`, `Skeleton`, `formatRelative`.
- Produces: `PointsTable` tabs via `?tab=teams|players|enter` (`enter` is admin-only; Task 9 fills it; this task shows the tab to admins with an `EmptyState`). `useFlip(listRef, keyOf) → void` animates rank moves.

**Decisions:**
- **TeamsBoard** (screen 16): columns #, crest and name (ellipsis), Earned, Bench, Total (Total hidden < 600 px). Rows sort as the server returns them; ties share rank. Tap expands per-round `earned/benched`.
- When the data changes, rows slide to their new rank (FLIP with transform only), with ▲/▼ arrows for 4 s against the previous ranks held in a ref.
- Owner footer: "`<Team>` is 2nd · 8 pts off the top" ("Top of the table" when first).
- **PlayersBoard**: team filter chips (All plus each team), rows name, role, team, points, fixtures; `limit` 50 with "Show more" → 300.
- **FixturePointsSheet** (`?fixture=<id>`): fixture status and source, rows sorted by points, the breakdown when present, and the unmatched names list (admins see "Fix in Enter points").
- **SyncLine**: "Last synced 5 min ago" from `standings.sync.lastSyncAt`. While `sync.running` → "Syncing points…" and refetch standings every 5 s for at most 2 min.
- `staleTime` 60 s for standings; no polling otherwise.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** (season fixture plus manual points via curl `PUT /fixtures/F1/points`):
  - Teams board totals match `GET /standings`; tie ranks show "1, 1, 3"; changing points with curl and refetching animates the row move with arrows (static under reduced motion).
  - Players tab with the team filter; an unsold player shows "—" for team.
  - The fixture sheet opens from a Fixtures page row link.
  - Lighthouse mobile on `/a/:id/points` ≥ 90 performance.
  - Shots at 6 widths for each tab.
- [ ] **Step 3: Commit** `feat: add points table and player standings`

---

### Task 9 (Track B): Admin points entry, Cricbuzz apply, mappings and sync

**Files:**
- Create: `src/features/season/{EnterPoints.jsx,CricbuzzPanel.jsx,ManualPoints.jsx,MappingSheet.jsx,SeasonStatus.jsx}`.
- Modify: `src/features/season/PointsTable.jsx` (mount `EnterPoints` lazily for the `enter` tab), `src/features/season/season.css`.

**Interfaces:**
- Consumes: `cricbuzzPoints`, `putFixturePoints`, `getFixturePoints`, `putMappings`, `syncNow`, `getSeasonStatus`, `listRounds`, `listFixtures` (Task 6); `usePlayerNames` (Task 7) is **not** used (to keep Tasks 7 and 8/9 independent); player search is local: `GET /players?q=&limit=20`.
- Produces: none for later tasks.

**Decisions:**
- **EnterPoints**: a fixture picker (round select → fixtures), then two sections for the chosen fixture: **From Cricbuzz** (only when `cricbuzzMatchId > 0`) and **Manual**.
- **CricbuzzPanel**:
  - **Preview** → the rows table (player, Cricbuzz name, match `exact|lastName`, points, a `manual` flag) plus an unmatched list, a "Scorecard changed" pill when `changed`, and quota.
  - **Apply** (`apply: true`) and an **Overwrite manual** toggle. **Refresh scorecard** (`refresh: true`) sits behind a confirm showing quota "uses 1 of n calls left".
  - Errors: `MATCH_NOT_COMPLETE`, `SYNC_IN_PROGRESS`, `QUOTA_EXHAUSTED` (message with reset date), `NOT_CONFIGURED`, `UPSTREAM_UNAVAILABLE` → inline with the server message. Manual entry stays usable.
- **MappingSheet**: for each unmatched or ambiguous name: candidates as radio options (names resolved by `GET /players/:id` for each candidate id) or a player search. Save → `putMappings` → toast "Re-applied n fixtures"; `MAPPING_CONFLICT` inline on the row.
- **ManualPoints**: existing rows from `getFixturePoints` plus "Add player" search. Each row: integer `points` (−500..1000, `inputmode="numeric"`), note ≤ 80, clear (sends `points: null`). Save sends only changed rows (≤ 300) → `fields.points.N.playerId` inline.
- **SeasonStatus**: last sync time and trigger, `nextDueAt`, last report (processed, applied, pending, notes), Cricbuzz usage, and **Sync now** → `syncNow`. A 202 `{running:true}` → "Sync already running", then poll status every 3 s until `running:false` (max 2 min).
- After any write: `invalidateSeason`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** (season fixture in fixture mode):
  - Preview F1 → rows and unmatched (the Task 1 traps); Apply → standings change (Teams tab); the activity feed shows `points.synced`.
  - Map the trap (b) player → "Re-applied 1 fixture"; usage unchanged. A duplicate mapping → inline conflict.
  - A manual override on F2, then apply F1 again without overwrite → the manual row stays.
  - Quota exhausted (restart with `CRICBUZZ_MONTHLY_QUOTA` = calls) → Refresh shows the message; Apply from cache and manual still work.
  - Sync now twice quickly → one run, the second shows "already running".
  - Shots at 6 widths for each section.
- [ ] **Step 3: Commit** `feat: add admin points entry, cricbuzz apply and sync`

---

### Task 10: Integration, responsive and performance pass

**Files:** Modify CSS and components as needed across `src/features/live/**`, `src/features/season/**`, `src/app/**`; `scripts/shots.mjs` (final route list); `README.md` (live and season notes: `VITE_WS_URL`, LiveKit on demand, CSP origins for the API and WS at deploy).

- [ ] **Step 1:** Run `node scripts/shots.mjs` for every new route and state at 320, 360, 768, 1024, 1280, 1920 px and 740×360. Fix overflow, clipped text, and controls hidden behind the bid panel, call strip or safe areas.
- [ ] **Step 2:** One full auction through the UI with backend `live_full.sh`-style data: 2 owners on phones (device emulation), one admin on desktop, one viewer at 1920 (TV). Include an undo bid, an undo sale, a skip, the unsold round and auto-end. Then check the hub, teams and players pages agree with the room (purses, counts) without a reload, and that the Home card switches off at the end.
- [ ] **Step 3:** Lighthouse mobile ≥ 90 on `/a/:id/points` and `/a/:id/xi`. The live room is excluded (socket), but its first paint uses the skeleton without layout shift (CLS < 0.1 measured in DevTools).
- [ ] **Step 4: Verify.** `npm run build && npm run size && npm run lint` clean; the screenshots and scores recorded in the report.
- [ ] **Step 5: Commit** `perf: responsive and performance pass for live and season`

---

## Self-review notes

- Spec §7.1 → Task 4 (go live, next or pick, bidding modes, sold/unsold, undo, skip, pause, unsold round, end; auto-end via `auction.ended {auto}` in Task 2). §7.3 protocol, seq and resync → Task 2. §7.4 LiveKit and mute-all → Task 5. §7.5 owner bid screen → Task 4. §11 external store, lazy LiveKit and budgets → Tasks 2, 3, 5 and 10. Season §6.2 routes → Tasks 6–9.
- Plan 5 notes from the foundation review: LiveProvider in WorkspaceLayout with query-key writes and no focus refetch (Tasks 1, 2); proactive refresh (Task 1); `chrome: 'none'` handle and the workspace split (Task 1); LiveKit by dynamic import (Task 5). Ledger rulings: no auto-resend and the press-time `bidId` (Global Constraints, Task 4); activity price as text (Task 1); `resync` event (Task 2); goLive `CONFLICT` mapping (Task 4).
- Rulings this plan makes:
  - The design's lot countdowns ("10s" ring, "Bidding opens in 3", "Next lot in 5") and the chat panel are dropped: no timers, and the protocol has no chat (reactions only).
  - Sold is a single press (no hold); a dup is harmless and Undo last sale exists.
  - Lineup player names are resolved client-side, because the lineups response carries ids only.
