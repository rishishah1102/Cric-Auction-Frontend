import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Money from '../../components/ui/Money'
import Pager from '../../components/ui/Pager'
import { slideClass, usePaged } from '../../lib/paging'
import Pill from '../../components/ui/Pill'
import Skeleton from '../../components/ui/Skeleton'
import { useAuction } from '../workspace/workspace-context'
import ExportPdf from '../export/ExportPdf'
import Crest from './Crest'
import TeamSheet from './TeamSheet'
import { SLOTS, share } from './teams-model'
import { useMemberList, useTeams } from './useTeams'
import './teams.css'
import { teamVars } from '../../lib/color'

// Squad count against the rules' minimum; short squads are flagged orange.
export function SquadCount({ squad, rules }) {
  const short = rules?.squadMin > 0 && squad.count < rules.squadMin
  return (
    <span className={`tc-sq num${short ? ' warn' : ''}`}>
      {squad.count}<small>/{rules?.squadMax ?? '-'}</small>
      {short && <span className="sr-only"> Squad {squad.count} of minimum {rules.squadMin}, short</span>}
    </span>
  )
}

export function SlotGrid({ squad, overseasMax, overseas = true }) {
  const os = squad.overseas
  const osWarn = overseasMax > 0 && os >= overseasMax
  return (
    <div className="slots" role="list" aria-label="Squad slots">
      {SLOTS.map(([k, label]) => (
        <span key={k} role="listitem">{label}<b className="num">{squad[k]}</b></span>
      ))}
      {overseas && (
        <span role="listitem" aria-label="Overseas" className={osWarn ? 'warn' : ''} title={osWarn ? 'Overseas limit reached' : 'Overseas'}>
          <Icon name="plane" size={12} /><b className="num">{os}{overseasMax ? `/${overseasMax}` : ''}</b>
          {osWarn && <span className="sr-only"> Overseas limit reached</span>}
        </span>
      )}
    </div>
  )
}

function Card({ t, owners, base, rules, overseas }) {
  return (
    <li>
      <Link to={`${base}/teams/${encodeURIComponent(t.id)}`} className="tcard glass" style={teamVars(t.color)}>
        <div className="tc-top">
          <Crest team={t} size={56} />
          <div>
            <strong className="ellipsis">{t.name}</strong>
            <small className="ellipsis">{owners.length ? owners.join(' · ') : 'No owner yet'}</small>
          </div>
          <SquadCount squad={t.squad} rules={rules} />
        </div>
        <div className="purse">
          <div className="pl"><span>Purse left</span><Money value={t.purse.left} /></div>
          <div className="bar" role="progressbar" aria-label={`${t.name} purse left`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share(t) * 100)}>
            <i style={{ transform: `scaleX(${share(t)})` }} />
          </div>
        </div>
        <SlotGrid squad={t.squad} overseasMax={rules?.overseasMax} overseas={overseas} />
      </Link>
    </li>
  )
}

export default function TeamList() {
  const { auction, isAdmin, base } = useAuction()
  const [sp, setSp] = useSearchParams()
  const teams = useTeams(auction.id)
  const members = useMemberList(auction.id)
  const creating = isAdmin && sp.get('new') === '1'
  const setNew = (on) => setSp((p) => { const n = new URLSearchParams(p); if (on) n.set('new', '1'); else n.delete('new'); return n }, { replace: true })

  const ownersBy = useMemo(() => {
    const m = new Map()
    for (const x of members.data || []) {
      if (x.role !== 'owner' || !x.teamId) continue
      if (!m.has(x.teamId)) m.set(x.teamId, [])
      m.get(x.teamId).push(x.name || x.email)
    }
    return m
  }, [members.data])

  const list = teams.data
  const [shown, pager] = usePaged(list)
  return (
    <section className="tl-page" aria-label="Teams">
      <div className="tl-head">
        <h2 className="card-h">Teams</h2>
        <Pill>{list ? `${list.length} ${list.length === 1 ? 'team' : 'teams'}` : '...'}</Pill>
        {isAdmin && auction.kind === 'local' && <ExportPdf kind="teams" className="tl-xp" />}
        {isAdmin && <Button className="tl-add" onClick={() => setNew(true)}><Icon name="plus" size={18} />Team</Button>}
      </div>
      {teams.isPending ? (
        <div className="tl-grid" aria-busy="true" aria-label="Loading teams">{[0, 1, 2].map((i) => <Skeleton key={i} h={150} r={14} />)}</div>
      ) : teams.isError ? (
        <ErrorState error={teams.error} onRetry={() => teams.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          title="No teams yet"
          body={isAdmin ? 'Add the teams that will bid.' : 'The admins have not added teams yet.'}
          action={isAdmin && <Button onClick={() => setNew(true)}><Icon name="plus" size={18} />Add a team</Button>}
        />
      ) : (
        <>
        <ul key={pager.page} className={`tl-grid ${slideClass(pager.dir)}`}>
          {shown.map((t) => <Card key={t.id} t={t} owners={ownersBy.get(t.id) || []} base={base} rules={auction.rules} overseas={auction.kind !== 'local'} />)}
        </ul>
        <Pager {...pager} label="Team pages" />
        </>
      )}
      {creating && <TeamSheet taken={(list || []).map((t) => t.color?.toLowerCase())} onClose={() => setNew(false)} />}
    </section>
  )
}
