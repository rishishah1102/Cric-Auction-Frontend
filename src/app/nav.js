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
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  if (next === '/' || next.startsWith('/signin')) return null
  return next
}
