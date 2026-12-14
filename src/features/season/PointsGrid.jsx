import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import Pager from '../../components/ui/Pager'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Skeleton from '../../components/ui/Skeleton'
import { teamVars } from '../../lib/color'
import TeamSwitch from './TeamSwitch'
import { getPointsGrid, listRounds, pointsGridKey, roundsKey } from './season-api'
import { activeRound } from './season-format'
import { ROLE_ORDER } from './xi-rules'

const ROLE_SHORT = Object.fromEntries(ROLE_ORDER.map(([r, s]) => [r, s]))
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' })
const PAGE = 15
const ALL = 'all'
const ANY_TEAM = '__any'
const UNSOLD = '__unsold'
const SORTS = [['earned', 'Earned'], ['benched', 'Benched'], ['total', 'Total']]

function ColHead({ c, onFixture, onRound }) {
  if (c.kind === 'round') {
    return (
      <th scope="col" className="pg-col">
        <button type="button" onClick={() => onRound(c.id)} title={`Show ${c.title} match by match`}>
          <b className="pg-r">R{c.number}</b>
        </button>
      </th>
    )
  }
  const [a, b] = c.teams.length === 2 ? c.teams : [c.title, '']
  const d = new Date(c.startsAt)
  return (
    <th scope="col" className={`pg-col${c.status === 'scored' ? ' done' : ''}`}>
      <button type="button" onClick={() => onFixture(c.id)} title={`${c.title}: see match points`}>
        <b>{a}</b>{b && <i>v</i>}{b && <b>{b}</b>}
        <small>{Number.isNaN(d.getTime()) ? '' : day.format(d)}</small>
      </button>
    </th>
  )
}

function SortHead({ k, label, sort, onSort }) {
  const on = sort === k
  return (
    <th scope="col" className={`pg-sum ${k}${on ? ' on' : ''}`} aria-sort={on ? 'descending' : 'none'}>
      <button type="button" onClick={() => onSort(k)}>{label}<span className="pg-arrow" aria-hidden="true">▼</span></button>
    </th>
  )
}

// Marks a horizontal scroller with data-l / data-r while it can scroll that way, so CSS can
// fade the edges and shadow the pinned column. Writes attributes directly: no re-renders.
function useEdges(dep) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const mark = () => {
      const max = el.scrollWidth - el.clientWidth
      el.parentElement?.toggleAttribute('data-l', el.scrollLeft > 2)
      el.parentElement?.toggleAttribute('data-r', el.scrollLeft < max - 2)
    }
    mark()
    el.addEventListener('scroll', mark, { passive: true })
    const ro = new ResizeObserver(mark)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => { el.removeEventListener('scroll', mark); ro.disconnect() }
  }, [dep])
  return ref
}

function XiDot({ xi }) {
  if (xi === null || xi === undefined) return null
  return <span className={`pg-xi${xi ? ' on' : ''}`} title={xi ? 'In the playing XI' : 'On the bench'}><span className="sr-only">{xi ? 'Playing XI, ' : 'Bench, '}</span></span>
}

// Players × fixtures (one round) or × rounds (season), with earned, benched and total.
// Every player shows from the start, with zeros until points come in.
export default function PointsGrid({ auctionId, teamId, meta, myTeam, onFixture, defaultRound = ALL, search = false }) {
  const [params, setParams] = useSearchParams()
  const rounds = useQuery({ queryKey: roundsKey(auctionId), queryFn: ({ signal }) => listRounds(auctionId, signal) })
  const list = useMemo(() => [...(rounds.data || [])].sort((a, b) => a.number - b.number), [rounds.data])
  const want = params.get('round')
  const roundId = useMemo(() => {
    if (want === ALL) return ''
    if (want && list.some((r) => r.id === want)) return want
    if (defaultRound === 'active') return activeRound(list)?.id || ''
    return ''
  }, [want, list, defaultRound])
  const waitRounds = defaultRound === 'active' && !want && rounds.isPending

  const q = useQuery({
    queryKey: pointsGridKey(auctionId, roundId || ALL, teamId || ALL),
    enabled: !waitRounds,
    queryFn: ({ signal }) => getPointsGrid(auctionId, { roundId: roundId || undefined, teamId }, signal),
    placeholderData: keepPreviousData,
    staleTime: 30000,
  })

  // Players: total first; the team page: earned first. Ties fall to total, earned, then benched.
  const [sort, setSort] = useState(teamId ? 'earned' : 'total')
  const [text, setText] = useState('')
  const [team, setTeam] = useState(ANY_TEAM)
  const [rawPage, setPage] = useState(0)
  const top = useRef(null)
  const scroller = useEdges(Boolean(q.data) && !q.isError)
  const find = useDeferredValue(text.trim().toLowerCase())
  const rows = useMemo(() => {
    const all = q.data?.players || []
    const kept = all.filter((p) => {
      if (team === UNSOLD ? p.teamId : team !== ANY_TEAM && p.teamId !== team) return false
      return !find || [p.name, p.realTeam, p.teamName].some((x) => x?.toLowerCase().includes(find))
    })
    return [...kept].sort((a, b) => b[sort] - a[sort] || b.total - a.total || b.earned - a.earned || b.benched - a.benched || a.name.localeCompare(b.name))
  }, [q.data, team, find, sort])

  // Players tab pages by 15; the team page shows its whole squad.
  const paged = !teamId
  const pages = paged ? Math.max(1, Math.ceil(rows.length / PAGE)) : 1
  const page = Math.min(rawPage, pages - 1)
  const shown = paged ? rows.slice(page * PAGE, page * PAGE + PAGE) : rows
  const turn = (n) => {
    setPage(n)
    const el = top.current
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  const setRound = (v) => { setPage(0); setParams((p) => { const n = new URLSearchParams(p); n.set('round', v || ALL); return n }, { replace: true }) }
  const roundOpts = useMemo(() => [{ id: ALL, name: 'All rounds' }, ...list.map((r) => ({ id: r.id, name: r.name }))], [list])
  const teamOpts = useMemo(() => [{ id: ANY_TEAM, name: 'All teams' }, ...[...meta.values()].map((t) => ({ id: t.id, name: t.name })), { id: UNSOLD, name: 'Unsold' }], [meta])
  const cols = useMemo(() => q.data?.columns || [], [q.data])
  const sums = useMemo(() => {
    const s = { cells: cols.map(() => 0), earned: 0, benched: 0, total: 0 }
    for (const p of rows) {
      p.cells.forEach((v, i) => { s.cells[i] += v })
      s.earned += p.earned; s.benched += p.benched; s.total += p.total
    }
    return s
  }, [rows, cols])

  return (
    <div className="pg" ref={top}>
      <div className="pg-tools">
        {search && (
          <label className="pg-search">
            <Icon name="search" size={16} />
            <span className="sr-only">Search players</span>
            <input type="search" value={text} maxLength={60} placeholder="Player, IPL side or team" onChange={(e) => { setText(e.target.value); setPage(0) }} />
            {text && <button type="button" className="pg-clear" onClick={() => setText('')} aria-label="Clear search"><Icon name="close" size={14} /></button>}
          </label>
        )}
        <TeamSwitch label="Round" teams={roundOpts} value={roundId || ALL} onChange={(v) => setRound(v === ALL ? '' : v)} />
        {!teamId && <TeamSwitch label="Team" teams={teamOpts} value={team} onChange={(v) => { setTeam(v); setPage(0) }} />}
      </div>
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <div aria-busy="true" aria-label="Loading points" className="pg-load">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} h={48} r={10} />)}</div>
      ) : (
        <>
          <p className="mini pg-hint">
            {roundId ? 'Points per match in this round. Faded zeros: the player’s side isn’t in that match. Tap a match for its scorecard.' : 'Points per round. Tap a round to see it match by match.'}
            {' '}Earned counts XI points, Benched the bench.
            <span className="pg-swipe"> Swipe the table sideways for more.</span>
          </p>
          <div className={`pg-frame${q.isPlaceholderData ? ' stale' : ''}`}>
          <div className="pg-scroll" ref={scroller}>
            <table className="pg-table">
              <thead>
                <tr>
                  <th scope="col" className="pg-first">Player</th>
                  {cols.map((c) => <ColHead key={c.id} c={c} onFixture={onFixture} onRound={setRound} />)}
                  {SORTS.map(([k, l]) => <SortHead key={k} k={k} label={l} sort={sort} onSort={(k) => { setSort(k); setPage(0) }} />)}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr><td colSpan={cols.length + 4} className="pg-none mini">{text ? 'No player has that name.' : 'No players yet.'}</td></tr>
                )}
                {shown.map((p, i) => {
                  const m = p.teamId ? meta.get(p.teamId) : null
                  return (
                    <tr key={`${page}-${p.playerId}`} className={`pg-row${p.teamId && p.teamId === myTeam && !teamId ? ' mine' : ''}`} style={{ ...teamVars(m?.color), '--i': i }}>
                      <th scope="row" className="pg-first">
                        <span className="pg-who">
                          <b className="ellipsis" title={p.name}><XiDot xi={p.xi} />{p.name}</b>
                          <small className="ellipsis">
                            {[ROLE_SHORT[p.role] || p.role, p.realTeam].filter(Boolean).join(' · ')}
                            {!teamId && <>{' · '}<span className={p.teamId ? 'pg-team' : 'pg-unsold'}>{p.teamId ? (m?.shortCode || p.teamName) : 'Unsold'}</span></>}
                          </small>
                        </span>
                      </th>
                      {p.cells.map((v, j) => {
                        const off = p.plays && !p.plays[j] && v === 0
                        return <td key={cols[j].id} className={`pg-n num ${off ? 'off' : v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero'}`}>{v}</td>
                      })}
                      <td className="pg-n pg-s earned num">{p.earned}</td>
                      <td className="pg-n pg-s benched num">{p.benched}</td>
                      <td className="pg-n pg-s total num">{p.total}</td>
                    </tr>
                  )
                })}
              </tbody>
              {teamId && rows.length > 0 && (
                <tfoot>
                  <tr>
                    <th scope="row" className="pg-first">Team total</th>
                    {sums.cells.map((v, j) => <td key={cols[j].id} className="pg-n num">{v}</td>)}
                    <td className="pg-n pg-s earned num">{sums.earned}</td>
                    <td className="pg-n pg-s benched num">{sums.benched}</td>
                    <td className="pg-n pg-s total num">{sums.total}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          </div>
          {paged && rows.length > 0 && (
            <div className="pg-foot">
              <span className="mini num">{page * PAGE + 1}–{page * PAGE + shown.length} of {rows.length} players</span>
              <Pager page={page} total={pages} onPage={turn} label="Player pages" />
            </div>
          )}
        </>
      )}
    </div>
  )
}
