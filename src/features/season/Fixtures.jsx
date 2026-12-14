import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { useToast } from '../../components/ui/toast-context'
import { formatDate, formatTime } from '../../lib/format'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Pill from '../../components/ui/Pill'
import Skeleton from '../../components/ui/Skeleton'
import Countdown from '../workspace/Countdown'
import { useAuction } from '../workspace/workspace-context'
import { fixturesKey, listFixtures, listRounds, roundsKey } from './season-api'
import { FIXTURE_STATUS, ROUND_STATUS, SOURCE_PILL, liveStatus, lockLabel, nextOpenRound, opensLabel } from './season-format'
import './season.css'

const RoundSheet = lazy(() => import('./RoundSheet'))
const FixtureSheet = lazy(() => import('./FixtureSheet'))

function FixtureRow({ fx, base, isAdmin, onEdit }) {
  const [sLabel, sTone] = FIXTURE_STATUS[fx.status] || [fx.status, 'muted']
  const src = SOURCE_PILL[fx.source]
  return (
    <li className="fx-row">
      <Link to={`${base}/points?fixture=${encodeURIComponent(fx.id)}`} className="fx-link">
        <span className="fx-num num">{fx.number}</span>
        <span className="fx-body">
          <strong className="ellipsis" title={fx.title}>{fx.title}</strong>
          <span className="mini ellipsis">
            {formatDate(fx.startsAt)} · {formatTime(fx.startsAt)}
            {fx.teams?.length === 2 ? ` · ${fx.teams[0]} v ${fx.teams[1]}` : ''}
          </span>
          <span className="fx-pills">
            <Pill tone={sTone}>{sLabel}</Pill>
            {src && <Pill tone={src[1]}>{src[0]}</Pill>}
          </span>
          {fx.syncNote && <small className="fx-note">{fx.syncNote}</small>}
        </span>
      </Link>
      {isAdmin && <Button variant="ghost" size="sm" className="fx-edit" aria-label={`Edit fixture ${fx.number}`} onClick={() => onEdit(fx)}>Edit</Button>}
    </li>
  )
}

function RoundCard({ round, fixtures, expanded, onToggle, base, isAdmin, onEditRound, onEditFixture, onAddFixture }) {
  const status = liveStatus(round)
  const [label, tone] = ROUND_STATUS[status] || [status, 'muted']
  const bodyId = `rd-${round.id}`
  return (
    <li>
      <section className="rc glass" aria-label={`Round ${round.number}`}>
        <div className="rc-head">
          <button type="button" className="rc-toggle" aria-expanded={expanded} aria-controls={bodyId} onClick={onToggle}>
            <span className="rc-title">
              <strong title={round.name}>Round {round.number} · {round.name}</strong>
              <span className="mini">{round.opensAt && status === 'soon' ? `XI ${opensLabel(round.opensAt).toLowerCase()} · ` : 'XI '}{lockLabel(round.locksAt).replace('Locks', 'closes')} · {fixtures.length} {fixtures.length === 1 ? 'match' : 'matches'}</span>
            </span>
            <Pill tone={tone}>{label}</Pill>
            <span className={`rc-chev${expanded ? ' on' : ''}`} aria-hidden="true">&#9662;</span>
          </button>
          {isAdmin && <Button variant="ghost" size="sm" aria-label={`Edit round ${round.number}`} onClick={onEditRound}>Edit</Button>}
        </div>
        {expanded && (
          <div id={bodyId} className="rc-body">
            {(status === 'open' || status === 'soon') && (
              <div className="rc-cd">
                <span className="mini">{status === 'soon' ? 'XI opens in' : 'XI closes in'}</span>
                <Countdown at={status === 'soon' ? round.opensAt : round.locksAt} />
              </div>
            )}
            {fixtures.length === 0 ? (
              <p className="mini rc-empty">No fixtures in this round yet.</p>
            ) : (
              <ul className="fx-list">
                {fixtures.map((fx) => <FixtureRow key={fx.id} fx={fx} base={base} isAdmin={isAdmin} onEdit={onEditFixture} />)}
              </ul>
            )}
            {isAdmin && <Button variant="ghost" size="sm" className="rc-add" onClick={onAddFixture}><Icon name="plus" size={16} />Fixture</Button>}
          </div>
        )}
      </section>
    </li>
  )
}

export default function Fixtures() {
  const { auction, isAdmin, base } = useAuction()
  const id = auction.id
  const rounds = useQuery({ queryKey: roundsKey(id), queryFn: ({ signal }) => listRounds(id, signal) })
  const fixtures = useQuery({ queryKey: fixturesKey(id), queryFn: ({ signal }) => listFixtures(id, undefined, signal) })
  // {kind: 'round'|'fixture', item?, roundId?}; epoch remounts a sheet for a fresh snapshot.
  const [sheet, setSheet] = useState(null)
  const sheetRef = useRef(sheet)
  useEffect(() => {
    sheetRef.current = sheet
  }, [sheet])
  const { show } = useToast()
  const [toggled, setToggled] = useState(() => new Set())

  const list = rounds.data
  const byRound = useMemo(() => {
    const m = new Map()
    for (const fx of fixtures.data || []) {
      if (!m.has(fx.roundId)) m.set(fx.roundId, [])
      m.get(fx.roundId).push(fx)
    }
    return m
  }, [fixtures.data])
  const taken = useMemo(() => new Set((fixtures.data || []).map((x) => x.cricbuzzMatchId).filter(Boolean)), [fixtures.data])
  const focus = useMemo(() => (list ? (nextOpenRound(list) || list[list.length - 1] || null) : null), [list])
  const nextNo = list?.length ? list[list.length - 1].number + 1 : 1
  const close = () => setSheet(null)
  // A save hit CONFLICT or NOT_FOUND: refetch, then re-pin the sheet to the fresh item (remount via epoch)
  // or close it when the item is gone.
  const onStale = async (message) => {
    const [r, f] = await Promise.all([rounds.refetch(), fixtures.refetch()])
    // Side effects stay outside the updater (StrictMode may run it twice).
    const s = sheetRef.current
    if (!s?.item) return
    const fresh = (s.kind === 'round' ? r.data : f.data)?.find((x) => x.id === s.item.id)
    if (!fresh) {
      show({ tone: 'warn', title: 'That item no longer exists.' })
      setSheet(null)
      return
    }
    show({ tone: 'warn', title: message || 'Someone changed this. Reloaded.' })
    setSheet((cur) => (cur?.item?.id === fresh.id ? { ...cur, item: fresh, epoch: (cur.epoch || 0) + 1 } : cur))
  }

  const failed = rounds.isError ? rounds : fixtures.isError ? fixtures : null
  return (
    <section className="fxp" aria-label="Fixtures">
      <div className="fxp-head">
        <h2 className="card-h">Fixtures</h2>
        <Pill>{list ? `${list.length} ${list.length === 1 ? 'round' : 'rounds'}` : '...'}</Pill>
        {isAdmin && (
          <div className="fxp-actions">
            <Button variant="ghost" size="sm" onClick={() => setSheet({ kind: 'round' })}><Icon name="plus" size={16} />Round</Button>
            <Button size="sm" disabled={!list?.length} onClick={() => setSheet({ kind: 'fixture' })}><Icon name="plus" size={16} />Fixture</Button>
          </div>
        )}
      </div>
      {rounds.isPending || fixtures.isPending ? (
        failed ? null : <div className="fxp-list" aria-busy="true" aria-label="Loading fixtures">{[0, 1].map((i) => <Skeleton key={i} h={96} r={14} />)}</div>
      ) : null}
      {failed ? (
        <ErrorState error={failed.error} onRetry={() => { rounds.refetch(); fixtures.refetch() }} />
      ) : list && fixtures.data ? (
        list.length === 0 ? (
          <EmptyState
            title="No rounds yet"
            body={isAdmin ? 'Add the first round. Owners set their XI before it locks.' : 'The admins have not set up the season yet.'}
            action={isAdmin && <Button onClick={() => setSheet({ kind: 'round' })}><Icon name="plus" size={18} />Add a round</Button>}
          />
        ) : (
          <ul className="fxp-list">
            {list.map((r) => (
              <RoundCard
                key={r.id}
                round={r}
                fixtures={byRound.get(r.id) || []}
                expanded={(focus?.id === r.id) !== toggled.has(r.id)}
                onToggle={() => setToggled((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n })}
                base={base}
                isAdmin={isAdmin}
                onEditRound={() => setSheet({ kind: 'round', item: r })}
                onEditFixture={(fx) => setSheet({ kind: 'fixture', item: fx })}
                onAddFixture={() => setSheet({ kind: 'fixture', roundId: r.id })}
              />
            ))}
          </ul>
        )
      ) : null}
      {isAdmin && sheet && (
        <Suspense fallback={null}>
          {sheet.kind === 'round' ? (
        <RoundSheet key={`${sheet.item?.id}:${sheet.epoch || 0}`} auctionId={id} round={sheet.item} onClose={close} onStale={onStale}
          fixtures={sheet.item ? byRound.get(sheet.item.id) || [] : []} taken={taken}
          nextHint={sheet.item || nextNo === 1 ? undefined : `Must lock after round ${nextNo - 1} locks.`} />
          ) : list && (
        <FixtureSheet key={`${sheet.item?.id}:${sheet.epoch || 0}`} auctionId={id} fixture={sheet.item} rounds={list}
          defaultRoundId={sheet.roundId || focus?.id} onClose={close} onStale={onStale} />
          )}
        </Suspense>
      )}
    </section>
  )
}
