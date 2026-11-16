import { useEffect, useState } from 'react'

let autoStarted = false
import { api } from '../lib/api'
import { getSession, setSession, clearSession } from '../lib/session'
import { formatCr, formatDate, formatTime, initials } from '../lib/format'

const brief = (e) => (e instanceof Error ? { name: e.name, code: e.code, status: e.status, requestId: e.requestId } : e)

async function attempt(fn) {
  try {
    return { ok: await fn() }
  } catch (e) {
    return { err: brief(e) }
  }
}

const scenarios = {
  async basics() {
    return {
      healthz: await attempt(() => api('/healthz', { auth: false })),
      notFound: await attempt(() => api('/nope', { auth: false })),
      list: await attempt(() => api('/list', { auth: false })),
      format: [formatCr(1.25), formatCr(null), formatDate('2026-11-22T10:00:00Z'), formatTime('2026-11-22T10:00:00Z'), initials('Rishabh Shah')],
    }
  },
  async parallelRefresh() {
    setSession({ accessToken: 'expired-access', refreshToken: 'good-refresh', expiresAt: '2000-01-01T00:00:00Z' })
    const r = await Promise.all([1, 2, 3].map(() => attempt(() => api('/me'))))
    return { results: r, session: getSession() }
  },
  // /slowme replies TOKEN_EXPIRED after the refresh already finished: must retry without a 2nd refresh.
  async staleToken() {
    setSession({ accessToken: 'expired-access', refreshToken: 'good-refresh', expiresAt: '2000-01-01T00:00:00Z' })
    const r = await Promise.all([attempt(() => api('/slowme')), ...[1, 2, 3].map(() => attempt(() => api('/me')))])
    return { results: r, session: getSession() }
  },
  async badRefresh() {
    setSession({ accessToken: 'expired-access', refreshToken: 'garbage', expiresAt: '2000-01-01T00:00:00Z' })
    let events = 0
    const on = () => events++
    window.addEventListener('cric:signed-out', on)
    const r = await Promise.all([1, 2, 3].map(() => attempt(() => api('/me'))))
    window.removeEventListener('cric:signed-out', on)
    return { results: r, signedOutEvents: events, sessionAfter: getSession() }
  },
  async network() {
    return { network: await attempt(() => api('/healthz', { auth: false })) }
  },
}

export default function ApiDemo() {
  const [out, setOut] = useState('')
  const run = async (name) => setOut(JSON.stringify(await scenarios[name](), null, 2))
  useEffect(() => {
    const auto = new URLSearchParams(location.search).get('run')
    if (auto && scenarios[auto] && !autoStarted) {
      autoStarted = true
      queueMicrotask(() => run(auto))
    }
  }, [])
  return (
    <main style={{ padding: 16, color: '#fff', background: '#050d14', minHeight: '100dvh', fontFamily: 'Inter, sans-serif' }}>
      <h1>API demo (dev only)</h1>
      {Object.keys(scenarios).map((n) => (
        <button key={n} onClick={() => run(n)} style={{ minHeight: 44, marginRight: 8 }}>{n}</button>
      ))}
      <button onClick={clearSession} style={{ minHeight: 44 }}>clear session</button>
      <pre id="out">{out}</pre>
    </main>
  )
}
