import { readFileSync, existsSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'

const DIST = 'dist'
const FIRST_SCREEN_KB = 90
const ROUTE_KB = 150
const SPLASH = 'src/features/auth/Splash.jsx'
// Chunks fetched only on a user action: reported on their own against their own cap (entry + closure).
const ON_DEMAND = { 'src/lib/livekit.js': 260 }

const manifestPath = join(DIST, '.vite', 'manifest.json')
if (!existsSync(manifestPath)) {
  console.error('dist/.vite/manifest.json not found. Run `npm run build` first.')
  process.exit(1)
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))

const gzCache = new Map()
const gz = (file) => {
  if (!gzCache.has(file)) gzCache.set(file, gzipSync(readFileSync(join(DIST, file))).length)
  return gzCache.get(file)
}

// Collect a chunk plus its static imports (not dynamic imports).
function staticClosure(key, seen = new Set()) {
  if (seen.has(key) || !manifest[key]) return seen
  seen.add(key)
  for (const dep of manifest[key].imports ?? []) staticClosure(dep, seen)
  return seen
}

const total = (keys) => {
  const files = new Set()
  for (const k of keys) files.add(manifest[k].file)
  return [...files].reduce((sum, f) => sum + gz(f), 0)
}

const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry)
if (!entryKey) {
  console.error('No entry chunk in manifest.')
  process.exit(1)
}

const entrySet = staticClosure(entryKey)
const rows = []
let failed = false

const hasSplash = Boolean(manifest[SPLASH])
let firstScreen = new Set(entrySet)
if (hasSplash) {
  for (const k of staticClosure(SPLASH)) firstScreen.add(k)
} else if (existsSync(SPLASH)) {
  console.error(`${SPLASH} exists but is missing from the manifest; is it imported by a route?`)
  process.exit(1)
} else {
  console.log(`Note: ${SPLASH} not in manifest; budgeting entry chunk alone.\n`)
}

const firstKb = total(firstScreen) / 1024
const firstOk = firstKb <= FIRST_SCREEN_KB
if (!firstOk) failed = true
rows.push({ budget: hasSplash ? 'entry + Splash' : 'entry', gzipKB: firstKb.toFixed(1), limitKB: FIRST_SCREEN_KB, status: firstOk ? 'ok' : 'OVER' })

// Other routes: dynamic-import chunks (excluding Splash), counted with entry + their static imports.
for (const [key, chunk] of Object.entries(manifest)) {
  if (!chunk.isDynamicEntry || key === SPLASH) continue
  if (!/\.(jsx?|mjs)$/.test(key)) continue
  if (ON_DEMAND[key]) continue
  const set = new Set(entrySet)
  for (const k of staticClosure(key)) set.add(k)
  const kb = total(set) / 1024
  const ok = kb <= ROUTE_KB
  if (!ok) failed = true
  rows.push({ budget: `route ${key}`, gzipKB: kb.toFixed(1), limitKB: ROUTE_KB, status: ok ? 'ok' : 'OVER' })
}

for (const [key, cap] of Object.entries(ON_DEMAND)) {
  if (!manifest[key]) {
    console.error(`${key} is on the on-demand list but missing from the manifest.`)
    failed = true
    continue
  }
  const set = new Set(entrySet)
  for (const k of staticClosure(key)) set.add(k)
  const kb = total(set) / 1024
  const ok = kb <= cap
  if (!ok) failed = true
  rows.push({ budget: `on demand ${key}`, gzipKB: kb.toFixed(1), limitKB: cap, status: ok ? 'ok' : 'OVER' })
}

console.table(rows)
if (failed) {
  console.error('Size budget exceeded.')
  process.exit(1)
}
console.log('Size budget OK.')
