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

  // The auction whose room the caller entered while it ran (cleared off /live).
  const [stayFor, setStayFor] = useState(null)
  const stayNow = onLive && (inRoom || stayFor === auctionId)
  const nextStay = stayNow ? auctionId : null
  if (nextStay !== stayFor) setStayFor(nextStay) // derived state, adjusted while rendering

  const allowed = inRoom || isAdmin || stayNow
  const want = inRoom || (onLive && allowed)

  const qc = useQueryClient()
  const { show } = useToast()
  // Tagged with its auction, so after a direct A -> B switch B never sees A's room.
  const [live, setLive] = useState(null)
  const runtime = live?.auctionId === auctionId ? live.rt : null

  useEffect(() => {
    if (!want) return undefined
    let cancelled = false
    let rt = null
    import('./live-runtime.js').then((m) => {
      if (cancelled) return
      rt = m.default({ auctionId, qc, toast: show })
      setLive({ auctionId, rt })
    }, (e) => {
      if (!cancelled) show({ tone: 'error', title: 'Could not load the live room.', body: e?.message })
    })
    return () => {
      cancelled = true
      rt?.stop()
      setLive((cur) => (cur?.rt === rt ? null : cur))
    }
  }, [want, auctionId, qc, show])

  const value = useMemo(() => ({ runtime, allowed }), [runtime, allowed])
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>
}
