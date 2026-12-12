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
import Countdown from '../workspace/Countdown'
import { useAuction } from '../workspace/workspace-context'
import { useTeams } from '../teams/useTeams'
import Ground from './Ground'
import LineupsList from './LineupsList'
import XiMeters from './XiMeters'
import { getLineups, invalidateSeason, lineupsKey, listRounds, roundsKey, saveLineup } from './season-api'
import { ROUND_STATUS, liveStatus, lockLabel, nextOpenRound } from './season-format'
import { usePlayerNames, useSquad } from './useSquad'
import { XI_RULES, checkXI } from './xi-rules'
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
  const canPick = isAdmin || (role === 'owner' && Boolean(myTeam))
  const team = useMemo(() => {
    if (!canPick) return null
    const want = isAdmin ? params.get('team') || teamList[0]?.id : myTeam
    return teamList.find((t) => t.id === want) || (isAdmin ? teamList[0] : null) || null
  }, [canPick, isAdmin, params, teamList, myTeam])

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
  useEffect(() => {
    if (!locksAt) return undefined
    const ms = new Date(locksAt).getTime() - Date.now()
    if (!(ms > 0) || ms > 2_000_000_000) return undefined
    const t = window.setTimeout(() => {
      setTick((n) => n + 1)
      qc.invalidateQueries({ queryKey: roundsKey(id) })
      qc.invalidateQueries({ queryKey: lineupsKey(id, round.id) })
    }, ms + 500)
    return () => window.clearTimeout(t)
  }, [locksAt, qc, id, round?.id])

  const entry = lineups.data?.find((e) => e.teamId === team?.id) || null
  const key = round && team ? `${round.id}.${team.id}` : ''
  const [draftState, setDraftState] = useState({ key: '', ids: null })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- read once per round/team switch
  const stored = useMemo(() => (key ? readDraft(uid, id, round.id, team.id) : null), [uid, id, key])
  const draft = draftState.key === key ? draftState.ids : stored
  const [serverErr, setServerErr] = useState(null) // {key, fields}
  const [lockHit, setLockHit] = useState(null) // {roundId, message, ids}
  const serverFields = serverErr?.key === key ? serverErr.fields : {}

  const squad = useSquad(id, team?.id)
  const entryIds = useMemo(() => (entry ? [...entry.playerIds, ...entry.missing, ...entry.dropped] : []), [entry])
  const pool = usePlayerNames(id, entryIds, squad.byId, !squad.isPending)

  const missing = useMemo(() => new Set(entry?.missing || []), [entry])
  const serverIds = useMemo(() => (entry ? entry.playerIds.filter((x) => !missing.has(x)) : []), [entry, missing])
  const editable = Boolean(entry) && !entry.hidden && (isAdmin || (role === 'owner' && team?.id === myTeam && status === 'open'))
  const lockedEdit = editable && status !== 'open'
  const picks = useMemo(
    () => (editable ? (draft ?? serverIds) : entry?.playerIds || []).filter((x) => pool.has(x)),
    [editable, draft, serverIds, entry, pool],
  )
  const check = useMemo(() => checkXI(picks, pool), [picks, pool])
  const errors = { ...check.errors, ...serverFields }
  const xi = picks.map((x) => pool.get(x))
  const bench = squad.list.filter((p) => !picks.includes(p.id))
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

  return (
    <section className="xi" aria-label="Weekly XI">
      <header className="xi-head">
        <h2 className="card-h">Playing XI</h2>
        <label className="xi-sel">
          <span className="sr-only">Round</span>
          <select value={round.id} onChange={(e) => setParam('round', e.target.value)}>
            {list.map((r) => <option key={r.id} value={r.id}>Round {r.number} · {r.name}</option>)}
          </select>
        </label>
        {isAdmin && teamList.length > 0 && (
          <label className="xi-sel">
            <span className="sr-only">Team</span>
            <select value={team?.id || ''} onChange={(e) => setParam('team', e.target.value)}>
              {teamList.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        )}
        <div className="xi-lock">
          <Pill tone={sTone}>{sLabel}</Pill>
          <span className="mini">{lockLabel(round.locksAt)}</span>
          {status === 'open' && <Countdown at={round.locksAt} />}
        </div>
      </header>

      {lineups.isError ? (
        <ErrorState error={lineups.error} onRetry={() => lineups.refetch()} />
      ) : !entryReady ? (
        <div aria-busy="true"><Skeleton h={320} r={14} /></div>
      ) : (
        <>
          {canPick && !team && <EmptyState title="No team to pick for" body="Create teams first." />}
          {canPick && team && entry && (
            <div className="xi-editor" style={teamVars(team.color)}>
              {entry.hidden && <p className="xi-note">Hidden until round locks</p>}
              {lockedEdit && <p className="xi-note warn" role="status">Editing a locked round: changes recompute points. Only players in the squad at lock count.</p>}
              {!editable && !entry.hidden && <p className="xi-note" role="status">{status === 'open' ? 'You can view this XI but not change it.' : 'This round is locked. The XI is frozen.'}</p>}
              {editable && !lockedEdit && entry.carriedFrom > 0 && <p className="xi-note" role="status">Carried from round {entry.carriedFrom}; save to confirm.</p>}
              {!editable && entry.carriedFrom > 0 && <p className="xi-note" role="status">Carried from round {entry.carriedFrom}.</p>}
              {entry.missing.length > 0 && <p className="xi-note warn" role="status">{nameList(entry.missing, pool)} left {team.id === myTeam ? 'your' : 'this'} squad; pick replacements.</p>}
              {entry.frozen && entry.dropped.length > 0 && <p className="xi-note warn" role="status">Dropped at lock: {nameList(entry.dropped, pool)}.</p>}
              {lockBanner && (
                <div className="xi-note bad" role="alert">
                  <span>{lockBanner.message.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/, (iso) => `${formatDate(iso)} ${formatTime(iso)}`)}</span>
                  {nextRound && <Button size="sm" onClick={useNext}>Use these for round {nextRound.number}</Button>}
                </div>
              )}
              <XiMeters meters={check.meters} errors={errors} serverFields={serverFields} />
              {Object.keys(serverFields).length > 0 && (
                <ul className="xi-errs" role="alert">{Object.entries(serverFields).map(([k, m]) => <li key={k} className="field-msg err">{m}</li>)}</ul>
              )}
              <Ground xi={xi} bench={bench} color={team.color} editable={editable} onToggle={toggle} />
              {editable && (
                <div className="xi-foot">
                  {dirty && <span className="mini">Unsaved changes</span>}
                  <Button block disabled={!canSave} loading={save.isPending} onClick={() => save.mutate({ ids: picks, roundId: round.id, teamId: team.id })}>
                    Save XI · {picks.length}/{XI_RULES.size}
                  </Button>
                </div>
              )}
            </div>
          )}
          <h3 className="card-h xi-all-h">{canPick ? 'All teams' : `Round ${round.number} lineups`}</h3>
          <LineupsList auctionId={id} entries={lineups.data} teams={teamList} myTeamId={myTeam} />
        </>
      )}
    </section>
  )
}
