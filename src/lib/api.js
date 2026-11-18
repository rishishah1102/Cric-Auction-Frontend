import { getSession, setSession, clearSession } from './session'

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const TIMEOUT_MS = 12_000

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

// Performs one HTTP exchange. The timeout covers the response body too.
// Returns {res, text}; text is null when the body was not read (raw success).
async function doFetch(path, { method, body, query, signal, auth, raw }) {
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
    const res = await fetch(buildUrl(path, query), { method, headers, body: payload, signal: ctrl.signal })
    if (raw && res.ok) return { res, text: null }
    return { res, text: await res.text() }
  } catch (e) {
    if (timedOut) throw new ApiError({ code: 'TIMEOUT', message: 'The request timed out. Please try again.' })
    if (signal?.aborted) throw e
    throw new ApiError({ code: 'NETWORK', message: 'Network error. Check your connection.' })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function toError(res, text) {
  const j = text ? parseJson(text) : null
  const e = j?.error || {}
  // A 5xx without our JSON envelope comes from a proxy/CDN (cold start, deploy, outage).
  const unavailable = res.status >= 500 && !j?.error
  return new ApiError({
    status: res.status,
    code: e.code || (unavailable ? 'UNAVAILABLE' : res.status === 404 ? 'NOT_FOUND' : 'HTTP_' + res.status),
    message: unavailable ? 'The server is unavailable right now. Please try again shortly.' : e.message || res.statusText || 'Request failed',
    fields: e.fields,
    requestId: j?.requestId || res.headers.get('X-Request-ID'),
  })
}

function signOut() {
  clearSession()
  window.dispatchEvent(new CustomEvent('cric:signed-out', { detail: { path: location.pathname + location.search } }))
}

const FATAL_REFRESH = new Set([400, 401, 403])
let refreshing = null

// Single-flight: concurrent callers share one /auth/refresh request, and the
// signed-out event fires at most once per failed refresh.
export function refresh() {
  if (refreshing) return refreshing
  refreshing = (async () => {
    const s = getSession()
    if (!s?.refreshToken) {
      signOut()
      throw new ApiError({ status: 401, code: 'UNAUTHENTICATED', message: 'Signed out' })
    }
    const { res, text } = await doFetch('/auth/refresh', { method: 'POST', body: { refreshToken: s.refreshToken }, auth: false })
    if (!res.ok) {
      const err = toError(res, text)
      if (!FATAL_REFRESH.has(res.status)) throw err // 5xx etc.: keep the session
      const now = getSession()
      if (now?.refreshToken && now.refreshToken !== s.refreshToken) return now // another tab rotated
      signOut()
      throw err
    }
    const data = parseJson(text)?.data
    if (!data?.accessToken || !data?.refreshToken) throw new ApiError({ status: res.status, code: 'BAD_RESPONSE', message: 'Unexpected server response.' })
    setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, expiresAt: data.expiresAt })
    return getSession()
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

// Token for a long-lived consumer (WebSocket, LiveKit): refreshes first when it expires within minValidityMs.
export async function freshAccessToken(minValidityMs = 120_000) {
  const s = getSession()
  if (!s) return null
  const exp = Date.parse(s.expiresAt)
  if (Number.isFinite(exp) && exp - Date.now() < minValidityMs && s.refreshToken) {
    try {
      await refresh()
    } catch {
      // 5xx or network error keeps the session: fall back to the current token below. Fatal failures already signed out.
    }
  }
  return getSession()?.accessToken ?? null
}

export async function api(path, { method = 'GET', body, query, signal, auth = true, raw = false } = {}) {
  const opts = { method, body, query, signal, auth, raw }
  const usedToken = getSession()?.accessToken
  let { res, text } = await doFetch(path, opts)

  // No token was sent (signed out meanwhile, e.g. a late in-flight request):
  // there is nothing to refresh, so don't trigger another sign-out.
  if (res.status === 401 && auth && !usedToken) throw toError(res, text)

  if (res.status === 401 && auth) {
    const err = toError(res, text)
    // Any 401 on an authenticated call is retried through a refresh (expired,
    // rotated-secret or revoked tokens all end in a clean sign-out if refresh fails).
    // If the token changed since we sent the request, someone already refreshed.
    if (getSession()?.accessToken === usedToken) {
      try {
        await refresh()
      } catch (e) {
        throw FATAL_REFRESH.has(e.status) ? err : e
      }
    }
    ;({ res, text } = await doFetch(path, opts))
    if (res.status === 401) {
      // A freshly refreshed token was still rejected: the session is unusable.
      if (getSession()) signOut()
      throw toError(res, text)
    }
  }

  if (!res.ok) throw toError(res, text)
  if (raw) return res
  if (res.status === 204) return null
  const json = text ? parseJson(text) : null
  if (json === null || typeof json !== 'object') {
    throw new ApiError({ status: res.status, code: 'BAD_RESPONSE', message: 'Unexpected server response.', requestId: res.headers.get('X-Request-ID') })
  }
  if ('next' in json) return { data: json.data, next: json.next }
  return 'data' in json ? json.data : json
}
