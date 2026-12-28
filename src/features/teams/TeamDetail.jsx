import { Suspense, lazy, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { formatCr } from '../../lib/format'
import Avatar from '../../components/ui/Avatar'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Jersey from '../../components/ui/Jersey'
import Money from '../../components/ui/Money'
import Overseas from '../../components/ui/Overseas'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toast-context'
import { imgUrl, rotStyle } from '../../lib/cloudinary'
import { roleLabel } from '../players/players-model'
import { membersKey, teamsKey, useAuction } from '../workspace/workspace-context'
import Crest from './Crest'
import TeamSheet from './TeamSheet'
import { SQUAD_ROLE_ORDER, refreshTeams, share } from './teams-model'
import './teams.css'
import { teamVars } from '../../lib/color'

// Opened over the team page; loaded only when a player is tapped.
const PlayerSheet = lazy(() => import('../players/PlayerSheet'))

// Photo when the player has one, else a jersey in the team colour.
function SquadArt({ p, color }) {
  const [broken, setBroken] = useState(false)
  return (
    <span className="sq-art">
      {p.photoUrl && !broken
        ? <img src={imgUrl(p.photoUrl, 112)} style={rotStyle(p.photoUrl)} width={56} height={56} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
        : <Jersey number={p.number} color={color || 'var(--volt)'} size={40} />}
    </span>
  )
}

export default function TeamDetail() {
  const { teamId } = useParams()
  const { auction, isAdmin, base } = useAuction()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { show } = useToast()
  const id = encodeURIComponent(auction.id)
  const [editing, setEditing] = useState(false)
  const [sp, setSp] = useSearchParams()
  const playerParam = sp.get('player')
  const closePlayer = () => setSp((p) => { const n = new URLSearchParams(p); n.delete('player'); return n }, { replace: true })
  const [epoch, setEpoch] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [delErr, setDelErr] = useState('')

  const q = useQuery({
    queryKey: [...teamsKey(auction.id), 'one', teamId],
    queryFn: ({ signal }) => api(`/auctions/${id}/teams/${encodeURIComponent(teamId)}`, { signal }),
    staleTime: 0,
  })

  const del = useMutation({
    mutationFn: () => api(`/auctions/${id}/teams/${encodeURIComponent(teamId)}`, { method: 'DELETE' }),
    meta: { silent: true },
    onSuccess: () => {
      qc.removeQueries({ queryKey: [...teamsKey(auction.id), 'one', teamId] })
      refreshTeams(qc, auction.id)
      qc.invalidateQueries({ queryKey: membersKey(auction.id) })
      show({ tone: 'ok', title: `${q.data.name} deleted.` })
      navigate(`${base}/teams`, { replace: true })
    },
    onError: (e) => setDelErr(e.message),
  })

  // Squad grouped by role (keepers first), most expensive first within a group.
  const groups = useMemo(() => {
    const all = [...(q.data?.players || [])].sort((x, y) => (y.price - x.price) || x.name.localeCompare(y.name))
    return SQUAD_ROLE_ORDER.map(([role, label]) => [role, label, all.filter((p) => p.role === role)]).filter(([, , l]) => l.length)
  }, [q.data])

  const back = <Link to={`${base}/teams`} className="text-link"><Icon name="back" size={16} />All teams</Link>
  if (q.isPending) return <section className="td-page" aria-busy="true" aria-label="Loading team"><Skeleton h={90} r={14} /><Skeleton h={120} r={14} /><Skeleton h={220} r={14} /></section>
  if (q.isError) {
    return (
      <section className="td-page">
        <ErrorState error={q.error} onRetry={q.error?.code === 'NOT_FOUND' ? undefined : () => q.refetch()}>
          <Link to={`${base}/teams`} className="btn ghost">All teams</Link>
        </ErrorState>
      </section>
    )
  }

  const t = q.data
  const owners = t.owners || []
  const local = auction.kind === 'local'
  const rules = auction.rules || {}
  const count = t.squad.count
  const short = rules.squadMin > 0 && count < rules.squadMin
  return (
    <section className="td-page" aria-label={t.name} style={teamVars(t.color)}>
      {back}
      <header className="td-hero glass">
        <div className="td-top">
          <Crest team={t} size={76} />
          <div className="td-id">
            <h2 className="h-display ellipsis" title={t.name}>{t.name}</h2>
            <div className="td-owners">
              <span className="td-owners-l">{owners.length > 1 ? 'Owners' : 'Owner'}</span>
              {owners.length ? owners.map((o) => (
                <span key={o.memberId} className="td-owner" title={o.email}>
                  <Avatar name={o.name || o.email} src={o.photoUrl} size={24} />
                  <span className="ellipsis">{o.name || o.email}</span>
                </span>
              )) : (
                <span className="dim">None yet{isAdmin && <> · <Link to={`${base}/members`} className="text-link">assign in Members</Link></>}</span>
              )}
            </div>
          </div>
          {isAdmin && (
            <div className="td-actions">
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Icon name="cog" size={16} />Edit</Button>
              <Button variant="danger" size="sm" onClick={() => { setDelErr(''); setConfirm(true) }}>Delete</Button>
            </div>
          )}
        </div>
        <dl className="td-strip">
          <div>
            <dt>Purse left</dt>
            <dd><Money value={t.purse.left} /><small>{Math.round(share(t) * 100)}%</small></dd>
            <div className="bar" role="progressbar" aria-label="Purse left" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share(t) * 100)}>
              <i style={{ transform: `scaleX(${share(t)})` }} />
            </div>
          </div>
          <div>
            <dt>Spent</dt>
            <dd className="num">{formatCr(t.purse.spent)}</dd>
            <span className="td-note">of {formatCr(t.purse.total)} total</span>
          </div>
          <div className={short ? 'warn' : ''}>
            <dt>Squad</dt>
            <dd className="num">{count}<small>/ {rules.squadMax ?? '–'}</small></dd>
            <span className="td-note">{rules.squadMin > 0 ? (short ? `${rules.squadMin - count} short of minimum ${rules.squadMin}` : `Minimum ${rules.squadMin} reached`) : `${count} bought`}</span>
          </div>
        </dl>
      </header>

      {confirm && (
        <div className="ws-confirm" role="alertdialog" aria-label="Confirm delete">
          <p>Delete <b>{t.name}</b>? Its owners become viewers. This cannot be undone.</p>
          {delErr && <p className="field-msg err" role="alert">{delErr}</p>}
          <div className="ws-form-foot">
            <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="danger" size="sm" loading={del.isPending} onClick={() => { setDelErr(''); del.mutate() }}>Delete</Button>
          </div>
        </div>
      )}

      <section className="td-squad" aria-labelledby="td-squad-h">
        <h3 id="td-squad-h" className="card-h td-squad-h">Squad <span className="num dim">{count}</span></h3>
        {groups.length ? groups.map(([role, label, list]) => (
          <div key={role} className="sq-group">
            <h4 className="sq-group-h"><span>{label}</span><span className="num">{list.length}</span></h4>
            <ul className="sq-grid">
              {list.map((p) => (
                <li key={p.id}>
                  <Link to={`?player=${encodeURIComponent(p.id)}`} replace className="sq-card glass">
                    <SquadArt p={p} color={t.color} />
                    <span className="sq-txt">
                      <strong className="ellipsis">{p.name}{!local && p.overseas && <Overseas />}</strong>
                      <small className="ellipsis">{roleLabel(p.role)} · #{p.number}</small>
                    </span>
                    <Money value={p.price} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )) : (
          <div className="glass td-empty">
            <EmptyState title="Empty squad" body="Players this team wins at auction show up here." />
          </div>
        )}
      </section>

      {playerParam && (
        <Suspense fallback={null}>
          <PlayerSheet key={playerParam} playerId={playerParam} onClose={closePlayer} />
        </Suspense>
      )}
      {editing && <TeamSheet key={epoch} team={t} onClose={() => setEditing(false)} onReload={async () => { await q.refetch(); setEpoch((n) => n + 1) }} />}
    </section>
  )
}
