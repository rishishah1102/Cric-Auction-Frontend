import { getSession, setSession, clearSession } from './session'

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const TIMEOUT_MS = 20_000

export class ApiError extends Error {
  constructor({ status = 0, code = 'UNKNOWN', message = 'Something went wrong', fields, requestId } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields || {}
    this.requestId = requestId || null
  }

  // Nested keys (e.g. "rules.purse") are kept as-is for form lookup.
  fieldsFlat() {
    const out = {}
    const walk = (v, prefix) => {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        for (const [k, val] of Object.entries(v)) walk(val, prefix ? `${prefix}.${k}` : k)
      } else if (prefix) {
        out[prefix] = Array.isArray(v) ? v.join(', ') : String(v)
      }
    }
    walk(this.fields, '')
    return out
  }
}

function buildUrl(path, query) {
  let url = BASE + path
  if (query) {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
    }
    const qs = p.toString()
    if (qs) url += (url.includes('?') ? '&' : '?') + qs
  }
  return url
}

async function doFetch(path, { method, body, query, signal, auth }) {
  const headers = { Accept: 'application/json' }
  let payload
  if (body instanceof FormData) payload = body
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  if (auth) {
    const s = getSession()
    if (s?.accessToken) headers.Authorization = `Bearer ${s.accessToken}`
  }

  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    ctrl.abort()
  }, TIMEOUT_MS)
  const onAbort = () => ctrl.abort()
  if (signal) {
    if (signal.aborted) ctrl.abort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  try {
    return await fetch(buildUrl(path, query), { method, headers, body: payload, signal: ctrl.signal })
  } catch (e) {
    if (timedOut) throw new ApiError({ code: 'TIMEOUT', message: 'The request timed out. Please try again.' })
    if (signal?.aborted) throw e
    throw new ApiError({ code: 'NETWORK', message: 'Network error. Check your connection.' })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

async function toError(res) {
  let j = null
  try {
    j = await res.json()
  } catch {
    /* non-JSON body */
  }
  const e = j?.error || {}
  return new ApiError({
    status: res.status,
    code: e.code || (res.status === 404 ? 'NOT_FOUND' : 'HTTP_' + res.status),
    message: e.message || res.statusText || 'Request failed',
    fields: e.fields,
    requestId: j?.requestId || res.headers.get('X-Request-ID'),
  })
}

let refreshing = null

// Single-flight: concurrent callers share one /auth/refresh request.
export function refresh() {
  if (refreshing) return refreshing
  refreshing = (async () => {
    const s = getSession()
    if (!s?.refreshToken) throw new ApiError({ status: 401, code: 'UNAUTHENTICATED', message: 'Signed out' })
    const res = await doFetch('/auth/refresh', { method: 'POST', body: { refreshToken: s.refreshToken }, auth: false })
    if (!res.ok) throw await toError(res)
    const { data } = await res.json()
    setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, expiresAt: data.expiresAt })
    return data
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

function signOut() {
  clearSession()
  window.dispatchEvent(new CustomEvent('cric:signed-out', { detail: { path: location.pathname + location.search } }))
}

export async function api(path, { method = 'GET', body, query, signal, auth = true, raw = false } = {}) {
  const opts = { method, body, query, signal, auth }
  let res = await doFetch(path, opts)

  if (res.status === 401 && auth) {
    const err = await toError(res.clone())
    if (err.code === 'TOKEN_EXPIRED') {
      try {
        await refresh()
      } catch (e) {
        if (e.code === 'NETWORK' || e.code === 'TIMEOUT') throw e
        signOut()
        throw err
      }
      res = await doFetch(path, opts)
    }
  }

  if (!res.ok) throw await toError(res)
  if (raw) return res
  if (res.status === 204) return null
  const json = await res.json()
  if (json && typeof json === 'object' && 'next' in json) return { data: json.data, next: json.next }
  return json && typeof json === 'object' && 'data' in json ? json.data : json
}
