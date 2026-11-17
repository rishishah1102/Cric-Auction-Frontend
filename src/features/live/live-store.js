import { EMPTY_LIVE } from './live-context'

// Live-room state: an external store fed by socket events, read with
// useSyncExternalStore. reduce() is pure; apply() also enforces seq/epoch order.

const MAX_BIDS = 20
const MAX_REACTIONS = 12
const NO_SCENE = EMPTY_LIVE.scene

function teamMap(list) {
  const teams = {}
  const teamOrder = []
  for (const t of list || []) {
    teams[t.id] = t
    teamOrder.push(t.id)
  }
  return { teams, teamOrder }
}

function withTeam(state, team) {
  if (!team) return null
  const known = Object.prototype.hasOwnProperty.call(state.teams, team.id)
  return {
    teams: { ...state.teams, [team.id]: team },
    teamOrder: known ? state.teamOrder : [...state.teamOrder, team.id],
  }
}

const patchAuction = (state, patch) => (state.auction ? { ...state, auction: { ...state.auction, ...patch } } : state)

// Full room state from a snapshot (socket) or the REST seed.
function fromSnapshot(state, d, epoch, seq) {
  return {
    ...EMPTY_LIVE,
    conn: state.conn,
    reactions: state.reactions,
    epoch,
    seq,
    auction: d.auction || null,
    lot: d.lot || null,
    lastClosed: d.lastClosed || null,
    ...teamMap(d.teams),
    me: d.me || null,
    presence: d.presence || null,
    media: d.media || null,
  }
}

export function reduce(state, msg) {
  const d = msg.data || {}
  switch (msg.t) {
    case 'snapshot':
      return fromSnapshot(state, d, msg.epoch, msg.seq)
    case 'seed':
      return fromSnapshot(state, d, null, null)
    case 'presence':
      return { ...state, presence: d }
    case 'react': {
      const r = { id: `${msg.epoch}-${msg.seq}`, userId: d.userId, name: d.name, emoji: d.emoji }
      return { ...state, reactions: [...state.reactions, r].slice(-MAX_REACTIONS) }
    }
    case 'auction.live':
      return patchAuction(state, { status: 'live', pausedAt: null })
    case 'lot.paused':
      return patchAuction(state, { status: 'paused', pausedAt: d.pausedAt ?? null })
    case 'lot.resumed':
      return patchAuction(state, { status: 'live', pausedAt: null })
    case 'lot.opened':
      return {
        ...state,
        lot: d.lot || null,
        lastClosed: d.lot ? null : state.lastClosed, // the server clears it when a lot opens
        ...(d.teams ? teamMap(d.teams) : null),
        scene: d.lot ? { kind: 'walkout', key: d.lot.id, data: d.lot.player } : state.scene,
      }
    case 'bid': {
      if (!state.lot || !d.bid) return state
      const bids = [d.bid, ...state.lot.bids.filter((b) => b.id !== d.bid.id)].slice(0, MAX_BIDS)
      return { ...state, lot: { ...state.lot, top: d.top ?? null, nextMin: d.nextMin, bids } }
    }
    case 'bid.undone': {
      if (!state.lot) return state
      const bids = state.lot.bids.filter((b) => b.id !== d.bidId)
      return { ...state, lot: { ...state.lot, top: d.top ?? null, nextMin: d.nextMin, bids } }
    }
    case 'lot.sold': {
      const lastClosed = {
        lotId: d.lotId, lotNo: d.lotNo, playerId: d.playerId, playerName: d.playerName,
        status: 'sold', teamId: d.teamId, price: d.price,
      }
      const next = { ...state, lot: null, lastClosed, ...withTeam(state, d.team), scene: { kind: 'sold', key: d.lotId, data: d } }
      return d.counts ? patchAuction(next, { counts: d.counts }) : next
    }
    case 'lot.unsold': {
      const lastClosed = {
        lotId: d.lotId, lotNo: d.lotNo, playerId: d.playerId, playerName: d.playerName,
        status: 'unsold', teamId: null, price: 0,
      }
      const next = { ...state, lot: null, lastClosed, scene: { kind: 'unsold', key: d.lotId, data: d } }
      return d.counts ? patchAuction(next, { counts: d.counts }) : next
    }
    case 'lot.skipped':
      return { ...state, lot: null, lastClosed: null }
    case 'sale.undone': {
      const next = { ...state, lot: d.lot || null, lastClosed: null, ...withTeam(state, d.team), scene: NO_SCENE }
      return d.counts ? patchAuction(next, { counts: d.counts }) : next
    }
    case 'round.unsold': {
      if (!state.auction) return state
      const counts = state.auction.counts || {}
      return patchAuction(state, { round: 'unsold', counts: { ...counts, unsold: Math.max(0, (counts.unsold || 0) - (d.count || 0)) } })
    }
    case 'auction.ended':
      return { ...patchAuction(state, { status: 'completed', pausedAt: null }), lot: null }
    case 'teams.updated':
      return d.teams ? { ...state, ...teamMap(d.teams) } : state
    case 'media.state':
      return { ...state, media: { ...state.media, project: d.project, micsLocked: d.micsLocked } }
    case 'media.muted':
      return { ...state, media: { ...state.media, muted: { key: `${msg.epoch}-${msg.seq}`, ...d } } }
    case 'server.restarting':
      return { ...state, conn: { ...state.conn, reason: 'restarting' } }
    default:
      return state
  }
}

let markSeq = 0

export function createLiveStore() {
  let state = EMPTY_LIVE
  const listeners = new Set()

  const set = (next) => {
    if (next === state) return
    state = next
    listeners.forEach((fn) => fn())
  }

  return {
    getState: () => state,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    // Returns 'ok' | 'stale' (old seq, ignored) | 'gap' (dropped; resync needed) | 'early' (no baseline yet).
    apply(msg) {
      if (msg.t === 'snapshot') {
        set(reduce(state, msg))
        return 'ok'
      }
      if (msg.t === 'seed') {
        if (state.epoch !== null) return 'stale' // the socket snapshot won the race
        set(reduce(state, msg))
        return 'ok'
      }
      if (state.epoch === null) return 'early'
      if (msg.epoch !== state.epoch) return 'gap'
      if (msg.seq <= state.seq) return 'stale'
      if (msg.seq !== state.seq + 1) return 'gap'
      set({ ...reduce(state, msg), seq: msg.seq })
      return 'ok'
    },
    setConn(conn) {
      const reason = conn.reason ?? (state.conn.reason === 'restarting' && conn.state !== 'open' ? 'restarting' : null)
      set({ ...state, conn: { ...conn, reason } })
    },
    // Out-of-band markers. 'muted': a mute-all landed. 'seqGap' (DEV): pretend 2 events
    // were missed (stored seq moves back by 2), so the next event is a gap and asks for a resync.
    mark(kind, data) {
      if (kind === 'muted') set({ ...state, media: { ...state.media, muted: { key: `m${++markSeq}`, ...data } } })
      else if (kind === 'seqGap' && import.meta.env.DEV && state.seq !== null) set({ ...state, seq: state.seq - 2 })
    },
  }
}
