import { api, freshAccessToken } from '../../lib/api'
import { createLiveSocket, liveSocketUrl } from '../../lib/ws'
import { MINE_KEY } from '../lobby/useMyAuctions'
import { auctionKey, hubKey, liveKey, playersKey, teamsKey } from '../workspace/workspace-context'
import { createLiveStore } from './live-store'
import { fromCents, toCents } from './money'

// Dynamic chunk: socket + store + query-cache bridge for one auction's room.
// Loaded by LiveProvider only while the room is wanted.

const REFRESH_EVENTS = new Set(['lot.sold', 'lot.unsold', 'sale.undone', 'teams.updated', 'round.unsold', 'auction.live', 'auction.ended'])
const INVALIDATE_MS = 1500

export default function startLive({ auctionId, qc, toast }) {
  const store = createLiveStore()
  let stopped = false
  let resyncAsked = false
  let handledCloses = 0
  let rolePending = false // a 4409 arrived; tell the user once the new snapshot shows the outcome

  // Debounced (trailing) refetch of the lists the room changes.
  let invTimer = null
  const invalidateLists = () => {
    clearTimeout(invTimer)
    invTimer = setTimeout(() => {
      invTimer = null
      for (const key of [teamsKey(auctionId), playersKey(auctionId), hubKey(auctionId)]) qc.invalidateQueries({ queryKey: key })
    }, INVALIDATE_MS)
  }

  // Mirror status and counts into the workspace queries, so tabs and the hub follow the room.
  let bridged = null
  const bridgeAuction = () => {
    const a = store.getState().auction
    if (!a || (bridged && bridged.status === a.status && bridged.counts === a.counts)) return
    bridged = { status: a.status, counts: a.counts }
    qc.setQueryData(auctionKey(auctionId), (old) =>
      old ? { ...old, status: a.status, ...(a.counts ? { counts: { ...old.counts, ...a.counts } } : null) } : old)
    qc.setQueryData(MINE_KEY, (rows) =>
      Array.isArray(rows) ? rows.map((r) => (r.id === auctionId && r.status !== a.status ? { ...r, status: a.status } : r)) : rows)
  }

  const askResync = () => {
    if (resyncAsked) return
    resyncAsked = sock.fire({ t: 'resync' })
  }

  const onMessage = (msg) => {
    if (stopped) return
    const verdict = store.apply(msg)
    if (msg.t === 'snapshot') {
      resyncAsked = false
      bridgeAuction()
      if (rolePending) {
        rolePending = false
        toast?.({ tone: 'info', title: 'Your role changed.' })
      }
      return
    }
    if (verdict === 'gap') return askResync()
    if (verdict !== 'ok') return
    if (msg.t === 'resync') return askResync()
    bridgeAuction()
    if (REFRESH_EVENTS.has(msg.t)) invalidateLists()
  }

  const onStatus = (st) => {
    if (stopped) return
    store.setConn(st)
    if (st.closes === handledCloses) return
    handledCloses = st.closes
    if (st.code === 4409) {
      // Membership changed: a new role, or removal (then the reconnect ends in 4404).
      rolePending = true
      qc.invalidateQueries({ queryKey: MINE_KEY })
      qc.invalidateQueries({ queryKey: auctionKey(auctionId), exact: true })
    } else if (st.code === 4404) {
      if (rolePending) toast?.({ tone: 'info', title: 'You no longer have access to this auction.' })
      rolePending = false
      qc.invalidateQueries({ queryKey: MINE_KEY })
    }
  }

  const sock = createLiveSocket({
    url: liveSocketUrl(),
    auctionId,
    getToken: () => freshAccessToken(120_000),
    onMessage,
    onStatus,
  })

  // REST seed: shows the room before the socket snapshot lands. Display only.
  const ctrl = new AbortController()
  qc.setQueryDefaults(liveKey(auctionId), { staleTime: Infinity, refetchOnWindowFocus: false })
  qc.fetchQuery({
    queryKey: liveKey(auctionId),
    queryFn: ({ signal }) => api(`/auctions/${encodeURIComponent(auctionId)}/live`, { signal }),
    retry: false,
  }).then((data) => {
    if (!stopped && !ctrl.signal.aborted && data && typeof data === 'object') store.apply({ t: 'seed', data })
  }, () => {})

  const actions = {
    // Amount in crore; sent as a 2-decimal number. Owners may omit teamId.
    bid(amountCr, teamId) {
      const lotId = store.getState().lot?.id
      const msg = { t: 'bid', lotId, amount: fromCents(toCents(amountCr)) }
      if (teamId) msg.teamId = teamId
      return sock.request(msg)
    },
    // args are sent as given (e.g. sold's bidId as the admin saw it); never resent.
    admin(op, args) {
      return sock.request({ ...args, t: 'admin', op })
    },
    react: (emoji) => sock.fire({ t: 'react', emoji }),
    call: (on) => sock.fire({ t: 'call', on: !!on }),
    resync: () => sock.fire({ t: 'resync' }),
    retry: () => sock.retryNow(),
  }

  if (import.meta.env.DEV) window.__cricLive = { store, actions }

  function stop() {
    if (stopped) return
    stopped = true
    ctrl.abort()
    clearTimeout(invTimer)
    sock.close()
    // The next visit seeds from the server again, not from this room's past.
    qc.removeQueries({ queryKey: liveKey(auctionId), exact: true })
    if (import.meta.env.DEV && window.__cricLive?.store === store) delete window.__cricLive
  }

  return { store, actions, stop }
}
