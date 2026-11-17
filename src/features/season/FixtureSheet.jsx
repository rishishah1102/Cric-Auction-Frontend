import { lazy, Suspense, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toLocalInput } from '../../lib/format'
import { serverErrors } from '../../lib/server-errors'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import { createFixture, deleteFixture, invalidateSeason, updateFixture } from './season-api'
import { localToIso } from './season-format'

const MatchPicker = lazy(() => import('./MatchPicker'))

const KNOWN = ['roundId', 'title', 'startsAt', 'cricbuzzMatchId', 'teams']

function FixtureForm({ auctionId, fixture, rounds, defaultRoundId, onClose, onStale }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const creating = !fixture
  const [f, setF] = useState(() => ({
    roundId: fixture?.roundId || defaultRoundId || rounds[0]?.id || '',
    title: fixture?.title || '',
    startsAt: toLocalInput(fixture?.startsAt),
    matchId: fixture?.cricbuzzMatchId || 0,
    teamA: fixture?.teams?.[0] || '',
    teamB: fixture?.teams?.[1] || '',
  }))
  const [matchLabel, setMatchLabel] = useState('')
  const [picking, setPicking] = useState(false)
  const [errors, setErrors] = useState({})
  const [confirm, setConfirm] = useState(false)
  const [delErr, setDelErr] = useState('')
  const set = (patch) => {
    setF((p) => ({ ...p, ...patch }))
    setErrors((e) => { const n = { ...e }; delete n.form; Object.keys(patch).forEach((k) => delete n[k]); delete n.teams; return n })
  }

  const done = (msg) => {
    invalidateSeason(qc, auctionId)
    show({ tone: 'ok', title: msg })
    onClose()
  }
  const save = useMutation({
    mutationFn: (body) => (creating ? createFixture(auctionId, body) : updateFixture(auctionId, fixture.id, body)),
    meta: { silent: true },
    onSuccess: (r) => done(creating ? `Fixture ${r.number} added.` : `Fixture ${r.number} saved.`),
    onError: (e) => {
      if (!creating && (e.code === 'CONFLICT' || e.code === 'NOT_FOUND')) { onStale?.(e.message); return }
      if (e.code === 'CONFLICT') invalidateSeason(qc, auctionId)
      const flat = e.fieldsFlat()
      if (e.code === 'ALREADY_EXISTS') flat.cricbuzzMatchId = e.message
      setErrors(serverErrors(e, KNOWN, flat))
    },
  })
  const del = useMutation({
    mutationFn: () => deleteFixture(auctionId, fixture.id),
    meta: { silent: true },
    onSuccess: () => done(`Fixture ${fixture.number} deleted.`),
    onError: (e) => {
      if (e.code === 'NOT_FOUND') { onStale?.(e.message); return }
      setDelErr(e.message)
    },
  })

  const pick = (m) => {
    const a = m.team1?.short || ''
    const b = m.team2?.short || ''
    set({
      matchId: m.id,
      title: (m.desc || `${a} v ${b}`).slice(0, 80),
      startsAt: toLocalInput(m.startsAt),
      teamA: a, teamB: b,
    })
    setMatchLabel(`${a} v ${b}`)
    setPicking(false)
  }

  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    const title = f.title.trim()
    const a = f.teamA.trim()
    const b = f.teamB.trim()
    if (!f.roundId) errs.roundId = 'Pick a round.'
    if (!title || title.length > 80) errs.title = 'Title must be 1 to 80 characters.'
    const iso = localToIso(f.startsAt)
    if (!iso) errs.startsAt = 'Pick the start date and time.'
    if (!!a !== !!b) errs.teams = 'Enter both teams, or leave both empty.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    const teams = a ? [a, b] : []
    if (creating) {
      save.mutate({ roundId: f.roundId, title, startsAt: iso, teams, ...(f.matchId ? { cricbuzzMatchId: f.matchId } : {}) })
      return
    }
    const patch = {}
    if (f.roundId !== fixture.roundId) patch.roundId = f.roundId
    if (title !== fixture.title) patch.title = title
    if (f.startsAt !== toLocalInput(fixture.startsAt)) patch.startsAt = iso
    if (f.matchId !== (fixture.cricbuzzMatchId || 0)) patch.cricbuzzMatchId = f.matchId
    if (teams.join('|') !== (fixture.teams || []).join('|')) patch.teams = teams
    if (!Object.keys(patch).length) { onClose(); return }
    save.mutate(patch)
  }

  return (
    <form className="ws-form" noValidate onSubmit={submit}>
      {errors.form && <p className="field-msg err ws-banner" role="alert">{errors.form}</p>}
      <div className="field">
        <label htmlFor="fx-round" className="field-label">Round</label>
        <select id="fx-round" className="field-input" value={f.roundId} onChange={(e) => set({ roundId: e.target.value })} aria-invalid={errors.roundId ? true : undefined}>
          {rounds.map((r) => <option key={r.id} value={r.id}>Round {r.number} · {r.name}</option>)}
        </select>
        {errors.roundId && <p className="field-msg err">{errors.roundId}</p>}
      </div>
      <div className="group">
        <span className="field-label">Cricbuzz match</span>
        <div className="fs-match">
          <span className="ellipsis">{f.matchId ? `${matchLabel ? `${matchLabel} · ` : ''}#${f.matchId}` : 'None. Points are entered by hand.'}</span>
          <Button variant="ghost" size="sm" onClick={() => setPicking(true)}>{f.matchId ? 'Change' : 'Pick match'}</Button>
          {f.matchId > 0 && <Button variant="ghost" size="sm" onClick={() => { set({ matchId: 0 }); setMatchLabel('') }}>Clear</Button>}
        </div>
        {errors.cricbuzzMatchId && <p className="field-msg err" role="alert">{errors.cricbuzzMatchId}</p>}
      </div>
      <Field label="Title" value={f.title} maxLength={80} data-autofocus={creating ? true : undefined} placeholder="MI v CSK" onChange={(e) => set({ title: e.target.value })} error={errors.title} />
      <Field label="Starts at" type="datetime-local" value={f.startsAt} onChange={(e) => set({ startsAt: e.target.value })} error={errors.startsAt}
        hint="Must be after the round locks." />
      <div className="group">
        <span className="field-label">Teams</span>
        <div className="fs-teams">
          <Field aria-label="Team A" value={f.teamA} maxLength={20} placeholder="MI" onChange={(e) => set({ teamA: e.target.value })} />
          <span className="mini" aria-hidden="true">v</span>
          <Field aria-label="Team B" value={f.teamB} maxLength={20} placeholder="CSK" onChange={(e) => set({ teamB: e.target.value })} />
        </div>
        {errors.teams && <p className="field-msg err">{errors.teams}</p>}
      </div>
      {confirm && (
        <div className="ws-confirm" role="alertdialog" aria-label="Confirm delete">
          <p>Delete <b>{fixture.title}</b>? Any points entered for it are removed too.</p>
          {delErr && <p className="field-msg err" role="alert">{delErr}</p>}
          <div className="ws-form-foot">
            <Button variant="ghost" size="sm" onClick={() => { setConfirm(false); setDelErr('') }}>Cancel</Button>
            <Button variant="danger" size="sm" loading={del.isPending} onClick={() => { setDelErr(''); del.mutate() }}>Delete</Button>
          </div>
        </div>
      )}
      <div className={`ws-form-foot${creating ? '' : ' split'}`}>
        {!creating && <Button variant="danger" onClick={() => { setDelErr(''); setConfirm(true) }}>Delete</Button>}
        <div className="rs-actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>{creating ? 'Add fixture' : 'Save'}</Button>
        </div>
      </div>
      {picking && <Suspense fallback={null}><MatchPicker auctionId={auctionId} onPick={pick} onClose={() => setPicking(false)} /></Suspense>}
    </form>
  )
}

// `fixture` absent means create. Pinned to the snapshot taken at open (remount via key for a fresh one).
export default function FixtureSheet({ auctionId, fixture, rounds, defaultRoundId, onClose, onStale }) {
  const [snap] = useState(fixture)
  return (
    <Sheet open onClose={onClose} title={snap ? `Edit fixture ${snap.number}` : 'Add fixture'}>
      <FixtureForm auctionId={auctionId} fixture={snap} rounds={rounds} defaultRoundId={defaultRoundId} onClose={onClose} onStale={onStale} />
    </Sheet>
  )
}
