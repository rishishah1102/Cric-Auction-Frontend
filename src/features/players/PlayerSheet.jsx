import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { formatCr, moneyUnit, unitSuffix } from '../../lib/format'
import { serverErrors } from '../../lib/server-errors'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import ErrorState from '../../components/ui/ErrorState'
import Field from '../../components/ui/Field'
import ImageField from '../../components/ui/ImageField'
import Pill from '../../components/ui/Pill'
import Sheet from '../../components/ui/Sheet'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toast-context'
import { playersKey, useAuction } from '../workspace/workspace-context'
import { useTeams } from '../teams/useTeams'
import { ROLES, STATUS_PILL, buildPlayer, playerToForm, refreshAuctionData } from './players-model'
import QuestionInput from '../registration/QuestionInput'
import { BUILTIN, answered, regKey, toAnswer } from '../registration/registration-model'
// Own styles: the sheet also opens from the team page, where the players list (and its CSS) never loads.
import './players.css'

// The local auction's custom registration questions (built-ins have their own fields).
function useCustomQuestions(auction) {
  const local = auction.kind === 'local'
  const q = useQuery({
    queryKey: regKey(auction.id),
    queryFn: ({ signal }) => api(`/auctions/${encodeURIComponent(auction.id)}/registration`, { signal }),
    enabled: local,
  })
  return local ? (q.data?.form.questions || []).filter((x) => !BUILTIN.has(x.type)) : []
}

function PlayerForm({ player, onClose, onReload }) {
  const { auction, isAdmin } = useAuction()
  const qc = useQueryClient()
  const { show } = useToast()
  const id = encodeURIComponent(auction.id)
  const creating = !player
  const teams = useTeams(auction.id)
  const [f, setF] = useState(() => playerToForm(player))
  const local = auction.kind === 'local'
  const custom = useCustomQuestions(auction)
  const [errors, setErrors] = useState({})
  const [confirm, setConfirm] = useState('') // '', 'delete' or 'release'
  const [actErr, setActErr] = useState('')
  const set = (patch) => {
    setF((p) => ({ ...p, ...patch }))
    setErrors((e) => {
      const n = { ...e }
      delete n.form
      Object.keys(patch).forEach((k) => delete n[k])
      return n
    })
  }
  const locked = !creating && (player.status === 'sold' || player.status === 'onBlock')
  const team = player?.sale ? (teams.data || []).find((t) => t.id === player.sale.teamId) : null
  const [label, tone] = STATUS_PILL[player?.status] || []

  const save = useMutation({
    mutationFn: (body) => (creating
      ? api(`/auctions/${id}/players`, { method: 'POST', body })
      : api(`/auctions/${id}/players/${encodeURIComponent(player.id)}`, { method: 'PATCH', body: { ...body, version: player.version } })),
    meta: { silent: true },
    onSuccess: (p) => {
      if (!creating) qc.setQueryData([...playersKey(auction.id), 'one', p.id], p)
      refreshAuctionData(qc, auction.id)
      show({ tone: 'ok', title: creating ? `${p.name} added as #${p.number}.` : `${p.name} saved.` })
      onClose()
    },
    onError: (e) => {
      if (e.code === 'CONFLICT') {
        show({ tone: 'warn', title: 'Someone else changed this player. Reloaded.' })
        onReload?.()
        return
      }
      // The form shows the stats under bare keys; the API nests them in "stats".
      const flat = Object.fromEntries(Object.entries(e.fieldsFlat?.() || {}).map(([k, v]) => [k.replace(/^stats\./, ''), v]))
      setErrors(serverErrors(e, PLAYER_FIELDS, flat))
    },
  })

  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    const body = buildPlayer(f, errs, { creating, local })
    if (local) {
      // New players send every answer; edits send only what changed (null clears).
      const answers = {}
      for (const q of custom) {
        const v = toAnswer(q, f.answers[q.id])
        const was = player?.answers?.[q.id]
        if (creating) {
          if (answered(v)) answers[q.id] = v
          else if (q.required) errs[`answers.${q.id}`] = 'Please answer this.'
        } else if (JSON.stringify(answered(v) ? v : null) !== JSON.stringify(was ?? null)) {
          answers[q.id] = answered(v) ? v : null
        }
      }
      if (Object.keys(answers).length) body.answers = answers
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    save.mutate(body)
  }

  const act = useMutation({
    mutationFn: (kind) => (kind === 'delete'
      ? api(`/auctions/${id}/players/${encodeURIComponent(player.id)}`, { method: 'DELETE' })
      : api(`/auctions/${id}/players/${encodeURIComponent(player.id)}/release`, { method: 'POST' })),
    meta: { silent: true },
    onSuccess: (_r, kind) => {
      refreshAuctionData(qc, auction.id)
      qc.removeQueries({ queryKey: [...playersKey(auction.id), 'one', player.id] })
      show({ tone: 'ok', title: kind === 'delete' ? `${player.name} deleted.` : `${player.name} released.` })
      onClose()
    },
    onError: (e) => setActErr(e.message),
  })

  return (
    <form className="ps-form" noValidate onSubmit={submit}>
      {!creating && (
        <div className="ps-meta">
          <Pill tone={tone}>{label}</Pill>
          <span className="mini num">#{player.number}</span>
          {player.source === 'registration' && <Pill tone="ok">Registered via link</Pill>}
          {player.sale && <span className="mini">Sold to {team?.name || 'a team'} for {formatCr(player.sale.price)}</span>}
        </div>
      )}
      {!isAdmin && <p className="ws-note" role="status">Only auction admins can change players.</p>}
      {errors.form && <p className="field-msg err ws-banner" role="alert">{errors.form}</p>}
      <fieldset className="ps-fields" disabled={!isAdmin || save.isPending}>
        <Field label="Name" value={f.name} maxLength={100} data-autofocus={creating || undefined} onChange={(e) => set({ name: e.target.value })} error={errors.name} />
        {local && isAdmin && (
          <Field label="Email" type="email" value={f.email} maxLength={254} autoCapitalize="none" spellCheck={false}
            onChange={(e) => set({ email: e.target.value })} error={errors.email} hint="Only admins see this." />
        )}
        <div className="group">
          <span className="field-label" id="ps-role">Role{local ? ' (optional)' : ''}</span>
          <div className="pl-chips" role="radiogroup" aria-labelledby="ps-role">
            {ROLES.map((r) => (
              <Chip key={r.value} on={f.role === r.value} role="radio" aria-checked={f.role === r.value} aria-pressed={undefined} disabled={locked}
                onClick={() => set({ role: local && f.role === r.value ? '' : r.value })}>{r.label}</Chip>
            ))}
          </div>
          {errors.role && <p className="field-msg err">{errors.role}</p>}
        </div>
        <div className="ps-grid">
          {!local && <Field label="Country" value={f.country} maxLength={60} onChange={(e) => set({ country: e.target.value })} error={errors.country} />}
          <Field label={`Base price (${unitSuffix(moneyUnit())})`} inputMode="decimal" value={f.basePrice} disabled={locked} placeholder={creating ? `Default ${formatCr(auction.rules?.basePrice)}` : ''}
            onChange={(e) => set({ basePrice: e.target.value })} error={errors.basePrice} />
        </div>
        {auction.kind !== 'local' && (
          <>
            <label className="ps-check">
              <input type="checkbox" checked={f.overseas} disabled={locked} onChange={(e) => set({ overseas: e.target.checked })} />
              <span>Overseas player</span>
            </label>
            {errors.overseas && <p className="field-msg err">{errors.overseas}</p>}
          </>
        )}
        {locked && <p className="mini">Role, base price{auction.kind !== 'local' ? ' and overseas status' : ''} are locked while a player is {player.status === 'sold' ? 'sold' : 'on the block'}.</p>}
        {local ? null : (
          <>
            <div className="ps-grid">
              <Field label="Set" value={f.set} maxLength={40} onChange={(e) => set({ set: e.target.value })} error={errors.set} />
              <Field label="Real team" value={f.realTeam} maxLength={60} onChange={(e) => set({ realTeam: e.target.value })} error={errors.realTeam} />
            </div>
            {/* IPL only: matches the player to Cricbuzz scorecards for points. */}
            <Field label="Cricbuzz name" value={f.cricbuzzName} maxLength={100} onChange={(e) => set({ cricbuzzName: e.target.value })} error={errors.cricbuzzName} />
          </>
        )}
        <ImageField label="Photo" rotatable value={f.photoUrl} onChange={(photoUrl) => set({ photoUrl })} error={errors.photoUrl} />
        {isAdmin && custom.map((q) => (
          <QuestionInput key={q.id} q={q} value={f.answers[q.id] ?? (q.type === 'multi' ? [] : '')} error={errors[`answers.${q.id}`]}
            onChange={(v) => { set({ answers: { ...f.answers, [q.id]: v } }); setErrors((e) => { const n = { ...e }; delete n[`answers.${q.id}`]; return n }) }} />
        ))}
      </fieldset>

      {confirm && (
        <div className="ws-confirm" role="alertdialog" aria-label={confirm === 'delete' ? 'Confirm delete' : 'Confirm release'}>
          <p>
            {confirm === 'delete'
              ? <>Delete <b>{player.name}</b>? This cannot be undone.</>
              : <>Release <b>{player.name}</b>? {team?.name || 'The team'} gets {formatCr(player.sale?.price)} back and the player returns to upcoming.</>}
          </p>
          {actErr && <p className="field-msg err" role="alert">{actErr}</p>}
          <div className="ws-form-foot">
            <Button variant="ghost" size="sm" onClick={() => { setConfirm(''); setActErr('') }}>Cancel</Button>
            <Button variant="danger" size="sm" loading={act.isPending} onClick={() => { setActErr(''); act.mutate(confirm) }}>
              {confirm === 'delete' ? 'Delete' : 'Release'}
            </Button>
          </div>
        </div>
      )}

      {isAdmin && !confirm && (
        <div className="ws-form-foot split">
          {creating ? <span /> : (
            <div className="ps-danger">
              {player.status === 'sold' && <Button variant="ghost" onClick={() => { setActErr(''); setConfirm('release') }}>Release</Button>}
              <Button variant="danger" onClick={() => { setActErr(''); setConfirm('delete') }}>Delete</Button>
            </div>
          )}
          <Button type="submit" loading={save.isPending}>{creating ? 'Add player' : 'Save'}</Button>
        </div>
      )}
    </form>
  )
}

// Edits the snapshot taken on mount; later refetches of the same player never reset the form.
function Pinned({ data, onClose, onReload }) {
  const [snap] = useState(data)
  return <PlayerForm player={snap} onClose={onClose} onReload={onReload} />
}

// New player when playerId is missing, otherwise the existing player (fetched fresh for its version).
const PLAYER_FIELDS = ['name', 'role', 'country', 'basePrice', 'overseas', 'set', 'realTeam', 'cricbuzzName', 'photoUrl', 'email', 'answers.']

export default function PlayerSheet({ playerId, onClose }) {
  const { auction } = useAuction()
  const id = encodeURIComponent(auction.id)
  const [epoch, setEpoch] = useState(0)
  const q = useQuery({
    queryKey: [...playersKey(auction.id), 'one', playerId],
    queryFn: ({ signal }) => api(`/auctions/${id}/players/${encodeURIComponent(playerId)}`, { signal }),
    enabled: Boolean(playerId),
    staleTime: 0,
  })
  const title = !playerId ? 'Add player' : q.data ? q.data.name : 'Player'
  return (
    <Sheet open onClose={onClose} title={title}>
      {!playerId ? <PlayerForm onClose={onClose} />
        : q.isPending ? <div className="ps-form" aria-busy="true"><Skeleton h={46} r={12} /><Skeleton h={46} r={12} /><Skeleton h={120} r={12} /></div>
        : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} />
        : <Pinned key={epoch} data={q.data} onClose={onClose} onReload={async () => { await q.refetch(); setEpoch((n) => n + 1) }} />}
    </Sheet>
  )
}
