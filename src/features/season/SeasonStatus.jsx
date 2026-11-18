import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatDate, formatRelative, formatTime } from '../../lib/format'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/toast-context'
import { getSeasonStatus, invalidateSeason, seasonStatusKey, standingsKey, syncNow } from './season-api'

const POLL_MS = 3000
const POLL_MAX_MS = 120000
const TRIGGER = { admin: 'by an admin', cron: 'on schedule', lazy: 'when someone opened the table', ticker: 'on schedule', mapping: 'after a name mapping' }
const when = (d) => (d ? `${formatDate(d)} ${formatTime(d)}` : '')

export default function SeasonStatus({ auctionId }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const [hidden, setHidden] = useState(false) // the endpoints are not there (404)
  const since = useRef(0)
  const [giveUp, setGiveUp] = useState(false)

  const status = useQuery({
    queryKey: seasonStatusKey(auctionId),
    queryFn: ({ signal }) => getSeasonStatus(auctionId, signal),
    retry: false,
    staleTime: 15000,
    refetchInterval: (query) => {
      if (!query.state.data?.running) { since.current = 0; return false }
      if (!since.current) since.current = Date.now()
      return Date.now() - since.current < POLL_MAX_MS ? POLL_MS : false
    },
  })
  const s = status.data
  const running = Boolean(s?.running)
  const notThere = status.isError && status.error.status === 404

  // A run we saw going finished: refresh everything once.
  const wasRunning = useRef(false)
  useEffect(() => {
    if (running) wasRunning.current = true
    else if (wasRunning.current && status.isSuccess) {
      wasRunning.current = false
      invalidateSeason(qc, auctionId)
    }
  }, [running, status.isSuccess, qc, auctionId])
  // The standings sync line reads its own query: refresh it whenever the last-sync time moves.
  const lastSync = s?.lastSyncAt
  const seenSync = useRef(lastSync)
  useEffect(() => {
    if (lastSync !== seenSync.current) {
      seenSync.current = lastSync
      qc.invalidateQueries({ queryKey: standingsKey(auctionId) })
    }
  }, [lastSync, qc, auctionId])
  // Stop polling messaging at the cap.
  useEffect(() => {
    if (!running) return undefined
    const t = setTimeout(() => setGiveUp(true), POLL_MAX_MS)
    return () => { clearTimeout(t); setGiveUp(false) }
  }, [running])

  const sync = useMutation({
    mutationFn: () => syncNow(auctionId),
    meta: { silent: true },
    onSuccess: (r) => {
      if (r?.running) {
        show({ tone: 'warn', title: 'Sync already running.' })
        qc.invalidateQueries({ queryKey: seasonStatusKey(auctionId) })
        return
      }
      show({ tone: 'ok', title: 'Sync finished.' })
      qc.invalidateQueries({ queryKey: standingsKey(auctionId) })
      invalidateSeason(qc, auctionId)
    },
    onError: (e) => {
      if (e.status === 404) { setHidden(true); return }
      show({ tone: 'err', title: e.message })
    },
  })

  if (hidden || notThere) return null
  if (status.isPending) return <div className="ss card" aria-busy="true"><p className="mini">Loading sync status...</p></div>
  if (status.isError) return <div className="ss card"><p className="field-msg err" role="alert">{status.error.message}</p><Button variant="ghost" size="sm" onClick={() => status.refetch()}>Retry</Button></div>

  const rep = s.lastReport
  const u = s.usage
  const busy = sync.isPending || (running && !giveUp)
  return (
    <section className="ss card" aria-label="Season sync">
      <div className="cb-head">
        <h3 className="card-h">Sync</h3>
        <Button size="sm" loading={busy} onClick={() => sync.mutate()} disabled={busy}>{busy ? 'Syncing' : 'Sync now'}</Button>
      </div>
      <p className="mini" role="status">
        {busy ? 'Sync running. This updates by itself.' : s.lastSyncAt ? `Last synced ${formatRelative(s.lastSyncAt)}${s.lastTrigger ? ` ${TRIGGER[s.lastTrigger] || ''}` : ''}.` : 'Not synced yet.'}
        {giveUp && ' Still running after 2 minutes. Check back later.'}
      </p>
      {s.nextDueAt && <p className="mini">Next automatic sync {when(s.nextDueAt)}.</p>}
      {rep && (
        <p className="mini num">
          Last run: {rep.processed ?? 0} processed, {rep.applied ?? 0} applied, {rep.pending ?? 0} pending
          {Array.isArray(rep.notes) && rep.notes.length > 0 ? `. ${rep.notes.join(' ')}` : typeof rep.notes === 'string' && rep.notes ? `. ${rep.notes}` : ''}
        </p>
      )}
      {u && typeof u.calls === 'number' && <p className="mini num">Cricbuzz: {u.calls} of {u.quota} calls used this month.</p>}
    </section>
  )
}
