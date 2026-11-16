# Frontend Foundation Implementation Plan (Plan 4 of 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fast, highly responsive Vite + React (plain JS) app in the Floodlights design, covering sign-in, profile card, lobby, auction workspace, players (with Excel import) and teams against the Plan 1 backend, with complete UI error handling.

**Architecture:**
- Feature folders under `src/features/*` with lazy-loaded routes.
- Server state lives in TanStack Query.
- One `lib/api.js` client owns the envelope, errors and token refresh.
- Floodlights styling is plain CSS with design tokens and hand-built UI components; there is no UI library.
- Phone layout has a bottom dock. At ≥ 1024 px the same routes render in a desktop shell with a left rail.

**Tech Stack:**
- `vite` (latest 6.x or 7.x), `@vitejs/plugin-react`
- `react` and `react-dom` 19, `react-router` 7 (library mode, `createBrowserRouter`)
- `@tanstack/react-query` 5
- `@fontsource/inter`, `@fontsource/saira-condensed`, `@fontsource/chakra-petch` (self-hosted woff2, latin subset)
- No UI or CSS framework, no animation library.

**Spec:** `/home/rishabh-shah/Documents/individual/Cricket-Auction-Backend/docs/superpowers/specs/2026-11-16-cric-auction-rewrite-design.md` (sections 4.2, 6, 9, 11, 12).

**Design reference:** `docs/design/floodlights-reference.html`. Use only the default `:root` look ("Floodlights"); ignore every `[data-look=...]` block and the look switcher. Screens 01–10 are in scope for this plan; 11–16 (live room, season) belong to Plan 5.

**Backend contract:** Plan 1 routes (`/api/v1`). See backend `docs/superpowers/plans/2026-11-16-backend-core.md` for request and response shapes. Money is crore numbers (`1.25`).

## Global Constraints

- Plain JavaScript (`.js`/`.jsx`). No TypeScript, no `.ts` files, no JSDoc type gymnastics.
- No automated test files. Each task ends with functional verification in a real browser (headless Chrome screenshots at 360, 768, 1280 and 1920 px widths saved under `.superpowers/` and reviewed), plus `npm run build` and `npm run size`.
- Commit messages: Conventional Commits, no `Co-Authored-By` or attribution trailers.
- Responsiveness: every screen works from 320 px to 1920 px. No horizontal scroll at any width. Tap targets ≥ 44 px. Respect `safe-area-inset-*`.
- Performance budgets, enforced by `npm run size`:
  - entry chunk plus first-screen route chunk ≤ 90 KB gzip
  - any other route ≤ 150 KB gzip total
  - fonts are not counted
- Animations use only `transform`/`opacity`, pause when the tab is hidden, and are disabled under `prefers-reduced-motion: reduce`.
- Money is always displayed with `formatCr` → `₹1.25 Cr`.
- Tokens are stored in `localStorage` under the key `cric.session` (`{accessToken, refreshToken, expiresAt}`).
- Env: `VITE_API_URL` (e.g. `http://localhost:8080/api/v1`), `VITE_WS_URL`, `VITE_LIVEKIT_URL`, `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET`.
- No `dangerouslySetInnerHTML`. No inline `<script>`.

## Review Focus

1. **Expired access token mid-session:** several queries fire at once, exactly one refresh request is sent, and all of them retry and succeed. If the refresh fails, the user lands on sign-in and then returns to the same page. (Task 4)
2. **Backend asleep or down** (Render cold start or no server): the splash keeps animating while it pings `/healthz`. After 60 s it shows the "Rain stopped play" error with Retry, never a blank page. (Tasks 4, 6)
3. **Phone keyboard open on the OTP and sign-in screens:** the input and primary button stay visible (`dvh` units, no fixed bottoms covered by the keyboard), and OTP paste/autofill (`autocomplete="one-time-code"`) fills all 6 boxes. (Task 6)
4. **Very long names** (team, player, auction, 60 characters) never break layouts. They ellipsize on one line in lists and cards. (Tasks 5, 7, 8, 9)
5. **Validation errors from the server:** the `fields` map highlights the matching inputs, including nested keys like `rules.purse`. (Tasks 4, 7)

---

## File Structure

```
index.html, vite.config.js, package.json, .env.example, public/_headers, public/_redirects, public/favicon.svg
scripts/check-size.mjs                 gzip budget check over dist/
src/main.jsx                           mount, providers
src/app/router.jsx                     route table (lazy)
src/app/providers.jsx                  QueryClientProvider, AuthProvider, ToastProvider
src/app/shells/{PhoneShell,DesktopShell,AppShell}.jsx  + .css
src/app/errors/{RouteError,NotFound,Forbidden,Offline,RainStopped}.jsx + errors.css
src/app/CommandPalette.jsx             Ctrl/⌘+K and pull-down search over routes and data
src/styles/{tokens.css,base.css,motion.css,fonts.css}
src/components/atmosphere/{Sky,Towers,Turf,Ball,FxCanvas}.jsx + atmosphere.css
src/components/ui/{Button,Pill,Segmented,Sheet,Field,OtpInput,Toast,Skeleton,EmptyState,ErrorState,Avatar,Jersey,Money,Stepper,Slider,Chip}.jsx + ui.css
src/lib/{api.js,session.js,query.js,format.js,useOnline.js,cloudinary.js,useMediaQuery.js}
src/features/auth/{Splash,SignIn,VerifyOtp}.jsx + auth.css + api.js
src/features/profile/{PlayerCard,EditCard}.jsx + profile.css + api.js
src/features/lobby/{Home,JoinByCode,CreateAuction}.jsx + lobby.css + api.js
src/features/workspace/{Hub,Members,Settings,WorkspaceLayout}.jsx + workspace.css + api.js
src/features/players/{PlayerList,PlayerSheet,ImportPlayers}.jsx + players.css + api.js
src/features/teams/{TeamList,TeamDetail,TeamSheet}.jsx + teams.css + api.js
```

---

### Task 1: Vite scaffold, build budget, hosting config

**Files:** Create `package.json`, `vite.config.js`, `index.html`, `src/main.jsx` (temporary hello screen), `scripts/check-size.mjs`, `public/_headers`, `public/_redirects`, `public/favicon.svg` (red ball). Modify `.env.example`, `README.md`. Delete the old `build/` and `node_modules/` left from `master` (gitignored) before `npm install`.

**Decisions:**
- npm scripts:
  - `dev` (`vite`), `build` (`vite build`), `preview` (`vite preview`)
  - `size` (`node scripts/check-size.mjs`)
  - `lint` (`eslint .`, with flat config `eslint.config.js` using `@eslint/js` recommended plus `eslint-plugin-react-hooks` and `eslint-plugin-react-refresh`)
- `vite.config.js`: `build.target: 'es2022'`, `build.cssCodeSplit: true`, `build.sourcemap: false`. Let route-level `React.lazy` define the chunks; no `manualChunks`.
- `check-size.mjs`:
  - reads `dist/.vite/manifest.json` (`build.manifest: true`)
  - gzips each JS chunk
  - sums the entry chunk plus its static imports and the `src/features/auth/Splash.jsx` chunk with its imports; fails if over 90 KB
  - fails if any other route's total exceeds 150 KB
  - prints a table and exits 1 on any breach
- (superseded: no Firebase; hosting is Cloudflare Pages via `public/_headers` + `public/_redirects`) former `firebase.json`:
  - hosting `public: dist`, SPA rewrite `** → /index.html`
  - headers: `/assets/**` gets `Cache-Control: public, max-age=31536000, immutable`; `/index.html` gets `no-cache`
  - a CSP: `default-src 'self'; connect-src 'self' <api> wss: https://*.livekit.cloud; img-src 'self' https://res.cloudinary.com data:; style-src 'self' 'unsafe-inline'; font-src 'self'`, with a placeholder API origin documented in the README
- `public/_redirects`: `/* /index.html 200`.
- `index.html`:
  - `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `theme-color #050d14`
  - preload the two critical woff2 files (Inter 400, Saira Condensed 800)

- [ ] **Step 1:** Implement and `npm install`.
- [ ] **Step 2: Verify.** `npm run build && npm run size` (pass, table printed); `npm run lint` clean; `npm run dev` serves the hello screen.
- [ ] **Step 3: Commit** `chore: scaffold vite app with size budget and hosting config`

---

### Task 2: Design tokens, base styles, fonts, motion

**Files:** Create `src/styles/{tokens.css,base.css,motion.css,fonts.css}`. Import them in `main.jsx`.

**Decisions:**
- `tokens.css` copies the default `:root` block from the reference, verbatim: colours, fonts, `*-rgb` values, gradients and the `--fx-*` values. Drop look-specific tokens that only exist to switch looks if unused. Add spacing (`--s1…--s8` = 4, 8, 12, 16, 20, 24, 32, 48 px), radii (`--r1` 8, `--r2` 14, `--r3` 22, `--rf` 999), z-index scale and breakpoints as comments: phone < 600, tablet 600–1023, desktop ≥ 1024, TV ≥ 1600.
- `base.css`:
  - modern reset, `body` background `var(--page-bg)`, `color var(--ink)`, `font-family var(--f-ui)`
  - `font-variant-numeric: tabular-nums` for `.num`
  - focus-visible ring in `--volt`
  - `min-height: 100dvh`
  - selection colour
  - utility classes used across features: `.glass`, `.h-display` (display font, uppercase, `em` coloured `--volt`), `.eyebrow`, `.num`, `.ellipsis`, `.stack`, `.row`, `.grid`
- `motion.css`: keyframes from the reference (`rise`, `fadein`, `pop`, `shine`, `breathe`, `sweep`, `beamsway`, `spin`) and a reduced-motion override that sets animations and transitions to 0.01 ms.
- `fonts.css`: `@fontsource/*` latin-subset imports for weights Inter 400/500/600/700, Saira Condensed 500/700/800, Chakra Petch 500/700, all with `font-display: swap`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify.** A temporary token sample on the hello screen (removed in Task 5) renders the correct fonts and colours. Take a headless screenshot at 360 and 1280 px. `npm run size` passes.
- [ ] **Step 3: Commit** `feat: add floodlights design tokens and base styles`

---

### Task 3: Atmosphere components

**Files:** Create `src/components/atmosphere/{Sky.jsx,Towers.jsx,Turf.jsx,Ball.jsx,FxCanvas.jsx,atmosphere.css}`.

**Interfaces (produces):**
- `<Sky night />`: full-bleed sky gradient, dust and haze.
- `<Towers beams />`: two floodlight towers with swaying beams (CSS only).
- `<Turf stripes />`: mown stripes plus pitch glow at the bottom.
- `<Ball size={number} spin />`: the realistic SVG red leather ball from the reference (`#ball-body` and `#ball-shine` symbols, recreated as inline SVG in the component, with stitched seam, grain filter and fixed specular highlight). The body rotates when `spin`; the shine stays fixed. `aria-hidden`.
- `<FxCanvas kind="fireworks"|"flash" play onDone />`: one `<canvas>`; DPR capped at 2; `requestAnimationFrame` loop; stops and clears when finished, on unmount and when `document.hidden`; colours from `--fx-cols`; default-exported for `React.lazy`.
- All decoration is `pointer-events: none`, sits behind content, and uses CSS containment (`contain: strict` on fixed layers).

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify.** On a temporary demo route, compare screenshots at 360 and 1280 px against the reference splash (screen 01). In Chrome DevTools Performance, idle CPU stays near zero after the animation settles. With the tab hidden, the canvas loop stops (counter logged in dev only). Under reduced motion, everything is static.
- [ ] **Step 3: Commit** `feat: add atmosphere components and realistic ball`

---

### Task 4: API client, session, query setup, formatting

**Files:** Create `src/lib/{api.js,session.js,query.js,format.js,useOnline.js,useMediaQuery.js,cloudinary.js}`.

**Interfaces (produces):**
- `session.js`:
  - `getSession()`, `setSession({accessToken, refreshToken, expiresAt})`, `clearSession()`
  - `onSessionChange(fn) → unsubscribe` (also listens to the `storage` event for other tabs)
  - wraps `localStorage` in try/catch and falls back to memory
- `api.js`:
  - `class ApiError extends Error {status, code, fields, requestId}`; `code` is `'NETWORK'` when fetch throws, `'TIMEOUT'` after 20 s (AbortController)
  - `api(path, {method='GET', body, query, signal, auth=true, raw=false})`:
    - JSON in and out; returns `data`, or `{data, next}` for list responses (detected by the presence of the `next` key)
    - `FormData` bodies are passed through
    - `raw: true` returns the `Response` (for file download)
  - on 401 with `TOKEN_EXPIRED`: a single-flight `refresh()` (one shared promise) posts `/auth/refresh`, stores the new session and retries once
  - if refresh fails: `clearSession()`, then dispatch `window` event `cric:signed-out` with the current path
  - `apiError.fieldsFlat()` maps nested keys (`rules.purse`) as-is for form lookup
- `query.js`:
  - `queryClient` with `retry: (n, e) => n < 2 && (e.code==='NETWORK' || e.code==='TIMEOUT' || e.status >= 500)`, `staleTime: 30_000`, `refetchOnWindowFocus: true`, `retryDelay` exponential with a 4 s cap
  - mutations default to `retry: 0`
  - global `onError` for mutations shows a toast with `error.message` unless `meta.silent`
- `format.js`:
  - `formatCr(n)`: `₹` + `n.toFixed(2)` + `' Cr'`; null → `'—'`
  - `formatDate(d)`: `'Sat 22 Nov'`; `formatTime`; `initials(name)`
- `useOnline()` → boolean. `useMediaQuery(q)` → boolean (`useSyncExternalStore`).
- `cloudinary.js`:
  - `uploadImage(file) → url`: unsigned upload preset from env; type and size checks (≤ 5 MB, `image/*`) give friendly `ApiError`s
  - `imgUrl(url, w)` inserts `f_auto,q_auto,w_<w>`

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** with a temporary dev-only page (removed after this task) against the running backend (`go run ./cmd/server` in the backend repo, `VITE_API_URL` set):
  - `GET /healthz` works; a wrong path shows `ApiError` `NOT_FOUND` with a `requestId`
  - the server stopped → `NETWORK`
  - with a manually expired access token in `localStorage`, 3 parallel `GET /me` calls lead to exactly one `/auth/refresh` in the network panel and all three succeed
  - with a garbage refresh token → `cric:signed-out` fires and the session is cleared
- [ ] **Step 3: Commit** `feat: add api client with refresh, query client and formatting helpers`

---

### Task 5: UI kit, toasts and error screens

**Files:** Create `src/components/ui/*` and `src/app/errors/*`. Remove temporary demo code from Tasks 2–4.

**Interfaces (produces):**

| Component | Notes |
|---|---|
| `Button {variant: 'volt'\|'ghost'\|'danger'\|'icon', size, loading, block, hold}` | `hold` = press-and-hold 300 ms with a fill animation (used later for bids); `loading` shows a spinner and blocks double submit |
| `Pill {tone: 'live'\|'ok'\|'warn'\|'muted'}` | |
| `Segmented {options, value, onChange}` | Sliding indicator via transform; keyboard arrows |
| `Sheet {open, onClose, title}` | Bottom sheet on phone, centred dialog ≥ 768 px; focus trap; Esc and backdrop close; `inert` on background |
| `Field {label, error, hint, ...input}` | Supports text, email, tel, number, textarea; error text in `--ball` with `aria-describedby` |
| `OtpInput {value, onChange, length=6, error}` | Single hidden input with `autocomplete="one-time-code"` and `inputmode="numeric"`, visual boxes; paste fills all |
| `Toast` system | `useToast() → {show({tone, title, body, requestId})}`; stacked top on phone, bottom-right on desktop; auto-dismiss 5 s; error toasts show the request id in small text |
| `Skeleton {w, h, r}` | Shimmer; static under reduced motion |
| `EmptyState {art, title, body, action}` | |
| `ErrorState {error, onRetry}` | Maps `ApiError.code`; see copy below |
| `Avatar {name, src, size}` | Initials fallback |
| `Jersey {number, color}` | |
| `Money {value}` | `formatCr` with `.num` LED styling |
| `Stepper`, `Slider`, `Chip` | |

`ErrorState` copy by `ApiError.code`:

| Code | Copy |
|---|---|
| `NETWORK`, `TIMEOUT` | "Rain stopped play" / "We can't reach the ground right now." |
| `FORBIDDEN` | "You're not on the team sheet" |
| `NOT_FOUND` | "Lost ball" / "We couldn't find that." |
| anything else | "Something went wrong" + the message |

Routes:
- `RouteError` (router `errorElement`) uses `useRouteError()` and renders `ErrorState` full-screen with the atmosphere, plus Retry (`navigate(0)`) and Home.
- `NotFound` is the 404 route. `Offline` is a banner component shown by the shells when `!useOnline()`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** on a dev-only `/_kit` route (kept only when `import.meta.env.DEV`; excluded from production by a conditional lazy import):
  - screenshot every component at 360 and 1280 px
  - keyboard-only pass on Segmented, Sheet and OtpInput (Tab, arrows, Esc)
  - pasting "482913" fills the OTP
  - Sheet traps focus
  - a 60-character label ellipsizes
- [ ] **Step 3: Commit** `feat: add ui kit, toasts and error screens`

---

### Task 6: App shell, routing, auth flow screens

**Files:** Create `src/app/{router.jsx,providers.jsx,CommandPalette.jsx}`, `src/app/shells/*`, `src/features/auth/*`, `src/features/profile/*`. Modify `src/main.jsx`.

**Decisions:**
- Routes (all feature routes lazy):
  - `/` → Splash
  - `/signin`, `/signin/verify`
  - `/onboarding` → EditCard
  - `/me` → PlayerCard
  - `/home`
  - `/join`
  - `/auctions/new`
  - `/a/:auctionId/*`, rendered by `WorkspaceLayout` with children `""` (Hub), `players`, `teams`, `teams/:teamId`, `members`, `settings`
  - `*` → NotFound
- Auth gating:
  - `RequireSession` redirects to `/signin?next=<path>`
  - `RequireOnboarded` redirects to `/onboarding` when `!user.onboarded`
  - `cric:signed-out` → navigate to `/signin?next=…` with toast "Please sign in again."
- `AuthProvider`: `useMe()` query (`/me`), `signIn(result)`, `signOut()` (POST `/auth/logout` best-effort, then `clearSession` and `queryClient.clear()`).
- Shells:
  - `AppShell` picks `PhoneShell` (< 1024 px: content plus bottom dock Home, Search, +, Alerts, Me with a safe-area bottom pad) or `DesktopShell` (≥ 1024 px: left rail with the ball logo and Hub, Players, Teams, Rules, Live, Points, Settings when inside an auction; Home and Me otherwise)
  - both show the `Offline` banner
- `CommandPalette`:
  - opens on Ctrl/⌘+K, the dock Search button, or pull-down at the top of Home (phone)
  - fuzzy filters static actions (Create auction, Join, My card, Sign out) and, inside an auction, cached players and teams from the query cache (no extra network)
  - keyboard navigable; Enter navigates
- Screens, following the reference copy and layout:
  - **Splash** (01):
    - `Sky`, `Towers`, `Turf`, `Ball spin`, "CRIC AUCTION" title, "Enter the stadium" button
    - fires `GET /healthz` on mount (wakes the server)
    - if there's a session → `/home` once healthz is OK
    - healthz failing for 60 s → `RainStopped` with Retry
  - **SignIn** (02): email `Field` → `POST /auth/otp/request` → `/signin/verify?email=`. `RATE_LIMITED` shows the server message inline.
  - **VerifyOtp** (03):
    - `OtpInput` auto-submits at 6 digits → `POST /auth/otp/verify` → `setSession`
    - `isNew` or `!onboarded` → `/onboarding`, else `next` or `/home`
    - resend countdown 45 s
    - error codes shown inline under the boxes; `OTP_TOO_MANY_ATTEMPTS` offers "Send a new code"
  - **EditCard / PlayerCard** (04):
    - live card preview with Segmented controls for role, batting hand and order, chips for bowling type, name and mobile fields, photo upload via `cloudinary.uploadImage`
    - Save → `PATCH /me`; `fields` errors map to inputs
    - the save flips the card with a shine animation

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** against the running backend (`MAIL_PROVIDER=log`; read the OTP from the backend log):
  - full sign-in at 360 px (with Chrome device emulation and an on-screen keyboard height simulation via a 50% viewport height) and at 1280 px
  - wrong code ×2 shows inline errors; the correct code lands on onboarding; save card → `/home` stub
  - reload keeps you signed in
  - expire the access token manually → the next request refreshes silently
  - kill the backend → splash shows Rain Stopped after the timeout; Retry recovers once the backend is back
  - screenshots at 360, 768, 1280 and 1920 px for screens 01–04
  - `npm run size`: Splash path ≤ 90 KB
- [ ] **Step 3: Commit** `feat: add app shell, routing and sign-in flow`

---

### Task 7: Lobby — home, join, create-auction wizard

**Files:** Create `src/features/lobby/*`.

**Decisions:**
- **Home** (05):
  - "Good evening, <name>"
  - pinned live card when any of `GET /me/auctions` has status `live` (Rejoin room button links to `/a/:id/live`, Plan 5; until then it routes to the hub)
  - "Your auctions" fixtures list (date badge, name with ellipsis, role pill, readiness bar from `counts`)
  - empty state with Create and Join actions
  - skeletons while loading
- **JoinByCode:** code field (uppercase, auto-insert `-`) → `POST /auctions/join` → navigate to the hub. Inline `NOT_FOUND`.
- **CreateAuction** (06): a 4-step wizard. Rules fields are sent in crore (2 decimals); `fields` errors jump to the step containing the field.
  1. Name, image, kind (fantasy or local), date
  2. Purse slider ₹50–₹200 Cr (step 0.5), base price, squad min/max steppers, overseas cap
  3. Bid mode Segmented (Owners live, Auctioneer, Both) and increments editor (default 4 tiers in Cr)
  4. Review
  On submit → `POST /auctions` → hub.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** against the backend:
  - create an auction (invalid purse → step 2 highlighted with the server message), join it from a second browser profile with a lowercase code
  - Home lists both
  - long names ellipsize
  - screenshots at the 4 widths
- [ ] **Step 3: Commit** `feat: add lobby, join by code and create-auction wizard`

---

### Task 8: Workspace — hub, members, settings

**Files:** Create `src/features/workspace/*`.

**Decisions:**
- `WorkspaceLayout`:
  - loads `GET /auctions/:id` and the caller's role (from `/me/auctions` cache or the hub)
  - provides `useAuction()` context `{auction, role, isAdmin}`
  - tabs on phone (Hub, Players, Teams, Members), rail items on desktop
  - 404/403 render `ErrorState`
- **Hub** (08), desktop-first and stacked on phone:
  - countdown to `scheduledAt` in LED digits
  - readiness checklist (`GET /hub`) with action links
  - team purse bars (`Money`), activity feed (relative times)
  - quick actions (Import Excel, Add player, Add team, Admins) shown to admins only
  - "Go live" is shown but disabled with "Coming in the live room update" until Plan 5
- **Members:**
  - list with avatar, role pill and team
  - admin can invite by email and role (owner requires a team select), change role or team, and remove
  - `LAST_ADMIN` and `ALREADY_EXISTS` shown inline
- **Settings** (admin): edit name, image, date and rules with the `version` field. `CONFLICT` → toast "Someone else changed this. Reloaded." plus a refetch. `RULES_LOCKED` → rule fields disabled with a note. Delete auction (draft only) asks for confirmation inside a `Sheet`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify:**
  - as admin and as viewer (second profile): the viewer sees no admin actions, and direct URLs to settings show the Forbidden state
  - two tabs edit settings → the second save shows the conflict toast and reloads
  - demoting the last admin shows `LAST_ADMIN`
  - screenshots at the 4 widths
- [ ] **Step 3: Commit** `feat: add workspace hub, members and settings`

---

### Task 9: Players and teams

**Files:** Create `src/features/players/*`, `src/features/teams/*`.

**Decisions:**
- **PlayerList** (09):
  - search field (debounced 250 ms → `q`), status Segmented (All, Upcoming, Sold, Unsold) with counts
  - role chips
  - `useInfiniteQuery` on the `after` cursor with an IntersectionObserver sentinel; rows use `content-visibility: auto`
  - row: jersey number, name, role and country, base or sold price, status pill
  - admin FAB "+ Player"
- **PlayerSheet:** create and edit with all fields (crore price), `version` handling, delete (blocked when sold, server message shown), Release for sold players with confirmation.
- **ImportPlayers:**
  - download template (`raw` fetch → blob → save)
  - pick `.xlsx` → `dryRun=true` preview table of errors (row, field, message) with counts
  - "Import N players" (`dryRun=false`) is enabled only with zero errors
  - `IMPORT_INVALID` and 413 messages shown
- **TeamList** (10): cards with crest (shortCode + colour), owner names, purse-left bar, squad slot grid (BAT, BOWL, AR, WK, OS) with orange flags when below the minimum needed; admin add via `TeamSheet` (name, short code, colour swatches from the token palette, logo upload).
- **TeamDetail:** squad list grouped by role, purse summary, edit and delete for admins (`TEAM_HAS_PLAYERS` message).

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify:**
  - import the template and a messy file (from backend `scripts/smoke/fixtures` once Task 11 there exists, else a hand-made one) → errors table → fix → import
  - scroll 120 players smoothly with infinite load (no duplicate rows)
  - search "kab"
  - create and edit a team, then delete one with players → message shown
  - screenshots at the 4 widths
- [ ] **Step 3: Commit** `feat: add players with excel import and teams`

---

### Task 10: Responsive and performance pass

**Files:** Modify any CSS and components as needed. Create `scripts/shots.mjs` (Playwright-free: uses the installed Chrome via `chrome --headless --screenshot` per route and width, run against `vite preview`).

- [ ] **Step 1:** Run `scripts/shots.mjs` for every route at 320, 360, 768, 1024, 1280 and 1920 px. Fix any overflow, overlap or clipped text. Check the dock and rail do not cover content and that safe areas are honoured.
- [ ] **Step 2:** Run Lighthouse (`npx lighthouse --preset=perf --form-factor=mobile` against `vite preview`) on `/`, `/signin` and `/home` (signed in via an injected session). Each scores ≥ 90; fix regressions (preload, image sizes, long tasks).
- [ ] **Step 3: Verify.** `npm run build && npm run size && npm run lint` are clean, and the screenshots and scores are recorded in the report.
- [ ] **Step 4: Commit** `perf: responsive and performance pass`
