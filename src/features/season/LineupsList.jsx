import Pill from '../../components/ui/Pill'
import Crest from '../teams/Crest'
import '../teams/teams.css'
import { useSquad, usePlayerNames } from './useSquad'
import { ROLE_ORDER } from './xi-rules'

function Card({ auctionId, entry, team, mine }) {
  const squad = useSquad(auctionId, entry.hidden ? null : entry.teamId)
  const names = usePlayerNames(auctionId, entry.hidden ? [] : entry.playerIds, squad.byId, !squad.isPending)
  const players = entry.playerIds.map((id) => names.get(id)).filter(Boolean)
  const groups = ROLE_ORDER.map(([role, short]) => [short, players.filter((p) => p.role === role)]).filter(([, l]) => l.length)
  const unset = !entry.hidden && entry.playerIds.length === 0
  const tone = entry.hidden || unset ? 'muted' : entry.valid ? 'ok' : 'warn'
  const label = entry.hidden ? 'Hidden' : unset ? 'Not set' : entry.valid ? 'Valid' : 'Invalid'
  return (
    <li>
      <section className="xi-lc glass" aria-label={entry.teamName}>
        <header>
          {team ? <Crest team={team} size={36} /> : <span className="xi-nocrest" />}
          <strong className="ellipsis" title={entry.teamName}>{entry.teamName}{mine ? ' (you)' : ''}</strong>
          <Pill tone={tone}>{label}</Pill>
        </header>
        {entry.hidden ? (
          <p className="mini">Hidden until round locks</p>
        ) : (
          <>
            {entry.carriedFrom > 0 && <p className="mini">Carried from round {entry.carriedFrom}</p>}
            {!entry.valid && !unset && <p className="field-msg err">{Object.values(entry.errors || {})[0] || 'This XI breaks the lineup rules.'}</p>}
            {groups.length ? groups.map(([short, list]) => (
              <p key={short} className="xi-lg"><span className="label">{short}</span>{list.map((p) => `${p.name}${p.overseas ? ' (OS)' : ''}`).join(', ')}</p>
            )) : <p className="mini">No XI picked yet.</p>}
          </>
        )}
      </section>
    </li>
  )
}

export default function LineupsList({ auctionId, entries, teams, myTeamId }) {
  const byId = new Map((teams || []).map((t) => [t.id, t]))
  return (
    <ul className="xi-lists">
      {entries.map((e) => <Card key={e.teamId} auctionId={auctionId} entry={e} team={byId.get(e.teamId)} mine={e.teamId === myTeamId} />)}
    </ul>
  )
}
