import { useEffect, useState } from 'react'
import { useLive } from './live-context'

// The scene of one of `kinds` that arrived after this component mounted, for
// `ms` milliseconds; else null. A scene already in the store at mount (an old
// walk-out seen again on return to the route) is never replayed, and neither
// is a snapshot (it resets the scene). Scenes are new objects per event.
export function useScene(kinds, ms) {
  const scene = useLive((s) => s.scene)
  const [initial] = useState(scene)
  const [done, setDone] = useState(null)
  const fresh = kinds.includes(scene.kind) && scene !== initial && scene !== done
  useEffect(() => {
    if (!fresh) return undefined
    const t = setTimeout(() => setDone(scene), ms)
    return () => clearTimeout(t)
  }, [fresh, scene, ms])
  return fresh ? scene : null
}
