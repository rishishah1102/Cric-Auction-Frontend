import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import ErrorState from '../../components/ui/ErrorState'
import Pill from '../../components/ui/Pill'
import Sheet from '../../components/ui/Sheet'
import Skeleton from '../../components/ui/Skeleton'
import { useTeams } from '../teams/useTeams'
import { fixturePointsKey, fixturesKey, getFixturePoints, listFixtures } from './season-api'
import { FIXTURE_STATUS, SOURCE_PILL } from './season-format'
import { ROLE_ORDER } from './xi-rules'

const ROLE_SHORT = Object.fromEntries(ROLE_ORDER.map(([r, s]) => [r, s]))
const REASON = { unmatched: 'No match', ambiguous: 'More than one match', conflict: 'Conflict' }
const join = (...a) => a.filter(Boolean).join(' · ')
const PARTS = [['batting', 'Bat'], ['bowling', 'Bowl'], ['fielding', 'Field'], ['bonus', 'Bonus']]

function Row({ p, team }) {
  const b = p.breakdown
  const parts = b ? PARTS.filter(([k]) => b[k]) : []
  const details = b?.details || []
  return (
    <li className="fp-row">
      <div className="fp-main">
        <span className="pb-who">
          <strong className="ellipsis" title={p.name}>{p.name}</strong>
          <span className="mini ellipsis">{join(ROLE_SHORT[p.role] || p.role, team ? team.shortCode || team.name : '—')}</span>
        </span>
        <span className="tb-n tb-tot num">{p.points}</span>
      </div>
      {(parts.length > 0 || details.length > 0) && (
        <div className="fp-bd mini">
          {parts.length > 0 && <span>{parts.map(([k, l]) => `${l} ${b[k]}`).join(' · ')}</span>}
          {details.length > 0 && <span>{details.join(', ')}</span>}
        </div>
      )}
      {p.note && <div className="fp-bd mini">{p.note}</div>}
    </li>
  )
}

export default function FixturePointsSheet({ auctionId, fixtureId, isAdmin, base, onClose }) {
  const teams = useTeams(auctionId)
  const fixtures = useQuery({ queryKey: fixturesKey(auctionId), queryFn: ({ signal }) => listFixtures(auctionId, undefined, signal) })
  const q = useQuery({ queryKey: fixturePointsKey(auctionId, fixtureId), queryFn: ({ signal }) => getFixturePoints(auctionId, fixtureId, signal) })
  const fx = q.data?.fixture
  const title = fixtures.data?.find((f) => f.id === fixtureId)?.title
  const byTeam = new Map((teams.data || []).map((t) => [t.id, t]))
  const rows = [...(q.data?.points || [])].sort((a, b) => b.points - a.points)
  const unmatched = fx?.unmatched || []
  const [sLabel, sTone] = FIXTURE_STATUS[fx?.status] || [fx?.status, 'muted']
  const src = SOURCE_PILL[fx?.source]
  return (
    <Sheet open onClose={onClose} title={title || 'Fixture points'}>
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.isPending ? (
        <div aria-busy="true" aria-label="Loading points">{[0, 1, 2].map((i) => <Skeleton key={i} h={52} r={12} />)}</div>
      ) : (
        <div className="fp">
          <div className="fx-pills">
            {fx?.status && <Pill tone={sTone}>{sLabel}</Pill>}
            {src && <Pill tone={src[1]}>{src[0]}</Pill>}
          </div>
          {fx?.syncNote && <p className="mini">{fx.syncNote}</p>}
          {rows.length === 0 ? <p className="mini">No points recorded for this fixture yet.</p> : (
            <ul className="fp-list">{rows.map((p) => <Row key={p.playerId} p={p} team={p.teamId ? byTeam.get(p.teamId) : null} />)}</ul>
          )}
          {unmatched.length > 0 && (
            <section className="fp-un" aria-label="Unmatched names">
              <h3 className="label">Unmatched names</h3>
              <ul className="fp-list">
                {unmatched.map((u) => (
                  <li key={`${u.cricbuzzId}:${u.name}`} className="fp-row">
                    <div className="fp-main"><span className="pb-who"><strong className="ellipsis" title={u.name}>{u.name}</strong><span className="mini">{join(u.team, REASON[u.reason] || u.reason)}</span></span><span className="tb-n num">{u.points}</span></div>
                  </li>
                ))}
              </ul>
              {isAdmin && <Link to={`${base}/points?tab=enter&enterFixture=${encodeURIComponent(fixtureId)}`} className="btn ghost md"><span className="btn-label">Fix in Enter points</span></Link>}
            </section>
          )}
        </div>
      )}
    </Sheet>
  )
}
