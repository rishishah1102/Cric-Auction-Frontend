import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { formatDate, formatTime } from '../../lib/format'
import { useToast } from '../../components/ui/toast-context'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pill from '../../components/ui/Pill'
import Skeleton from '../../components/ui/Skeleton'
import Icon from '../../components/ui/Icon'
import Countdown from '../workspace/Countdown'
import Crest from '../teams/Crest'
import { useAuction } from '../workspace/workspace-context'
import { useTeams } from '../teams/useTeams'
import { Pitch, RolePicker } from './Ground'
import TeamSwitch from './TeamSwitch'
import Sheet from '../../components/ui/Sheet'
import { getLineups, invalidateSeason, lineupsKey, listRounds, roundsKey, saveLineup } from './season-api'
import { ROUND_STATUS, liveStatus, lockLabel, nextOpenRound, opensLabel } from './season-format'
import { usePlayerNames, useSquad } from './useSquad'
import { ROLE_ORDER, XI_RULES, checkXI } from './xi-rules'
import './season.css'
import { teamVars } from '../../lib/color'

const draftKey = (u, a, r, t) => `cric.xi.${u}.${a}.${r}.${t}`
function readDraft(u, a, r, t) {
  try {
    const v = JSON.parse(sessionStorage.getItem(draftKey(u, a, r, t)) || 'null')
    return Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : null
  } catch {
    return null
  }
}
function writeDraft(u, a, r, t, ids) {
  try {
    if (ids) sessionStorage.setItem(draftKey(u, a, r, t), JSON.stringify(ids))
    else sessionStorage.removeItem(draftKey(u, a, r, t))
  } catch {
    /* storage unavailable: the draft just won't survive a reload */
  }
}
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x))
const nameList = (ids, pool) => ids.map((i) => pool.get(i)?.name || 'A player').join(', ')

export default function XiPicker() {
  const { auction, role, isAdmin, teamId: myTeam } = useAuction()
  const id = auction.id
  const uid = useAuth().user?.id || 'anon'
  const qc = useQueryClient()
  const { show } = useToast()
  const [params, setParams] = useSearchParams()
  const rounds = useQuery({ queryKey: roundsKey(id), queryFn: ({ signal }) => listRounds(id, signal) })
  const teams = useTeams(id)

  const list = rounds.data
  const round = useMemo(() => {
    if (!list?.length) return null
    return list.find((r) => r.id === params.get('round')) || nextOpenRound(list) || list[list.length - 1]
  }, [list, params])
  const lk = round ? lineupsKey(id, round.id) : null
  const lineups = useQuery({ queryKey: lk || ['season-xi-idle'], enabled: Boolean(round), queryFn: ({ signal }) => getLineups(id, round.id, signal) })

  const teamList = useMemo(() => teams.data || [], [teams.data])
  // Everyone sees the same page and can browse any team; only the team's owner (in the
  // XI window) or an admin (any time) can change an XI.
  const canPick = true
  const team = useMemo(() => {
    const want = params.get('team') || myTeam || teamList[0]?.id
    return teamList.find((t) => t.id === want) || teamList[0] || null
  }, [params, teamList, myTeam])

  // Pin the resolved round into the URL so the page stays on it after it locks.
  const roundParam = params.get('round')
  useEffect(() => {
    if (round && !roundParam) {
      const p = new URLSearchParams(params)
      p.set('round', round.id)
      setParams(p, { replace: true })
    }
  }, [round, roundParam, params, setParams])

  const status = round ? liveStatus(round) : null
  // Re-evaluate when the lock passes so the page flips to the locked view without a click.
  const [, setTick] = useState(0)
  const locksAt = round?.locksAt
  const opensAt = round?.opensAt
  // Next moment the status flips: the XI opening, else the lock.
  const flipAt = status === 'soon' ? opensAt : locksAt
  useEffect(() => {
    if (!flipAt) return undefined
    const ms = new Date(flipAt).getTime() - Date.now()
    if (!(ms > 0) || ms > 2_000_000_000) return undefined
    const t = window.setTimeout(() => {
      setTick((n) => n + 1)
      qc.invalidateQueries({ queryKey: roundsKey(id) })
      qc.invalidateQueries({ queryKey: lineupsKey(id, round.id) })
    }, ms + 500)
    return () => window.clearTimeout(t)
  }, [flipAt, qc, id, round?.id])

  const entry = lineups.data?.find((e) => e.teamId === team?.id) || null
  const key = round && team ? `${round.id}.${team.id}` : ''
  const [draftState, setDraftState] = useState({ key: '', ids: null })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- read once per round/team switch
  const stored = useMemo(() => (key ? readDraft(uid, id, round.id, team.id) : null), [uid, id, key])
  const draft = draftState.key === key ? draftState.ids : stored
  const [serverErr, setServerErr] = useState(null) // {key, fields}
  const [lockHit, setLockHit] = useState(null) // {roundId, message, ids}
  const [view, setView] = useState('pick') // phones: picker or ground
  const [adding, setAdding] = useState(false) // add sheet opened from an empty slot on the ground
  const serverFields = serverErr?.key === key ? serverErr.fields : {}

  const squad = useSquad(id, team?.id)
  const entryIds = useMemo(() => (entry ? [...entry.playerIds, ...entry.missing, ...entry.dropped] : []), [entry])
  const pool = usePlayerNames(id, entryIds, squad.byId, !squad.isPending)

  const missing = useMemo(() => new Set(entry?.missing || []), [entry])
  const serverIds = useMemo(() => (entry ? entry.playerIds.filter((x) => !missing.has(x)) : []), [entry, missing])
  const editable = Boolean(entry) && !entry.hidden && (isAdmin || (role === 'owner' && team?.id === myTeam && status === 'open'))
  const lockedEdit = editable && (status === 'locked' || status === 'scored')
  const picks = useMemo(
    () => (editable ? (draft ?? serverIds) : entry?.playerIds || []).filter((x) => pool.has(x)),
    [editable, draft, serverIds, entry, pool],
  )
  const check = useMemo(() => checkXI(picks, pool), [picks, pool])
  const errors = { ...check.errors, ...serverFields }
  const xi = picks.map((x) => pool.get(x))
  const dirty = editable && draft !== null && !sameSet(draft, serverIds)

  const setPicks = (ids) => {
    setDraftState({ key, ids })
    setServerErr(null)
    writeDraft(uid, id, round.id, team.id, ids)
  }
  const toggle = (pid) => {
    if (!editable) return
    if (picks.includes(pid)) setPicks(picks.filter((x) => x !== pid))
    else if (picks.length < XI_RULES.size) setPicks([...picks, pid])
    else show({ tone: 'warn', title: 'The XI is full. Move someone to the bench first.' })
  }

  const save = useMutation({
    mutationFn: ({ ids, roundId, teamId }) => saveLineup(id, roundId, teamId, ids),
    onMutate: async ({ ids, roundId, teamId }) => {
      const k = lineupsKey(id, roundId)
      await qc.cancelQueries({ queryKey: k })
      const prev = qc.getQueryData(k)
      qc.setQueryData(k, (d) => d?.map((e) => (e.teamId === teamId ? { ...e, playerIds: ids, carriedFrom: 0, missing: [], valid: true, errors: {} } : e)))
      return { k, prev }
    },
    onError: (e, v, ctx) => {
      if (ctx) qc.setQueryData(ctx.k, ctx.prev)
      if (e.code === 'LINEUP_INVALID') setServerErr({ key: `${v.roundId}.${v.teamId}`, fields: e.fieldsFlat?.() || {} })
      else if (e.code === 'ROUND_LOCKED') setLockHit({ roundId: v.roundId, message: e.message, ids: v.ids })
      else if (e.code === 'ROUND_NOT_OPEN') { qc.invalidateQueries({ queryKey: roundsKey(id) }); show({ tone: 'warn', title: 'XI picks for this round have not opened yet. Your picks are kept as a draft.' }) }
      else show({ tone: 'warn', title: e.message || 'Could not save the XI.' })
    },
    onSuccess: (_d, v) => {
      setDraftState({ key: `${v.roundId}.${v.teamId}`, ids: null })
      writeDraft(uid, id, v.roundId, v.teamId, null)
      setServerErr(null)
      show({ tone: 'ok', title: 'XI saved.' })
    },
    onSettled: () => {
      invalidateSeason(qc, id) // not returned: the button stops spinning at the response, not after the refetch
    },
  })

  const nextRound = useMemo(() => {
    if (!list || !round) return null
    const after = [...list].sort((a, b) => a.number - b.number).filter((r) => r.number > round.number)
    return after.find((r) => liveStatus(r) === 'open') || null
  }, [list, round])
  const useNext = () => {
    if (!nextRound || !team || !lockHit) return
    const ids = lockHit.ids
    writeDraft(uid, id, round.id, team.id, null)
    writeDraft(uid, id, nextRound.id, team.id, ids)
    setDraftState({ key: `${nextRound.id}.${team.id}`, ids })
    setLockHit(null)
    const p = new URLSearchParams(params)
    p.set('round', nextRound.id)
    setParams(p, { replace: true })
  }

  const setParam = (k, v) => {
    const p = new URLSearchParams(params)
    p.set(k, v)
    setParams(p, { replace: true })
  }

  if (rounds.isError) return <section className="xi"><ErrorState error={rounds.error} onRetry={() => rounds.refetch()} /></section>
  if (rounds.isPending) return <section className="xi" aria-busy="true"><Skeleton h={60} r={14} /><Skeleton h={320} r={14} /></section>
  if (!round) return <section className="xi"><EmptyState title="No rounds yet" body="The XI picker opens once the admins add a round." /></section>

  const [sLabel, sTone] = ROUND_STATUS[status] || [status, 'muted']
  const lockBanner = lockHit && lockHit.roundId === round.id ? lockHit : null
  const canSave = editable && check.ok && !save.isPending
  const entryReady = lineups.isSuccess && (!canPick || (teams.isSuccess && (!team || !squad.isPending)))

  const footMsg = dirty ? 'Unsaved changes' : check.ok ? (entry?.carriedFrom > 0 ? 'Carried over. Save to confirm.' : 'Saved') : Object.values(check.errors)[0]
  const showSheet = canPick && team && entry && entryReady && !lineups.isError
  // Allowed range per role: its minimum up to whatever the other roles' minimums leave.
  const MINS = { keeper: XI_RULES.keeper, batter: XI_RULES.batter, allrounder: XI_RULES.allrounder, bowler: XI_RULES.bowler }
  const minSum = Object.values(MINS).reduce((a, b) => a + b, 0)
  const ranges = Object.fromEntries(Object.entries(MINS).map(([r, m]) => [r, [m, XI_RULES.size - (minSum - m)]]))
  const M = check.meters
  const roleCount = { keeper: M.keepers, batter: M.batters, allrounder: M.allrounders, bowler: M.bowlers }

  return (
    <section className="xi" aria-label="Weekly XI">
      {lineups.isError && <ErrorState error={lineups.error} onRetry={() => lineups.refetch()} />}
      {!lineups.isError && !entryReady && <div aria-busy="true"><Skeleton h={420} r={20} /></div>}
      {entryReady && canPick && !team && <EmptyState title="No teams yet" body="XIs show up here once teams are created." />}

      {showSheet && (
        <div className="ft" style={teamVars(team.color)}>
          <div className="ft-head">
            <div className="ft-top">
              <Crest team={team} size={46} />
              <div className="ft-id">
                <span className="ft-eye">Playing XI · {round.name}</span>
                <h2 className="ft-name">{team.name}</h2>
              </div>
              {teamList.length > 1 && (
                <TeamSwitch teams={teamList} value={team.id} onChange={(tid) => setParam('team', tid)} />
              )}
            </div>

            <div className="ft-lockrow">
              <Pill tone={sTone}>{sLabel}</Pill>
              <span className="mini">{status === 'soon' ? `${opensLabel(round.opensAt)} · ${lockLabel(round.locksAt).replace('Locks', 'closes')}` : lockLabel(round.locksAt)}</span>
              {status === 'open' && <span className="ft-cd"><span className="ft-cd-l">Locks in</span><Countdown at={round.locksAt} /></span>}
              {status === 'soon' && <span className="ft-cd"><span className="ft-cd-l">Opens in</span><Countdown at={round.opensAt} /></span>}
            </div>

            <div className="ft-stats">
              <div className="ft-stat big"><span>Players</span><b className="num">{picks.length}<small>/{XI_RULES.size}</small></b></div>
              {ROLE_ORDER.map(([r, short]) => (
                <div key={r} className={`ft-stat${roleCount[r] >= ranges[r][0] ? ' ok' : ''}${errors[{ keeper: 'keepers', batter: 'batters', allrounder: 'allrounders', bowler: 'bowlers' }[r]] && picks.length === XI_RULES.size ? ' bad' : ''}`}>
                  <span>{short}</span><b className="num">{roleCount[r]}</b>
                </div>
              ))}
              <div className={`ft-stat${M.overseas > XI_RULES.overseasMax ? ' bad' : ''}`}><span>OS</span><b className="num">{M.overseas}<small>/{XI_RULES.overseasMax}</small></b></div>
            </div>
            <div className="ft-bar" role="img" aria-label={`${picks.length} of ${XI_RULES.size} picked`}>
              {Array.from({ length: XI_RULES.size }, (_, i) => <i key={i} className={i < picks.length ? 'on' : ''} />)}
            </div>

            {editable && (
              <div className="ft-save">
                <span className={`ft-msg${check.ok && !dirty ? ' ok' : ''}`}>{footMsg}</span>
                <Button disabled={!canSave} loading={save.isPending} onClick={() => save.mutate({ ids: picks, roundId: round.id, teamId: team.id })}>Save XI</Button>
              </div>
            )}
          </div>

          {entry.hidden && <p className="xi-note">{team.name}'s XI stays hidden until picks close.</p>}
          {lockedEdit && <p className="xi-note warn" role="status">Editing a locked round: changes recompute points. Only players in the squad at lock count.</p>}
          {!editable && !entry.hidden && <p className="xi-note" role="status">{status === 'soon' && team.id !== myTeam ? `Viewing ${team.name}. XI picks open ${opensLabel(round.opensAt).replace('Opens ', '')}.` : status === 'soon' ? `XI picks open ${opensLabel(round.opensAt).replace('Opens ', '')}. You can plan your XI then.` : status === 'open' ? (team.id === myTeam ? 'You can view this XI but not change it.' : `Viewing ${team.name}. Only its owner can change this XI.`) : 'This round is locked. The XI is frozen.'}</p>}
          {entry.missing.length > 0 && <p className="xi-note warn" role="status">{nameList(entry.missing, pool)} left {team.id === myTeam ? 'your' : 'this'} squad; pick replacements.</p>}
          {entry.frozen && entry.dropped.length > 0 && <p className="xi-note warn" role="status">Dropped at lock: {nameList(entry.dropped, pool)}.</p>}
          {lockBanner && (
            <div className="xi-note bad" role="alert">
              <span>{lockBanner.message.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/, (iso) => `${formatDate(iso)} ${formatTime(iso)}`)}</span>
              {nextRound && <Button size="sm" onClick={useNext}>Use these for round {nextRound.number}</Button>}
            </div>
          )}
          {Object.keys(serverFields).length > 0 && (
            <ul className="xi-errs" role="alert">{Object.entries(serverFields).map(([k, m]) => <li key={k} className="field-msg err">{m}</li>)}</ul>
          )}

          <div className="ft-view" role="tablist" aria-label="View">
            <button type="button" role="tab" aria-selected={view === 'pick'} className={view === 'pick' ? 'on' : ''} onClick={() => setView('pick')}><Icon name="list" size={16} />{editable ? 'Pick players' : 'List view'}</button>
            <button type="button" role="tab" aria-selected={view === 'ground'} className={view === 'ground' ? 'on' : ''} onClick={() => setView('ground')}><Icon name="shield" size={16} />Ground view</button>
          </div>
          <div className="ft-body" data-view={view}>
            <RolePicker xi={xi} squad={squad.list} color={team.color} editable={editable} onToggle={toggle} ranges={ranges} />
            <div className="ft-ground"><Pitch xi={xi} color={team.color} editable={editable} onToggle={toggle} onAdd={() => setAdding(true)} /></div>
          </div>
          <Sheet open={adding} onClose={() => setAdding(false)} title={`Add players · ${picks.length}/${XI_RULES.size}`}>
            <RolePicker xi={xi} squad={squad.list} color={team.color} editable={editable} onToggle={toggle} ranges={ranges} className="in-sheet"
              initialTab={ROLE_ORDER.find(([r]) => roleCount[r] < ranges[r][0])?.[0]} />
            <Button block onClick={() => setAdding(false)}>{picks.length >= XI_RULES.size ? 'Done, XI is full' : 'Done'}</Button>
          </Sheet>
        </div>
      )}

    </section>
  )
}
