import { Suspense, lazy, useState } from 'react'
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
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toast-context'
import { membersKey, teamsKey, useAuction } from '../workspace/workspace-context'
import Crest from './Crest'
import { SlotGrid, SquadCount } from './TeamList'
import TeamSheet from './TeamSheet'
import { SQUAD_ROLE_ORDER, refreshTeams, share } from './teams-model'
import './teams.css'

// Opened over the team page; loaded only when a player is tapped.
const PlayerSheet = lazy(() => import('../players/PlayerSheet'))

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
  const players = t.players || []
  const owners = t.owners || []
  const groups = SQUAD_ROLE_ORDER.map(([role, label]) => [label, players.filter((p) => p.role === role)]).filter(([, l]) => l.length)

  return (
    <section className="td-page" aria-label={t.name}>
      {back}
      <header className="td-head glass" style={{ '--c': t.color }}>
        <Crest team={t} size={64} />
        <div className="td-id">
          <h2 className="h-display ellipsis" title={t.name}>{t.name}</h2>
          <span className="mini">{t.shortCode} · players <SquadCount squad={t.squad} rules={auction.rules} /></span>
        </div>
        {isAdmin && (
          <div className="td-actions">
            <Button variant="ghost" onClick={() => setEditing(true)}>Edit</Button>
            <Button variant="danger" onClick={() => { setDelErr(''); setConfirm(true) }}>Delete</Button>
          </div>
        )}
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

      <div className="td-grid">
        <section className="glass card" aria-labelledby="td-purse" style={{ '--c': t.color }}>
          <h3 id="td-purse" className="card-h">Purse</h3>
          <div className="purse">
            <div className="pl"><span>Left</span><Money value={t.purse.left} /></div>
            <div className="bar" role="progressbar" aria-label="Purse left" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share(t) * 100)}>
              <i style={{ transform: `scaleX(${share(t)})` }} />
            </div>
          </div>
          <dl className="td-sum">
            <div><dt>Total</dt><dd className="num">{formatCr(t.purse.total)}</dd></div>
            <div><dt>Spent</dt><dd className="num">{formatCr(t.purse.spent)}</dd></div>
          </dl>
          <SlotGrid squad={t.squad} overseasMax={auction.rules?.overseasMax} overseas={auction.kind !== 'local'} />
        </section>

        <section className="glass card" aria-labelledby="td-owners">
          <h3 id="td-owners" className="card-h">Owners</h3>
          {owners.length ? (
            <ul className="td-owners">
              {owners.map((o) => (
                <li key={o.memberId}>
                  <Avatar name={o.name || o.email} src={o.photoUrl} size={34} />
                  <span className="td-on"><strong className="ellipsis">{o.name || o.email}</strong>{o.name && <small className="ellipsis">{o.email}</small>}</span>
                </li>
              ))}
            </ul>
          ) : <p className="dim">No owner yet. Invite one from Members.</p>}
        </section>

        <section className="glass card td-squad" aria-labelledby="td-squad">
          <h3 id="td-squad" className="card-h">Squad</h3>
          {groups.length ? groups.map(([label, list]) => (
            <div key={label} className="td-group">
              <h4 className="label">{label} <span className="num">{list.length}</span></h4>
              <ul>
                {list.map((p) => (
                  <li key={p.id}>
                    <Link to={`?player=${encodeURIComponent(p.id)}`} replace className="td-p">
                      <Jersey number={p.number} color={t.color} size={30} />
                      <span className="ellipsis">{p.name}{p.overseas && auction.kind !== 'local' && <small className="os"> OS</small>}</span>
                      <Money value={p.price} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )) : <EmptyState title="Empty squad" body="Players this team wins at auction appear here." />}
        </section>
      </div>

      {playerParam && (
        <Suspense fallback={null}>
          <PlayerSheet key={playerParam} playerId={playerParam} onClose={closePlayer} />
        </Suspense>
      )}
      {editing && <TeamSheet key={epoch} team={t} onClose={() => setEditing(false)} onReload={async () => { await q.refetch(); setEpoch((n) => n + 1) }} />}
    </section>
  )
}
