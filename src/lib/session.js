const KEY = 'cric.session'
const listeners = new Set()
let memory = null

function readStorage() {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return memory
  }
}

export function getSession() {
  const s = readStorage()
  return s && s.accessToken ? s : null
}

function emit() {
  const s = getSession()
  listeners.forEach((fn) => fn(s))
}

export function setSession({ accessToken, refreshToken, expiresAt }) {
  const s = { accessToken, refreshToken, expiresAt }
  memory = s
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* memory fallback */
  }
  emit()
}

export function clearSession() {
  memory = null
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* memory fallback */
  }
  emit()
}

export function onSessionChange(fn) {
  listeners.add(fn)
  const onStorage = (e) => {
    if (e.key === null || e.key === KEY) fn(getSession())
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    window.removeEventListener('storage', onStorage)
  }
}
