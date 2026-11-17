import { useEffect, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatDate, formatTime } from '../../lib/format'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import Sheet from '../../components/ui/Sheet'
import Skeleton from '../../components/ui/Skeleton'
import { cbMatchesKey, cbUsageKey, getCbMatches, getCbUsage } from './season-api'

const SOFT = new Set(['NOT_CONFIGURED', 'QUOTA_EXHAUSTED'])

function useDebounced(value, ms) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

function Body({ auctionId, onPick, onClose }) {
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const q = useDebounced(text.trim(), 300)

  const matches = useQuery({
    queryKey: cbMatchesKey(auctionId, q),
    queryFn: ({ signal }) => getCbMatches(auctionId, { q }, signal),
    retry: false,
    placeholderData: keepPreviousData,
  })
  const usage = useQuery({ queryKey: cbUsageKey(auctionId), queryFn: ({ signal }) => getCbUsage(auctionId, signal), retry: false })
  const refresh = useMutation({
    mutationFn: () => getCbMatches(auctionId, { q, refresh: true }),
    meta: { silent: true },
    onSuccess: (data) => {
      qc.setQueryData(cbMatchesKey(auctionId, q), data)
      qc.invalidateQueries({ queryKey: cbUsageKey(auctionId) })
    },
    onSettled: () => setCool(true),
  })

  // A fetch that was not served from the server cache used one Cricbuzz call.
  const fresh = matches.data && matches.data.cached === false
  useEffect(() => {
    if (fresh) qc.invalidateQueries({ queryKey: cbUsageKey(auctionId) })
  }, [fresh, matches.dataUpdatedAt, qc, auctionId])
  const [cool, setCool] = useState(false)
  useEffect(() => {
    if (!cool) return undefined
    const t = setTimeout(() => setCool(false), 10_000)
    return () => clearTimeout(t)
  }, [cool])

  const err = refresh.error || matches.error
  const soft = err && SOFT.has(err.code)
  const list = matches.data?.matches || []
  const u = usage.data

  return (
    <div className="mp">
      <Field label="Search" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Series or team" maxLength={60} data-autofocus />
      <div className="mp-bar">
        <span className="mini num">
          {u ? `${u.calls} / ${u.quota} calls this month` : usage.isError ? 'Usage unavailable' : '...'}
        </span>
        <Button variant="ghost" size="sm" loading={refresh.isPending} disabled={cool || (soft && err.code === 'NOT_CONFIGURED')} onClick={() => refresh.mutate()}>{cool ? 'Refreshed' : 'Refresh'}</Button>
      </div>
      {err && (
        <p className={`field-msg err${soft ? ' mp-soft' : ''}`} role="alert">
          {err.message}{soft ? ' You can still fill the fixture in by hand.' : ''}
        </p>
      )}
      {matches.isPending ? (
        <div className="mp-list" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} h={64} r={12} />)}</div>
      ) : matches.isError ? (
        <div className="ws-form-foot">
          {!soft && <Button variant="ghost" onClick={() => matches.refetch()}>Retry</Button>}
          <Button variant="ghost" onClick={onClose}>Enter by hand</Button>
        </div>
      ) : list.length === 0 ? (
        <p className="mini">No matches found{q ? ` for "${q}"` : ''}.</p>
      ) : (
        <ul className="mp-list">
          {list.map((m) => (
            <li key={m.id}>
              <button type="button" className="mp-item" onClick={() => onPick(m)}>
                <span className="mp-series ellipsis">{m.seriesName}</span>
                <span className="mp-teams ellipsis">{m.team1?.short} v {m.team2?.short}{m.desc ? <small> · {m.desc}</small> : null}</span>
                <span className="mini ellipsis">{m.state} · {formatDate(m.startsAt)} · {formatTime(m.startsAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function MatchPicker({ auctionId, onPick, onClose }) {
  return (
    <Sheet open onClose={onClose} title="Cricbuzz match">
      <Body auctionId={auctionId} onPick={onPick} onClose={onClose} />
    </Sheet>
  )
}
