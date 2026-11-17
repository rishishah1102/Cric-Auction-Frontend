import { useContext, useEffect, useRef, useState } from 'react'
import { EMPTY_LIVE, LiveContext } from './live-context'
import { opMessage } from './op-errors'

let msgSeq = 0

// Runs live ops (bids, admin ops) once each. Every control has a key: it is
// busy from press to ack, and a second press while busy is ignored. Different
// keys stay independent. Nothing is ever resent; a rejection becomes `msg`.
//   hideMs: clear the message after this long (0 keeps it until the next op).
//   onError(message): extra side effect for a rejection (e.g. a toast).
export function useLiveOp({ hideMs = 0, onError } = {}) {
  const store = useContext(LiveContext).runtime?.store
  const inflight = useRef(new Set())
  const [busyKeys, setBusyKeys] = useState(() => new Set())
  const [msg, setMsg] = useState(null)
  const onErrorRef = useRef(onError)
  useEffect(() => { onErrorRef.current = onError })

  useEffect(() => {
    if (!msg || !hideMs) return undefined
    const t = setTimeout(() => setMsg((m) => (m === msg ? null : m)), hideMs)
    return () => clearTimeout(t)
  }, [msg, hideMs])

  // The store as it is right now (press time), not as of the last render.
  const getState = () => (store ? store.getState() : EMPTY_LIVE)

  const done = (key) => {
    inflight.current.delete(key)
    setBusyKeys((s) => {
      const n = new Set(s)
      n.delete(key)
      return n
    })
  }

  // send() performs the single request. ctx goes to opMessage (e.g. the sold bidId).
  // Resolves {ok, dup} on success, null on rejection or when ignored as busy.
  function run(key, op, send, ctx) {
    if (inflight.current.has(key)) return Promise.resolve(null)
    inflight.current.add(key)
    setBusyKeys((s) => new Set(s).add(key))
    setMsg(null)
    let p
    try {
      p = Promise.resolve(send())
    } catch (e) {
      p = Promise.reject(e)
    }
    return p.then(
      (res) => {
        done(key) // ok, or ok+dup: a duplicate is success, quietly
        return res
      },
      (err) => {
        done(key)
        const m = { ...opMessage(err, op, { ...ctx, state: getState() }), key, op, code: err?.code, id: ++msgSeq }
        setMsg(m)
        onErrorRef.current?.(m)
        return null
      },
    )
  }

  // A local message with no request (a guard stopped the press).
  const say = (key, m) => setMsg({ tone: 'warn', ...m, key, id: ++msgSeq })

  return {
    run,
    say,
    getState,
    msg,
    clear: () => setMsg(null),
    isBusy: (key) => busyKeys.has(key),
    anyBusy: busyKeys.size > 0,
  }
}
