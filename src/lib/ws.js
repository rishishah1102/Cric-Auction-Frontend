import { refresh } from './api'
import { getSession } from './session'

// Live-room socket: auth/join handshake, acks, close-code policy and backoff.
// Ops are sent once and never resent: a drop rejects them as UNKNOWN_RESULT.

export class LiveOpError extends Error {
  constructor(code, message, fields) {
    super(message || 'Something went wrong')
    this.name = 'LiveOpError'
    this.code = code
    this.fields = fields || {}
  }
}

const BACKOFF = [500, 1000, 2000, 4000, 8000, 15_000]
const FULL_BACKOFF = [5000, 10_000, 15_000]
const STRIKE_MS = 30_000
let refSeq = 0

const jitter = (ms) => Math.round(ms * (0.7 + Math.random() * 0.6))
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

export function liveSocketUrl() {
  const explicit = import.meta.env.VITE_WS_URL
  // A path (e.g. /ws behind the dev proxy) resolves against the page.
  if (explicit && explicit.startsWith('/')) {
    const u = new URL(explicit, location.origin)
    u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'
    return u.toString()
  }
  if (explicit) return explicit
  const u = new URL(import.meta.env.VITE_API_URL || '/', location.origin)
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'
  u.pathname = '/ws'
  u.search = ''
  return u.toString()
}

export function createLiveSocket({ url, auctionId, getToken, onMessage, onStatus }) {
  let ws = null
  let stopped = false // close() was called: never reconnect
  let state = 'connecting'
  let joined = false // snapshot received on the current socket
  let attempt = 0 // failed connects since the last snapshot
  let timer = null
  let retryAt = null
  let reason = null // sticky banner reason until the next snapshot
  let lastCode = null
  let fullStreak = 0
  let authFailAt = 0
  let protoFailAt = 0
  let memberFailAt = 0
  let protoLogged = false
  let dialing = false // fetching a token / creating the socket
  let closes = 0 // bumps on every server-side close, so listeners act once per close
  const pending = new Map() // ref -> {resolve, reject, timer}

  const emit = () => onStatus?.({ state, code: lastCode, reason, attempt, retryAt, closes })
  const setState = (s) => {
    state = s
    emit()
  }

  function failPending(code, message) {
    for (const [ref, p] of pending) {
      clearTimeout(p.timer)
      pending.delete(ref)
      p.reject(new LiveOpError(code, message))
    }
  }

  function clearTimer() {
    if (timer) clearTimeout(timer)
    timer = null
    retryAt = null
  }

  async function connect() {
    clearTimer()
    if (stopped || ws || dialing) return
    if (isOffline()) {
      reason = reason || 'offline'
      return setState(lastCode == null ? 'connecting' : 'reconnecting') // 'online' resumes
    }
    if (reason === 'offline') reason = null
    setState(lastCode == null ? 'connecting' : 'reconnecting')
    dialing = true
    let token
    try {
      // Refreshes first when the access token expires within 2 minutes.
      token = await getToken()
    } catch {
      token = null
    } finally {
      dialing = false
    }
    if (stopped || ws) return
    if (!token) {
      reason = 'signed-out'
      setState('stopped')
      return
    }
    const sock = new WebSocket(url)
    ws = sock
    joined = false
    sock.onopen = () => {
      if (ws !== sock) return
      // The token goes in the first message only, never in the URL.
      sock.send(JSON.stringify({ t: 'auth', token }))
      sock.send(JSON.stringify({ t: 'join', auctionId }))
    }
    sock.onmessage = (e) => {
      if (ws !== sock) return
      let msg
      try {
        msg = JSON.parse(e.data)
      } catch {
        return
      }
      if (!msg || typeof msg.t !== 'string') return
      if (msg.t === 'ack') return settle(msg)
      if (msg.t === 'server.restarting') reason = 'restarting'
      if (msg.t === 'snapshot') {
        const wasOpen = joined
        joined = true
        attempt = 0
        fullStreak = 0
        reason = null
        lastCode = null
        onMessage(msg)
        if (!wasOpen) setState('open')
        return
      }
      onMessage(msg)
    }
    sock.onclose = (e) => {
      if (ws !== sock) return
      ws = null
      joined = false
      failPending('UNKNOWN_RESULT', 'Connection lost before the server answered. Check the board before trying again.')
      closes++
      if (!stopped) onClose(e.code, e.reason || '')
    }
  }

  function settle(msg) {
    const p = pending.get(msg.ref)
    if (!p) return // late ack after a timeout, or an unref'd op (call)
    pending.delete(msg.ref)
    clearTimeout(p.timer)
    if (msg.ok) p.resolve({ ok: true, dup: !!msg.dup })
    else p.reject(new LiveOpError(msg.error?.code || 'UNKNOWN', msg.error?.message, msg.error?.fields))
  }

  function schedule(delay) {
    clearTimer()
    if (stopped || ws || dialing) return
    if (isOffline()) {
      reason = reason || 'offline'
      return setState('reconnecting') // 'online' resumes
    }
    retryAt = Date.now() + delay
    timer = setTimeout(() => {
      timer = null
      connect()
    }, delay)
    setState('reconnecting')
  }

  const backoff = (table = BACKOFF) => jitter(table[Math.min(attempt - 1, table.length - 1)])

  async function onClose(code, why) {
    lastCode = code
    const now = Date.now()
    switch (code) {
      case 1000:
      case 1001:
        attempt++
        if (code === 1001) reason = 'restarting'
        return schedule(backoff())
      case 4401: {
        if (now - authFailAt < STRIKE_MS) {
          reason = 'auth'
          return setState('stopped')
        }
        authFailAt = now
        setState('reconnecting')
        dialing = true // hold off nudges until the refresh settles
        try {
          await refresh()
        } catch {
          dialing = false
          if (getSession()) {
            // Transient (5xx / network): the session is kept, so try again later.
            authFailAt = 0
            attempt++
            return schedule(backoff())
          }
          // Fatal refresh failures already signed out (and redirect to sign-in).
          reason = 'auth'
          return setState('stopped')
        } finally {
          dialing = false
        }
        return schedule(0)
      }
      case 4404:
        reason = 'not-found'
        return setState('stopped')
      case 4409:
        reason = 'role-changed'
        if (now - memberFailAt < STRIKE_MS) {
          attempt++ // repeated within 30 s: don't hot-loop
          return schedule(backoff())
        }
        memberFailAt = now
        return schedule(0)
      case 4400:
      case 1009:
        if (!protoLogged) {
          protoLogged = true
          console.warn('live socket: protocol error', code, why)
        }
        if (now - protoFailAt < STRIKE_MS) {
          reason = 'protocol'
          return setState('stopped')
        }
        protoFailAt = now
        attempt++
        return schedule(backoff())
      case 4503:
        attempt++
        if (why === 'server shutting down') {
          reason = 'restarting'
          return schedule(backoff())
        }
        reason = 'full'
        fullStreak++
        return schedule(jitter(FULL_BACKOFF[Math.min(fullStreak - 1, FULL_BACKOFF.length - 1)]))
      default: // 1006, 1011, 4408, 4429 and anything unexpected
        attempt++
        return schedule(backoff())
    }
  }

  const isOpen = () => !!ws && ws.readyState === WebSocket.OPEN && joined

  function request(msg, { timeoutMs = 8000 } = {}) {
    if (!isOpen()) return Promise.reject(new LiveOpError('NOT_CONNECTED', 'Not connected to the room right now.'))
    const ref = 'c' + ++refSeq
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        pending.delete(ref)
        reject(new LiveOpError('ACK_TIMEOUT', 'No answer from the server. Check the board before trying again.'))
      }, timeoutMs)
      pending.set(ref, { resolve, reject, timer: t })
      ws.send(JSON.stringify({ ...msg, ref }))
    })
  }

  function fire(msg) {
    if (!isOpen()) return false
    ws.send(JSON.stringify(msg))
    return true
  }

  // Manual Retry (also after a terminal 'stopped'), or skip the backoff wait.
  function retryNow() {
    if (stopped || ws || dialing) return
    if (state === 'stopped') {
      authFailAt = 0
      protoFailAt = 0
      attempt = 0
      reason = null
    }
    connect()
  }

  // Network back or tab visible again: skip a pending backoff wait, but never
  // revive a terminal 'stopped' (4404, auth, protocol) on its own.
  const nudge = () => {
    if ((state === 'reconnecting' || state === 'connecting') && !document.hidden) retryNow()
  }
  const onVisible = () => {
    if (document.visibilityState === 'visible') nudge()
  }
  window.addEventListener('online', nudge)
  document.addEventListener('visibilitychange', onVisible)

  function close() {
    if (stopped) return
    stopped = true
    clearTimer()
    window.removeEventListener('online', nudge)
    document.removeEventListener('visibilitychange', onVisible)
    const sock = ws
    ws = null
    failPending('UNKNOWN_RESULT', 'Left the room before the server answered. Check the board.')
    if (sock) {
      sock.onopen = sock.onmessage = sock.onclose = null
      if (sock.readyState === WebSocket.CONNECTING || sock.readyState === WebSocket.OPEN) sock.close(1000, 'leaving')
    }
    lastCode = 1000
    reason = null
    setState('stopped')
  }

  connect()
  return { request, fire, close, retryNow }
}
