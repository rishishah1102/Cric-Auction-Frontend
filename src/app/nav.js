// Navigation that works before the router has loaded. The first screen (Splash)
// renders without react-router to keep the first paint small; calling go()
// there pushes the URL and asks main.jsx to mount the router.
let navigator = null

export function setNavigator(fn) {
  navigator = fn
  return () => {
    if (navigator === fn) navigator = null
  }
}

export function go(path, { replace = false } = {}) {
  if (navigator) {
    navigator(path, { replace })
    return
  }
  history[replace ? 'replaceState' : 'pushState'](null, '', path)
  window.dispatchEvent(new Event('cric:boot'))
}

// Only same-origin app paths are allowed as a post-sign-in destination.
export function safeNext(next) {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//')) return null
  // Control characters (tab, newline...) and backslashes can turn a path into another host.
  // eslint-disable-next-line no-control-regex -- matching control chars is the point
  if (/[\x00-\x1f\\]/.test(next)) return null
  const rawPath = next.split(/[?#]/)[0]
  // Dot segments and encoded slashes can normalize into "//host" after parsing.
  if (/(^|\/)\.\.?(\/|$)/.test(rawPath) || /%2f|%5c/i.test(rawPath)) return null
  let url
  try {
    url = new URL(next, location.origin)
  } catch {
    return null
  }
  if (url.origin !== location.origin) return null
  const path = url.pathname + url.search + url.hash
  // Validate what we return, not just what came in.
  if (path.startsWith('//') || path.startsWith('/\\')) return null
  if (path === '/' || path.startsWith('/signin')) return null
  return path
}
