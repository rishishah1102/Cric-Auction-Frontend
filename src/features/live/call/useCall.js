import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuction } from '../../workspace/workspace-context'
import { useLive, useLiveActions } from '../live-context'
import { getMediaToken } from './media-api'
import { useAutoLeave } from './useAutoLeave'

const toast = (tone, message) => window.dispatchEvent(new CustomEvent('cric:toast', { detail: { type: tone, message } }))
const MAX_REJOINS = 2 // per window
// Dev only: ?rejoinWindowMs=3000 shrinks the window so the budget can be tried quickly.
const REJOIN_WINDOW_MS = (import.meta.env.DEV && Number(new URLSearchParams(location.search).get('rejoinWindowMs'))) || 60_000
const NO_PEOPLE = []

// One LiveKit call for the room. LiveKit itself loads only when join() runs.
// States: idle | joining | in | left-hidden | error.
export function useCall() {
  const { auction } = useAuction()
  const auctionId = auction.id
  const { call } = useLiveActions()
  const connState = useLive((s) => s.conn.state)
  const configured = useLive((s) => s.media?.configured !== false)
  const project = useLive((s) => s.media?.project ?? null)
  const locked = useLive((s) => Boolean(s.media?.micsLocked))
  const mutedKey = useLive((s) => s.media?.muted?.key ?? null)
  const canAdmin = useLive((s) => Boolean(s.me?.canAdmin))

  const [state, setState] = useState('idle')
  const [unavailable, setUnavailable] = useState(false)
  const [error, setError] = useState(null)
  const [participants, setParticipants] = useState(NO_PEOPLE)
  const [self, setSelf] = useState({ mic: false, cam: false })

  const h = useRef({ handle: null, gen: 0, project: null, rejoinAt: [], busy: false, lk: null, state: 'idle' })
  const put = useCallback((v) => {
    h.current.state = v
    setState(v)
  }, [])
  const connectRef = useRef(null)
  const callRef = useRef(call)
  useEffect(() => { callRef.current = call })

  const micAllowed = canAdmin || !locked

  const onChange = useCallback((gen) => (room, event, info) => {
    const r = h.current
    if (gen !== r.gen) return
    if (event === 'disconnected') {
      r.handle = null
      setParticipants(NO_PEOPLE)
      setSelf({ mic: false, cam: false })
      callRef.current(false)
      const now = Date.now()
      r.rejoinAt = r.rejoinAt.filter((t) => now - t < REJOIN_WINDOW_MS)
      if (info.retry && r.rejoinAt.length < MAX_REJOINS) {
        r.rejoinAt.push(now)
        put('joining')
        setTimeout(() => { if (gen === r.gen) connectRef.current() }, 800 * r.rejoinAt.length)
      } else {
        put(info.reason === 'DUPLICATE_IDENTITY' ? 'idle' : 'error')
        setError(info.reason === 'DUPLICATE_IDENTITY' ? null : 'The call dropped.')
        if (info.reason === 'DUPLICATE_IDENTITY') toast('info', 'You joined the call from another tab.')
      }
      return
    }
    if (!r.lk) return
    setParticipants(r.lk.snapshot(room))
    setSelf({ mic: room.localParticipant.isMicrophoneEnabled, cam: room.localParticipant.isCameraEnabled })
  }, [put])

  // Fetches a token (always fresh: they last 15 minutes) and connects, falling back once
  // when the primary project cannot be reached and the server agrees it is down.
  const connect = useCallback(async (pre = null) => {
    const r = h.current
    const gen = ++r.gen
    r.busy = true
    put('joining')
    setError(null)
    try {
      let tok = pre || (await getMediaToken(auctionId))
      if (gen !== r.gen) return
      const lk = await import('../../../lib/livekit.js')
      if (gen !== r.gen) return
      r.lk = lk
      let handle
      try {
        handle = await lk.connectCall({ url: tok.url, token: tok.token, onChange: onChange(gen) })
      } catch (e) {
        if (gen !== r.gen || tok.project !== 'primary') throw e
        const next = await getMediaToken(auctionId, 'primary')
        if (gen !== r.gen) return
        tok = next
        handle = await lk.connectCall({ url: tok.url, token: tok.token, onChange: onChange(gen) })
      }
      if (gen !== r.gen) {
        handle.leave().catch(() => {})
        return
      }
      r.handle = handle
      r.project = tok.project
      setUnavailable(false)
      put('in')
      onChange(gen)(handle.room)
    } catch (e) {
      if (gen !== r.gen) return
      if (e?.code === 'MEDIA_UNAVAILABLE') {
        setUnavailable(true)
        put('idle')
      } else {
        put('error')
        setError(e?.code === 'UPSTREAM_UNAVAILABLE' ? "The call service isn't responding." : "Couldn't join the call.")
      }
    } finally {
      if (gen === r.gen) r.busy = false
    }
  }, [auctionId, onChange, put])
  useEffect(() => { connectRef.current = connect })

  const teardown = useCallback((next, tell = true) => {
    const r = h.current
    r.gen += 1 // also cancels a join still in flight
    r.busy = false
    const handle = r.handle
    r.handle = null
    setParticipants(NO_PEOPLE)
    setSelf({ mic: false, cam: false })
    put(next)
    if (handle) handle.leave().catch(() => {})
    if (tell) callRef.current(false)
  }, [put])

  // Dev only: acts like LiveKit giving up on the connection (for exercising the rejoin budget).
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined
    window.__cricCallDrop = () => {
      const r = h.current
      const handle = r.handle
      if (!handle) return false
      handle.leave().catch(() => {})
      onChange(r.gen)(handle.room, 'disconnected', { reason: 'UNKNOWN', retry: true })
      return true
    }
    return () => { delete window.__cricCallDrop }
  }, [onChange])

  const join = useCallback(() => {
    if (h.current.busy || h.current.handle) return
    connect()
  }, [connect])
  const leave = useCallback(() => teardown('idle'), [teardown])

  // The server counts a call per socket: say so again after the socket reopens.
  useEffect(() => {
    if (state === 'in' && connState === 'open') callRef.current(true)
  }, [state, connState])

  // No socket for good: leave the call too.
  useEffect(() => {
    if (connState === 'stopped' && h.current.state !== 'idle') teardown('idle', false)
  }, [connState, teardown])

  // Page leave, and unmount.
  useEffect(() => {
    const out = () => { if (h.current.state === 'joining' || h.current.state === 'in') teardown('idle') }
    window.addEventListener('pagehide', out)
    return () => {
      window.removeEventListener('pagehide', out)
      out()
    }
  }, [teardown])

  useAutoLeave(state === 'in', () => teardown('left-hidden'))

  // media.state with a new project (failover or an admin switch): fetch a fresh token and re-join once.
  // A mics-lock flip needs no new token: the server updates the permission of everyone in the call.
  useEffect(() => {
    const r = h.current
    if (state !== 'in' || !r.handle) return undefined
    let off = false
    getMediaToken(auctionId).then((tok) => {
      if (off || !h.current.handle || tok.project === h.current.project) return
      teardown('joining', false)
      connect(tok)
    }, () => {})
    return () => { off = true }
  }, [project]) // eslint-disable-line react-hooks/exhaustive-deps

  // Locked: nobody but admins keeps a mic on.
  useEffect(() => {
    if (state === 'in' && locked && !canAdmin) h.current.handle?.setMic(false).catch(() => {})
  }, [locked, canAdmin, state])

  // media.muted: the server muted every non-admin mic; admins are skipped by the server and are left alone.
  const seenMuted = useRef(mutedKey)
  useEffect(() => {
    if (mutedKey === seenMuted.current) return
    seenMuted.current = mutedKey
    if (!mutedKey || canAdmin || h.current.state !== 'in') return
    toast('info', 'An admin muted everyone.')
    h.current.handle?.setMic(false).catch(() => {})
  }, [mutedKey, canAdmin])

  const toggleMic = useCallback(() => {
    const handle = h.current.handle
    if (!handle) return
    if (!micAllowed) return toast('warn', 'Mics locked by an admin')
    handle.setMic(!handle.room.localParticipant.isMicrophoneEnabled).catch((e) => {
      toast('warn', /permission|denied|notallowed/i.test(`${e?.name} ${e?.message}`) ? "Couldn't use the microphone. Check the browser permission." : 'Mics locked by an admin')
    })
  }, [micAllowed])

  const toggleCam = useCallback(() => {
    const handle = h.current.handle
    if (!handle) return
    handle.setCam(!handle.room.localParticipant.isCameraEnabled).catch(() => toast('warn', "Couldn't use the camera. Check the browser permission."))
  }, [])

  const speaking = participants.some((p) => p.speaking && !p.local)

  return {
    state,
    unavailable: unavailable || !configured,
    error,
    mic: self.mic,
    cam: self.cam,
    micAllowed,
    join,
    leave,
    toggleMic,
    toggleCam,
    participants,
    speaking,
  }
}
