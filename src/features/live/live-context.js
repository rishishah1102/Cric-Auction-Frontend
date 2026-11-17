import { createContext, useContext, useSyncExternalStore } from 'react'

// {runtime: {store, actions} | null, allowed: boolean}
export const LiveContext = createContext({ runtime: null, allowed: false })

const CONN = { state: 'idle', code: null, reason: null, attempt: 0, retryAt: null, closes: 0 }

// The store's starting state; also what selectors see before the runtime loads.
export const EMPTY_LIVE = Object.freeze({
  conn: CONN,
  epoch: null,
  seq: null,
  auction: null,
  lot: null,
  lastClosed: null,
  teams: {},
  teamOrder: [],
  me: null,
  presence: null,
  media: null,
  reactions: [],
  scene: { kind: null, key: null, data: null },
})

const noSub = () => () => {}
const notReady = () => Promise.reject(Object.assign(new Error('Not connected to the room right now.'), { code: 'NOT_CONNECTED', fields: {} }))
const IDLE_ACTIONS = { bid: notReady, admin: notReady, react: () => false, call: () => false, resync: () => false }

// selector(state) must return a primitive or a reference held by the state.
export function useLive(selector) {
  const store = useContext(LiveContext).runtime?.store
  const read = () => selector(store ? store.getState() : EMPTY_LIVE)
  return useSyncExternalStore(store ? store.subscribe : noSub, read, read)
}

export function useLiveActions() {
  return useContext(LiveContext).runtime?.actions || IDLE_ACTIONS
}

// True once the room has data to show (REST seed or socket snapshot).
export function useLiveReady() {
  return useLive((s) => s.auction !== null)
}

// False when the caller may not be on /live (see LiveProvider).
export function useLiveAllowed() {
  return useContext(LiveContext).allowed
}
