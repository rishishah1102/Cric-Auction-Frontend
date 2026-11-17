import { useEffect, useMemo, useState } from 'react'
import { useMatch } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useToast } from '../../components/ui/toast-context'
import { useAuction } from '../workspace/workspace-context'
import { LiveContext } from './live-context'

// Always-on and tiny: decides whether the room is wanted and lazy-loads the
// runtime (socket, store, cache bridge) only then. A hidden tab keeps the socket.
//
// /live guard: anyone may be there while the auction is live or paused; admins
// at any status (to go live from draft or ready). Someone who entered while it
// ran stays until they leave the route, so the end of the auction is seen.
export default function LiveProvider({ children }) {
  const { auction, isAdmin } = useAuction()
  const auctionId = auction.id
  const onLive = useMatch('/a/:auctionId/live') !== null
  const inRoom = auction.status === 'live' || auction.status === 'paused'

  const [stay, setStay] = useState(false)
  const stayNow = onLive && (inRoom || stay)
  if (stayNow !== stay) setStay(stayNow) // derived state, adjusted while rendering

  const allowed = inRoom || isAdmin || stayNow
  const want = inRoom || (onLive && allowed)

  const qc = useQueryClient()
  const { show } = useToast()
  const [runtime, setRuntime] = useState(null)

  useEffect(() => {
    if (!want) return undefined
    let cancelled = false
    let rt = null
    import('./live-runtime.js').then((m) => {
      if (cancelled) return
      rt = m.default({ auctionId, qc, toast: show })
      setRuntime(rt)
    }, (e) => {
      if (!cancelled) show({ tone: 'error', title: 'Could not load the live room.', body: e?.message })
    })
    return () => {
      cancelled = true
      rt?.stop()
      setRuntime(null)
    }
  }, [want, auctionId, qc, show])

  const value = useMemo(() => ({ runtime, allowed }), [runtime, allowed])
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>
}
