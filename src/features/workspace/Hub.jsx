import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { formatCr, formatDate, formatRelative, formatTime } from '../../lib/format'
import Avatar from '../../components/ui/Avatar'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Money from '../../components/ui/Money'
import Skeleton from '../../components/ui/Skeleton'
import Countdown from './Countdown'
import DeleteAuction from './DeleteAuction'
import { hubKey, useAuction } from './workspace-context'
import { useState } from 'react'
import { teamVars } from '../../lib/color'
import Crest from '../teams/Crest'

// Readiness `action` values from the server, mapped to routes under the auction.
const ACTION_ROUTE = { players: 'players', teams: 'teams', members: 'members', rules: 'setup', schedule: 'setup' }
const ADMIN_ONLY = new Set(['rules', 'schedule'])

const ACTIVITY = {
  'auction.created': () => 'created the auction',
  'auction.updated': () => 'updated the auction settings',
  'member.joined': (d) => `${d.email ? d.email : 'someone'} joined`,
  'member.invited': (d) => `invited ${d.email} as ${d.role}`,
  'member.role_changed': (d) => `changed ${d.email} from ${d.from} to ${d.to}`,
  'member.removed': (d) => `removed ${d.email}`,
  'team.created': (d) => `created team ${d.name}`,
  'team.updated': (d) => `updated team ${d.name}`,
  'team.deleted': (d) => `deleted team ${d.name}`,
  'player.created': (d) => `added ${d.name}`,
  'player.updated': (d) => `updated ${d.name}`,
  'player.deleted': (d) => `removed ${d.name}`,
  'player.released': (d) => `released ${d.name}`,
  'player.registered': () => 'registered through the sign-up link',
  'registration.updated': (d) => (d.what === 'form' ? 'updated the registration form' : 'updated the registration link'),
  'players.imported': (d) => `imported ${d.count} ${d.count === 1 ? 'player' : 'players'}`,
  'auction.live': () => 'started the live auction',
  'auction.paused': () => 'paused bidding',
  'auction.resumed': () => 'resumed bidding',
  'auction.ended': (d) => (d.auto ? 'closed the auction (no players left)' : 'ended the auction'),
  'auction.unsold_round': () => 'started the unsold round',
  'lot.sold': (d) => `sold ${d.name} to ${d.team} for ${formatCr(d.price)}`,
  'lot.unsold': (d) => `${d.name} went unsold`,
  'lot.sale_undone': (d) => `undid ${d.name}'s sale to ${d.team} (${formatCr(d.price)})`,
  'round.created': (d) => `created round ${d.number} · ${d.name}`,
  'round.updated': (d) => `updated round ${d.number} · ${d.name}`,
  'round.deleted': (d) => `deleted round ${d.number} · ${d.name}`,
  'fixture.created': (d) => `created fixture ${d.number} · ${d.title}`,
  'fixture.updated': (d) => `updated fixture ${d.number} · ${d.title}`,
  'fixture.deleted': (d) => `deleted fixture ${d.number} · ${d.title}`,
  'lineup.saved': (d) => `saved ${d.team}'s XI for round ${d.round}`,
  'points.manual': (d) => `entered points for ${d.fixture}`,
  'points.synced': (d) => `synced points for ${d.fixture}`,
  'points.corrected': (d) => `applied a scorecard correction to ${d.fixture}`,
  'cricbuzz.mapped': (d) => `mapped ${d.count} players to Cricbuzz`,
}
const activityText = (e) => (ACTIVITY[e.type] || (() => e.type))(e.data || {})

function Check({ c, base, isAdmin }) {
  const route = ACTION_ROUTE[c.action]
  const show = route && !(ADMIN_ONLY.has(c.action) && !isAdmin)
  return (
    <li className="check">
      <span className={c.done ? 'ok' : 'ok wt'} aria-hidden="true">{c.done ? <Icon name="check" size={13} /> : '!'}</span>
      <div>
        <span>{c.label}{c.action === 'schedule' || c.key === 'schedule' ? ' (optional)' : ''}</span>
        <span className="sr-only">{c.done ? ' (done)' : c.action === 'schedule' || c.key === 'schedule' ? ' (optional)' : ' (to do)'}</span>
        {c.detail && <small>{c.detail}</small>}
        {c.action === 'members' && !c.done && isAdmin && <small>Owners join with the invite code, then you assign them in Members.</small>}
      </div>
      {show && <Link to={`${base}/${route}`} className="check-link">{c.done ? 'View' : 'Fix'}</Link>}
    </li>
  )
}

function Purse({ t }) {
  const share = t.total > 0 ? Math.max(0, Math.min(1, t.left / t.total)) : 0
  const ink = teamVars(t.color)['--ct']
  return (
    <li className="purse-row">
      <Crest team={t} size={34} />
      <div className="pr-main">
        <div className="pr-top">
          <span className="pr-name ellipsis" title={t.name}>{t.name}</span>
          <Money value={t.left} />
        </div>
        <div className="pr-bar" role="progressbar" aria-label={`${t.name} purse left`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
          <i style={{ transform: `scaleX(${share})`, background: ink || undefined }} />
        </div>
        <span className="mini">{t.squadCount} in squad · {t.owners} {t.owners === 1 ? 'owner' : 'owners'} · spent {formatCr(t.spent)}</span>
      </div>
    </li>
  )
}

function HubSkeleton() {
  return (
    <div className="hub-grid" aria-busy="true" aria-label="Loading hub">
      <div className="glass card hub-hero"><Skeleton h={150} r={10} /></div>
      <div className="hub-pair">{[0, 1].map((i) => <div key={i} className="glass card"><Skeleton h={280} r={10} /></div>)}</div>
      <div className="glass card"><Skeleton h={160} r={10} /></div>
    </div>
  )
}

const ACT_SHOWN = 8

export default function Hub() {
  const { auction, isAdmin, base } = useAuction()
  const [allActs, setAllActs] = useState(false)
  const inRoom = auction.status === 'live' || auction.status === 'paused'
  const roomLink = inRoom ? 'Join live room' : isAdmin && auction.status !== 'completed' ? 'Start auction' : null
  const q = useQuery({
    queryKey: hubKey(auction.id),
    queryFn: ({ signal }) => api(`/auctions/${encodeURIComponent(auction.id)}/hub`, { signal }),
  })
  if (q.isPending) return <HubSkeleton />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />

  const hub = q.data
  const readiness = hub.readiness || []
  const teams = hub.teams || []
  const activity = hub.activity || []
  const at = hub.scheduledAt
  const optional = (c) => c.action === 'schedule' || c.key === 'schedule'
  const required = readiness.filter((c) => !optional(c))
  const open = required.filter((c) => !c.done).length
  const completed = auction.status === 'completed'
  const sold = teams.reduce((n, t) => n + t.squadCount, 0)
  const owners = teams.reduce((n, t) => n + t.owners, 0)
  const spent = teams.reduce((n, t) => n + t.spent, 0)
  const acts = allActs ? activity : activity.slice(0, ACT_SHOWN)

  let eyebrow; let title; let body
  if (completed) { eyebrow = 'Auction'; title = 'Completed'; body = <p className="dim">Bidding is over. Squads are final on the Teams tab.</p> }
  else if (inRoom) { eyebrow = 'Live room'; title = auction.status === 'paused' ? 'Bidding paused' : 'Bidding is live'; body = <p className="dim">{auction.status === 'paused' ? 'An admin paused the auction. It resumes in the live room.' : 'The auction is running now.'}</p> }
  else if (at) {
    eyebrow = 'Bidding opens'; title = `${formatDate(at)} · ${formatTime(at)}`
    body = <Countdown at={at} whenDone={<p className="dim">{isAdmin ? 'Start time reached. Open the live room and go live.' : 'Waiting for an admin to start.'}</p>} />
  } else {
    eyebrow = 'Bidding opens'; title = 'No date set'
    body = <p className="dim">Pick a date so everyone knows when to show up.{' '}{isAdmin && <Link to={`${base}/setup`} className="check-link inline">Schedule it</Link>}</p>
  }

  return (
    <div className="hub-grid">
      <section className="glass card hub-hero" aria-labelledby="hub-cd">
        <div className="hh-main">
          <span className="hh-eyebrow">{eyebrow}</span>
          <h2 id="hub-cd" className="hh-title">{title}</h2>
          {body}
        </div>
        {roomLink && (
          <Link to={`${base}/live`} className="btn volt md hh-cta"><Icon name="bolt" size={18} /><span className="btn-label">{roomLink}</span></Link>
        )}
        <dl className="hh-stats">
          <div><dt>Teams</dt><dd className="num">{teams.length}</dd></div>
          <div><dt>Owners</dt><dd className="num">{owners}</dd></div>
          <div><dt>In squads</dt><dd className="num">{sold}</dd></div>
          <div><dt>Spent</dt><dd className="num">{formatCr(spent)}</dd></div>
        </dl>
      </section>

      <div className="hub-pair">
        <section className="glass card rd-card" aria-labelledby="hub-rd">
          <div className="hc-head">
            <h2 id="hub-rd" className="card-h">{completed ? 'Auction completed' : 'Ready to start'}</h2>
            {!completed && <span className={`hc-count${open ? ' warn' : ' ok'}`}>{open ? `${open} to do` : 'All set'}</span>}
          </div>
          {!completed && required.length > 0 && (
            <div className="rd-bar" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={required.length} aria-valuenow={required.length - open}>
              <i style={{ transform: `scaleX(${(required.length - open) / required.length})` }} />
            </div>
          )}
          {completed
            ? <p className="dim">This auction has ended. Squads and purses are final.</p>
            : <ul className="checks">{readiness.map((c) => <Check key={c.key} c={c} base={base} isAdmin={isAdmin} />)}</ul>}
        </section>

        <section className="glass card pu-card" aria-labelledby="hub-pu">
          <div className="hc-head">
            <h2 id="hub-pu" className="card-h">Team purses</h2>
            {teams.length > 0 && <Link to={`${base}/teams`} className="check-link">All teams</Link>}
          </div>
          {teams.length ? (
            <ul className="purses">{teams.map((t) => <Purse key={t.id} t={t} />)}</ul>
          ) : (
            <EmptyState
              title="No teams yet"
              body="Teams and their purses show up here."
              action={isAdmin && <Link to={`${base}/teams?new=1`} className="btn volt"><span className="btn-label">Add a team</span></Link>}
            />
          )}
        </section>
      </div>

      <section className="glass card act-card" aria-labelledby="hub-act">
        <div className="hc-head">
          <h2 id="hub-act" className="card-h">Activity</h2>
          {activity.length > ACT_SHOWN && (
            <button type="button" className="check-link" onClick={() => setAllActs((v) => !v)}>{allActs ? 'Show less' : `Show all ${activity.length}`}</button>
          )}
        </div>
        {activity.length ? (
          <ul className="acts">
            {acts.map((e) => (
              <li key={e.id} className="act">
                <Avatar name={e.actorName} size={28} />
                <div>
                  <b>{e.actorName || 'Someone'}</b> {activityText(e)}
                  <time dateTime={e.createdAt}>{formatRelative(e.createdAt)}</time>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="dim">Nothing yet. Changes by admins show up here.</p>}
      </section>

      {isAdmin && <DeleteAuction auction={auction} />}
    </div>
  )
}
