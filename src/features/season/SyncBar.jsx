import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/toast-context'
import { formatDate, formatRelative, formatTime } from '../../lib/format'
import { fixturesKey, getSeasonStatus, invalidateSeason, listFixtures, seasonStatusKey, syncNow } from './season-api'

const MappingSheet = lazy(() => import('./MappingSheet'))
const POLL_MS = 3000
const POLL_MAX_MS = 120000
const TRIGGER = { admin: 'by an admin', cron: 'automatically', ticker: 'automatically', lazy: 'automatically', mapping: 'after a name mapping' }
const when = (d) => `${formatDate(d)} ${formatTime(d)}`

function SyncIcon({ spin }) {
  return (
    <svg className={`sb-ic${spin ? ' spin' : ''}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 0 1-15.4 6.4L3 16" /><path d="M3 21v-5h5" /><path d="M3 12a9 9 0 0 1 15.4-6.4L21 8" /><path d="M21 3v5h-5" />
    </svg>
  )
}

// Admin bar on Points: when points last came in, a Sync points button that fetches every
// finished match now, and a chip for scorecard names that still need mapping.
export default function SyncBar({ auctionId }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const [now, setNow] = useState(() => Date.now())
  const [mapping, setMapping] = useState(false)
  const [result, setResult] = useState(null)
  const since = useRef(0)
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
  const fixtures = useQuery({ queryKey: fixturesKey(auctionId), queryFn: ({ signal }) => listFixtures(auctionId, undefined, signal) })
  const s = status.data
  const running = Boolean(s?.running)

  // A run that was going finished: refresh every table once.
  const was = useRef(false)
  useEffect(() => {
    if (running) was.current = true
    else if (was.current && status.isSuccess) { was.current = false; invalidateSeason(qc, auctionId) }
  }, [running, status.isSuccess, qc, auctionId])
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const unmatched = useMemo(() => {
    const seen = new Map()
    for (const f of fixtures.data || []) for (const u of f.unmatched || []) { const k = `${u.cricbuzzId}:${u.name}`; if (!seen.has(k)) seen.set(k, u) }
    return [...seen.values()]
  }, [fixtures.data])

  const sync = useMutation({
    mutationFn: () => syncNow(auctionId),
    meta: { silent: true },
    onSuccess: async (r) => {
      if (r?.running) {
        show({ tone: 'warn', title: 'A sync is already running. The tables update when it ends.' })
        qc.invalidateQueries({ queryKey: seasonStatusKey(auctionId) })
        return
      }
      await invalidateSeason(qc, auctionId)
      setResult(r)
      const n = (r?.applied || 0) + (r?.corrected || 0)
      show({ tone: n ? 'ok' : 'info', title: n ? `Points updated for ${n} ${n === 1 ? 'match' : 'matches'}.` : 'Nothing new to update.' })
    },
    onError: (e) => show({ tone: 'error', title: e.message }),
  })
  const busy = sync.isPending || running

  if (status.isError && status.error.status === 404) return null
  const u = s?.usage
  const last = s?.lastSyncAt
  const notes = (result?.notes || []).filter(Boolean)
  const n = result ? (result.applied || 0) + (result.corrected || 0) : 0
  return (
    <section className={`sb glass${busy ? ' busy' : ''}`} aria-label="Points sync">
      <div className="sb-main">
        <span className="sb-badge"><SyncIcon spin={busy} /></span>
        <div className="sb-text" role="status" aria-live="polite">
          <b>{busy ? 'Syncing points from Cricbuzz…' : last ? `Last synced ${formatRelative(last, now)}` : 'Not synced yet'}</b>
          <small>
            {busy ? 'Finished matches are being scored. The tables update by themselves.'
              : [s?.lastTrigger && last ? `Ran ${TRIGGER[s.lastTrigger] || ''}` : '', s?.nextDueAt ? `next automatic check ${when(s.nextDueAt)}` : 'Finished matches are scored automatically'].filter(Boolean).join(' · ')}
          </small>
        </div>
        <Button className="sb-btn" loading={busy} disabled={busy} onClick={() => { setResult(null); sync.mutate() }}>
          {busy ? 'Syncing' : 'Sync points'}
        </Button>
      </div>
      {(result || unmatched.length > 0 || (u && typeof u.calls === 'number')) && (
        <div className="sb-foot">
          {result && (
            <span className={`sb-res${n ? ' ok' : ''}`}>
              {n ? `Updated ${n} ${n === 1 ? 'match' : 'matches'}` : 'No finished match was waiting'}
              {result.pending > 0 && ` · ${result.pending} not ready yet`}
            </span>
          )}
          {unmatched.length > 0 && (
            <button type="button" className="sb-chip" onClick={() => setMapping(true)}>
              <span className="sb-dot" aria-hidden="true" />{unmatched.length} {unmatched.length === 1 ? 'name' : 'names'} not matched to players · Fix
            </button>
          )}
          {u && typeof u.calls === 'number' && <span className="sb-use mini num">Cricbuzz {u.calls}/{u.quota} calls this month</span>}
        </div>
      )}
      {notes.length > 0 && <ul className="sb-notes mini">{notes.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      {mapping && (
        <Suspense fallback={null}>
          <MappingSheet auctionId={auctionId} unmatched={unmatched} onClose={() => setMapping(false)}
            onDone={(r) => { setMapping(false); invalidateSeason(qc, auctionId); const k = r?.reapplied?.length || 0; show({ tone: 'ok', title: k ? `Names saved. Re-scored ${k} ${k === 1 ? 'match' : 'matches'}.` : 'Names saved.' }) }} />
        </Suspense>
      )}
    </section>
  )
}
