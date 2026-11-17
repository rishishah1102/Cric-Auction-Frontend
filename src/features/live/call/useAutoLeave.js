import { useEffect, useRef } from 'react'

// Calls onLeave once the tab has been hidden for `ms` while `active`. Returning earlier cancels it.
// Dev only: ?autoLeaveMs=10000 overrides the default so it can be tried without waiting.
export function useAutoLeave(active, onLeave, ms = 300_000) {
  const cb = useRef(onLeave)
  useEffect(() => { cb.current = onLeave })
  const limit = (import.meta.env.DEV && Number(new URLSearchParams(location.search).get('autoLeaveMs'))) || ms

  useEffect(() => {
    if (!active) return undefined
    let timer = null
    let since = null
    const clear = () => {
      clearTimeout(timer)
      timer = null
      since = null
    }
    const fire = () => {
      clear()
      cb.current()
    }
    const sync = () => {
      if (document.hidden) {
        if (since === null) {
          since = Date.now()
          timer = setTimeout(fire, limit)
        }
      } else if (since !== null) {
        // A throttled or frozen timer may not have fired; the clock decides.
        if (Date.now() - since >= limit) fire()
        else clear()
      }
    }
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      document.removeEventListener('visibilitychange', sync)
      clear()
    }
  }, [active, limit])
}
