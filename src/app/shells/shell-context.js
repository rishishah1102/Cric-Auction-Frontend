import { createContext, useContext, useEffect, useRef } from 'react'

export const ShellContext = createContext({ openPalette: () => {} })

export function useShell() {
  return useContext(ShellContext)
}

const PULL_PX = 72

// Phone: pulling down from the very top of the page opens search.
export function usePullToSearch(enabled) {
  const { openPalette } = useShell()
  const open = useRef(openPalette)
  useEffect(() => { open.current = openPalette })

  useEffect(() => {
    if (!enabled) return undefined
    // Stop the browser's own pull-to-refresh/bounce from fighting the gesture.
    const root = document.documentElement
    const prevOverscroll = root.style.overscrollBehaviorY
    root.style.overscrollBehaviorY = 'contain'
    let startY = null
    let fired = false
    const onStart = (e) => {
      startY = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null
      fired = false
    }
    const onMove = (e) => {
      if (startY === null || fired) return
      if (e.touches[0].clientY - startY > PULL_PX) {
        fired = true
        open.current()
      }
    }
    const onEnd = () => { startY = null }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: true })
    window.addEventListener('touchend', onEnd, { passive: true })
    window.addEventListener('touchcancel', onEnd, { passive: true })
    return () => {
      root.style.overscrollBehaviorY = prevOverscroll
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [enabled])
}
