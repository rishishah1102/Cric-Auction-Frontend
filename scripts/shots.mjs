// Playwright-free screenshot sweep. Drives an installed Chrome over CDP (Node's
// global WebSocket), because `chrome --headless --screenshot` cannot inject the
// session into localStorage or open sheets.
//
//   node scripts/shots.mjs --app http://localhost:4173 --session session.json \
//        --aid <auctionId> --team <teamId> --out .superpowers/task-10 [--widths 320,360] [--only hub] [--wait-for '.live-room']
//
// session.json is {accessToken, refreshToken, expiresAt} (stored as `cric.session`).
// Without --session/--aid only the signed-out routes run. Also prints, per shot,
// horizontal overflow and (below 768 px) interactive targets smaller than 44 px.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
const APP = arg('app', 'http://localhost:4173')
const OUT = arg('out', '.superpowers/task-10')
const AID = arg('aid')
const TEAM = arg('team')
const SESSION = arg('session') ? fs.readFileSync(arg('session'), 'utf8').trim() : null
const ONLY = arg('only')
const WAIT_FOR = arg('wait-for') // CSS selector a shot waits for (live content)
const PORT = Number(arg('port', 9555))
const PROFILE = arg('profile', fs.mkdtempSync(path.join(os.tmpdir(), 'cric-shots-')))
const WIDTHS = arg('widths', '320,360,768,1024,1280,1920').split(',').map(Number)
const LANDSCAPE = [740, 360]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
fs.mkdirSync(OUT, { recursive: true })

const chrome = spawn(arg('chrome', 'google-chrome'), ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'], { stdio: 'ignore' })
let ws, id = 0
const pend = new Map()
for (let i = 0; i < 40 && !ws; i++) {
  try { ws = new WebSocket((await (await fetch(`http://localhost:${PORT}/json/version`)).json()).webSocketDebuggerUrl) } catch { await sleep(250) }
}
await new Promise((r) => (ws.onopen = r))
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const { res, rej } = pend.get(d.id); pend.delete(d.id); d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result) } }
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })) })

const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
const p = (m, a) => send(m, a, sessionId)
const ev = async (expression) => {
  const r = await p('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300))
  return r.result.value
}
await p('Page.enable'); await p('Runtime.enable')
// Used by the rain-stopped scenario: fail the health probe so the splash shows the outage state.
ws.addEventListener('message', async (m) => {
  const d = JSON.parse(m.data)
  if (d.method === 'Fetch.requestPaused') await p('Fetch.failRequest', { requestId: d.params.requestId, errorReason: 'ConnectionRefused' }).catch(() => {})
})

const click = (sel, text) => ev(`(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})];const e=${text ? `els.find(x=>x.textContent.trim().includes(${JSON.stringify(text)}))` : 'els[0]'};if(!e)return false;e.click();return true})()`)
const settle = async (min = 700) => {
  for (let i = 0; i < 40; i++) {
    if (await ev(`document.readyState==='complete' && !document.querySelector('[aria-busy=true],.skeleton,.route-fallback')`)) break
    await sleep(250)
  }
  await sleep(min)
}

const TAP = `(()=>{const out=[];for(const e of document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=radio],[role=switch]')){
  const r=e.getBoundingClientRect();if(r.width===0||r.height===0)continue;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.pointerEvents==='none')continue;
  if(e.closest('.sr-only')||e.classList.contains('sr-only'))continue;
  if(r.right<0||r.left>innerWidth||r.bottom<0||r.top>innerHeight)continue;
  if(r.width<44||r.height<44)out.push((e.tagName.toLowerCase()+'.'+(e.className||'').toString().split(' ')[0]+' "'+(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,18)+'" '+Math.round(r.width)+'x'+Math.round(r.height)))}return out})()`

// Scenario: [name, path, needsAuth, actionAfterLoad, preNavigateHook]
const A = `/a/${AID}`
const scenarios = [
  ['splash', '/', false],
  ['rain-stopped', '/', false, null, async () => { await p('Fetch.enable', { patterns: [{ urlPattern: '*healthz*' }] }) }],
  ['signin', '/signin', false],
  ['verify', '/signin/verify?email=demo%40example.com', false],
  ['notfound', '/nope/nowhere', false],
  ['onboarding', '/onboarding', true],
  ['home', '/home', true],
  ['me', '/me', true],
  ['join', '/join', true],
  ['new-1', '/auctions/new', true],
  ['new-2', '/auctions/new', true, async () => { await ev(`(()=>{const i=document.querySelector('input[type=text]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Weekend League');i.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(200); await click('button[type=submit]') }],
  ['hub', A, true],
  ['players', `${A}/players`, true],
  ['player-sheet', `${A}/players`, true, async () => { await click('.pl-row'); await sleep(600) }],
  ['import', `${A}/players?import=1`, true],
  ['teams', `${A}/teams`, true],
  ['team-new', `${A}/teams`, true, async () => { await click('.tl-add'); await sleep(600) }],
  ['team-detail', `${A}/teams/${TEAM}`, true],
  ['members', `${A}/members`, true],
  ['invite', `${A}/members`, true, async () => { await click('button', 'Invite'); await sleep(600) }],
  ['settings', `${A}/settings`, true],
  ['live', `${A}/live`, true],
  ['season', `${A}/season`, true],
  ['xi', `${A}/xi`, true],
  ['points', `${A}/points`, true],
  ['points-players', `${A}/points?tab=players`, true],
  ['points-enter', `${A}/points?tab=enter`, true],
]

await p('Page.navigate', { url: APP + '/signin' }); await sleep(1500)
await ev(`localStorage.removeItem('cric.session')`)
let injected = false // inject once: the app rotates refresh tokens, so re-injecting a stale copy would sign the run out
const results = []
for (const [name, route, auth, action, pre] of scenarios) {
  if (ONLY && !name.includes(ONLY)) continue
  if (auth && (!SESSION || (route.startsWith('/a/') && !AID))) continue
  // Signed-out scenarios are listed first, while the store is still empty.
  if (auth && SESSION && !injected) { await ev(`localStorage.setItem('cric.session', ${JSON.stringify(SESSION)})`); injected = true }
  await p('Fetch.disable')
  if (pre) await pre()
  const sizes = [...WIDTHS.map((w) => [w, w < 600 ? 800 : w < 1280 ? 1000 : 900]), LANDSCAPE]
  for (const [w, h] of sizes) {
    const mobile = w < 768
    await p('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile })
    await p('Emulation.setTouchEmulationEnabled', { enabled: mobile })
    await p('Page.navigate', { url: APP + route })
    await sleep(500)
    await settle(name === 'splash' ? 2500 : name === 'rain-stopped' ? 62000 : 700) // rain-stopped: splash gives up after 60 s in production
    if (WAIT_FOR) for (let i = 0; i < 40 && !(await ev(`!!document.querySelector(${JSON.stringify(WAIT_FOR)})`)); i++) await sleep(250)
    if (action) { await action(); await settle(300) }
    const overflow = await ev(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
    const small = mobile ? await ev(TAP) : []
    const { data } = await p('Page.captureScreenshot', { format: 'png' })
    fs.writeFileSync(path.join(OUT, `${name}-${w}x${h}.png`), Buffer.from(data, 'base64'))
    const flag = (overflow > 0 ? ` HSCROLL+${overflow}` : '') + (small.length ? ` SMALL(${small.length}): ${small.slice(0, 5).join(' | ')}` : '')
    results.push({ name, w, h, overflow, small: small.length })
    console.log(`${name.padEnd(13)} ${w}x${h}${flag}`)
  }
}
console.log(`done: ${results.length} shots, ${results.filter((r) => r.overflow > 0).length} with horizontal scroll, ${results.filter((r) => r.small).length} with small targets`)
ws.close()
chrome.kill()
if (!arg('profile')) fs.rmSync(PROFILE, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
