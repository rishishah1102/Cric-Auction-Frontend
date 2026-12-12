import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { usePullToSearch } from '../../app/shells/shell-context'
import Avatar from '../../components/ui/Avatar'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Pager from '../../components/ui/Pager'
import { slideClass, usePaged } from '../../lib/paging'
import Pill from '../../components/ui/Pill'
import Skeleton from '../../components/ui/Skeleton'
import { AUCTION_STATUS, ROLE_TONE } from '../workspace/workspace-context'
import { useMyAuctions } from './useMyAuctions'
import './lobby.css'

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

function greeting() {
  const h = new Date().getHours()
  if (h < 5) return 'Good evening'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

// Progress through the lots once running; otherwise how set-up the auction is.
function progress(a) {
  const c = a.counts || {}
  if (a.status === 'live' || a.status === 'paused' || a.status === 'completed') {
    if (a.status === 'completed') return 1
    return c.players ? Math.min(1, ((c.sold || 0) + (c.unsold || 0)) / c.players) : 0
  }
  return ((c.teams > 0 ? 0.5 : 0) + (c.players > 0 ? 0.5 : 0))
}

function summary(a) {
  const c = a.counts || {}
  return `${AUCTION_STATUS[a.status]?.[0] || a.status} · ${c.players || 0} players · ${c.teams || 0} teams`
}

function Fixture({ a }) {
  const d = a.scheduledAt ? new Date(a.scheduledAt) : null
  const valid = d && !Number.isNaN(d.getTime())
  return (
    <Link to={`/a/${encodeURIComponent(a.id)}`} className="glass fixture">
      <span className="fx-date" aria-label={valid ? d.toDateString() : 'Date not set'}>
        <small>{valid ? MONTHS[d.getMonth()] : 'TBD'}</small>
        <b className="num">{valid ? d.getDate() : '–'}</b>
      </span>
      <div className="fx-main">
        <strong className="ellipsis" title={a.name}>{a.name}</strong>
        <span className="mini ellipsis">{summary(a)}</span>
        <div className="prog" role="progressbar" aria-label="Readiness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress(a) * 100)}>
          <i style={{ transform: `scaleX(${progress(a)})` }} />
        </div>
      </div>
      <Pill tone={ROLE_TONE[a.role] || 'muted'}>{a.role}</Pill>
    </Link>
  )
}

function LiveCard({ a }) {
  const navigate = useNavigate()
  return (
    <section className="glass live-card" aria-label="Live now">
      <div className="lc-top"><Pill tone={a.status === 'paused' ? 'warn' : 'live'}>{a.status === 'paused' ? 'Paused' : 'Live'}</Pill><Pill tone={ROLE_TONE[a.role] || 'muted'}>{a.role}</Pill></div>
      <h2 className="lc-name ellipsis" title={a.name}>{a.name}</h2>
      <div className="lc-row">
        <span className="mini">{a.counts?.sold || 0} sold · {a.counts?.unsold || 0} unsold · {a.counts?.players || 0} players</span>
        <Button size="sm" onClick={() => navigate(`/a/${encodeURIComponent(a.id)}/live`)}>Rejoin room</Button>
      </div>
    </section>
  )
}

function Loading() {
  return (
    <div className="fixtures" aria-busy="true" aria-label="Loading your auctions">
      {[0, 1, 2].map((i) => (
        <div key={i} className="glass fixture">
          <Skeleton w={44} h={46} r={9} />
          <div className="fx-main"><Skeleton w="70%" h={14} /><Skeleton w="45%" h={10} r={5} /></div>
          <Skeleton w={52} h={20} r={10} />
        </div>
      ))}
    </div>
  )
}

export default function Home() {
  usePullToSearch(true)
  const { user } = useAuth()
  const navigate = useNavigate()
  const q = useMyAuctions()
  const list = Array.isArray(q.data) ? q.data : []
  const [shown, pager] = usePaged(list)
  const live = list.find((a) => a.status === 'live' || a.status === 'paused')
  const first = (user?.name || '').trim().split(/\s+/)[0]

  return (
    <section className="lobby-page">
      <header className="hm-head">
        <div className="hm-hello scrim">
          <small className="label">{greeting()}</small>
          <h1 className="h-display hm-name ellipsis">{first || 'Welcome'}</h1>
        </div>
        <Link to="/me" aria-label="My card" className="hm-me"><Avatar name={user?.name} src={user?.photoUrl} size={40} /></Link>
      </header>

      <div className="hm-actions">
        <Button variant="ghost" onClick={() => navigate('/join')}><Icon name="ticket" size={18} />Join with code</Button>
        <Button onClick={() => navigate('/auctions/new')}><Icon name="plus" size={18} />Create auction</Button>
      </div>

      {q.isPending && <Loading />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isSuccess && list.length === 0 && (
        <EmptyState
          title="No auctions yet"
          body="Create your own auction, or join one with the code the admin shared."
          action={
            <div className="empty-actions">
              <Button onClick={() => navigate('/auctions/new')}>Create auction</Button>
              <Button variant="ghost" onClick={() => navigate('/join')}>Join with code</Button>
            </div>
          }
        />
      )}
      {q.isSuccess && list.length > 0 && (
        <>
          {live && <LiveCard a={live} />}
          <h2 className="sec-h"><span>Your auctions</span><span className="num dim">{list.length}</span></h2>
          <div key={pager.page} className={`fixtures ${slideClass(pager.dir)}`}>{shown.map((a) => <Fixture key={a.id} a={a} />)}</div>
          <Pager {...pager} label="Auction pages" />
        </>
      )}
    </section>
  )
}
