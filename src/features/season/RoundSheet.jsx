import { lazy, Suspense, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { formatDate, formatTime, toLocalInput } from '../../lib/format'
import { serverErrors } from '../../lib/server-errors'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import Icon from '../../components/ui/Icon'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import { createFixture, createRound, deleteRound, invalidateSeason, updateRound } from './season-api'
import { liveStatus, localToIso } from './season-format'

const MatchPicker = lazy(() => import('./MatchPicker'))
const KNOWN = ['name', 'opensAt', 'locksAt']
const ms = (v) => new Date(v).getTime()
const matchTitle = (m) => (m.desc || `${m.team1?.short || ''} v ${m.team2?.short || ''}`).slice(0, 80)

function RoundForm({ auctionId, round, fixtures, taken, nextHint, onClose, onStale }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const creating = !round
  const [f, setF] = useState(() => ({ name: round?.name || '', opensAt: toLocalInput(round?.opensAt), locksAt: toLocalInput(round?.locksAt) }))
  const [matches, setMatches] = useState([]) // Cricbuzz matches to add as fixtures on save
  const [picking, setPicking] = useState(false)
  const [errors, setErrors] = useState({})
  const [confirm, setConfirm] = useState(false)
  const [delErr, setDelErr] = useState('')
  const status = round ? liveStatus(round) : 'open'
  const canMove = creating || status === 'open' || status === 'soon'
  const set = (patch) => {
    setF((p) => ({ ...p, ...patch }))
    setErrors((e) => { const n = { ...e }; delete n.form; Object.keys(patch).forEach((k) => delete n[k]); return n })
  }

  // Earliest start across this round's fixtures and the newly picked matches.
  const starts = [...fixtures.map((x) => x.startsAt), ...matches.map((m) => m.startsAt)].filter(Boolean).map(ms).filter((n) => !Number.isNaN(n))
  const firstStart = starts.length ? Math.min(...starts) : null

  const pickMatches = (list) => {
    const sorted = [...list].sort((a, b) => ms(a.startsAt) - ms(b.startsAt))
    setMatches(sorted)
    setPicking(false)
    // Close picks when the first match starts, unless the admin already set an earlier time.
    const first = Math.min(...[...fixtures.map((x) => ms(x.startsAt)), ...sorted.map((m) => ms(m.startsAt))].filter((n) => !Number.isNaN(n)))
    if (canMove && Number.isFinite(first) && (!f.locksAt || ms(f.locksAt) > first)) set({ locksAt: toLocalInput(new Date(first)) })
  }

  const addFixtures = async (roundId) => {
    const failed = []
    for (const m of matches) {
      try {
        await createFixture(auctionId, {
          roundId, title: matchTitle(m), startsAt: m.startsAt, cricbuzzMatchId: m.id,
          teams: m.team1?.short && m.team2?.short ? [m.team1.short, m.team2.short] : [],
        })
      } catch (e) {
        failed.push(`${matchTitle(m)}: ${e.message}`)
      }
    }
    return failed
  }

  const finish = (title, failed) => {
    invalidateSeason(qc, auctionId)
    if (failed.length) show({ tone: 'warn', title: `${title} ${failed.length} ${failed.length === 1 ? 'match was' : 'matches were'} not added.`, body: failed.join(' · ') })
    else show({ tone: 'ok', title })
    onClose()
  }
  const save = useMutation({
    mutationFn: async (body) => {
      const r = creating ? await createRound(auctionId, body) : (Object.keys(body).length ? await updateRound(auctionId, round.id, body) : round)
      return { r, failed: await addFixtures(r.id) }
    },
    meta: { silent: true },
    onSuccess: ({ r, failed }) => {
      const n = matches.length - failed.length
      const extra = n > 0 ? ` ${n} ${n === 1 ? 'match' : 'matches'} added.` : ''
      finish(creating ? `Round ${r.number} added.${extra}` : `Round ${r.number} saved.${extra}`, failed)
    },
    onError: (e) => {
      if (!creating && (e.code === 'CONFLICT' || e.code === 'NOT_FOUND')) { onStale?.(e.message); return }
      setErrors(serverErrors(e, KNOWN))
    },
  })
  const del = useMutation({
    mutationFn: () => deleteRound(auctionId, round.id),
    meta: { silent: true },
    onSuccess: () => { invalidateSeason(qc, auctionId); show({ tone: 'ok', title: `Round ${round.number} deleted.` }); onClose() },
    onError: (e) => {
      if (e.code === 'NOT_FOUND') { onStale?.(e.message); return }
      setDelErr(e.message)
    },
  })

  const submit = (e) => {
    e.preventDefault()
    const name = f.name.trim()
    const errs = {}
    if (!name || name.length > 40) errs.name = 'Name must be 1 to 40 characters.'
    const lock = localToIso(f.locksAt)
    const open = localToIso(f.opensAt)
    if (!lock) errs.locksAt = 'Pick when XI picks close.'
    if (f.opensAt && !open) errs.opensAt = 'Pick a valid time, or clear it.'
    if (open && lock && ms(open) >= ms(lock)) errs.opensAt = 'Must be before picks close.'
    if (lock && firstStart !== null && canMove && ms(lock) > firstStart) errs.locksAt = `Must close by the first match (${formatDate(firstStart)} ${formatTime(firstStart)}).`
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (creating) { save.mutate({ name, locksAt: lock, ...(open ? { opensAt: open } : {}) }); return }
    const patch = {}
    if (name !== round.name) patch.name = name
    if (canMove && f.locksAt !== toLocalInput(round.locksAt)) patch.locksAt = lock
    if (canMove && f.opensAt !== toLocalInput(round.opensAt)) {
      if (open) patch.opensAt = open
      else patch.clearOpensAt = true
    }
    if (!Object.keys(patch).length && !matches.length) { onClose(); return }
    save.mutate(patch)
  }

  return (
    <form className="ws-form" noValidate onSubmit={submit}>
      {errors.form && <p className="field-msg err ws-banner" role="alert">{errors.form}</p>}
      <Field label="Round name" value={f.name} maxLength={40} data-autofocus placeholder="Week 1" onChange={(e) => set({ name: e.target.value })} error={errors.name} />

      <fieldset className="rs-group">
        <legend className="field-label">Matches</legend>
        {fixtures.length + matches.length === 0 ? (
          <p className="mini rs-none">No matches yet. Select the matches this round covers.</p>
        ) : (
          <ul className="rs-matches">
            {fixtures.map((x) => (
              <li key={x.id} className="rs-m">
                <span className="rs-m-t"><b className="ellipsis">{x.title}</b><small>{formatDate(x.startsAt)} · {formatTime(x.startsAt)}</small></span>
                <span className="rs-m-tag">Added</span>
              </li>
            ))}
            {matches.map((m) => (
              <li key={m.id} className="rs-m new">
                <span className="rs-m-t"><b className="ellipsis">{m.team1?.short} v {m.team2?.short}{m.desc ? ` · ${m.desc}` : ''}</b><small>{formatDate(m.startsAt)} · {formatTime(m.startsAt)}</small></span>
                <button type="button" className="rs-m-x" aria-label={`Remove ${matchTitle(m)}`} onClick={() => setMatches((l) => l.filter((y) => y.id !== m.id))}><Icon name="close" size={14} /></button>
              </li>
            ))}
          </ul>
        )}
        <Button variant="ghost" size="sm" className="rs-pick" onClick={() => setPicking(true)}><Icon name="plus" size={16} />{matches.length ? 'Change selection' : 'Select matches'}</Button>
      </fieldset>

      <fieldset className="rs-group">
        <legend className="field-label">XI submission window</legend>
        <div className="rs-window">
          <Field label="Opens" type="datetime-local" value={f.opensAt} disabled={!canMove} onChange={(e) => set({ opensAt: e.target.value })} error={errors.opensAt}
            hint={!f.opensAt && canMove ? 'Empty: open straight away.' : undefined} />
          <Field label="Closes" type="datetime-local" value={f.locksAt} disabled={!canMove} onChange={(e) => set({ locksAt: e.target.value })} error={errors.locksAt}
            hint={!canMove ? 'Locked. XIs are frozen.' : firstStart !== null ? 'By the first match at the latest.' : nextHint} />
        </div>
        <p className="mini rs-note">Team owners can submit their XI only in this window. Admins can submit any time.</p>
      </fieldset>

      {confirm && (
        <div className="ws-confirm" role="alertdialog" aria-label="Confirm delete">
          <p>Delete <b>Round {round.number} · {round.name}</b>? This cannot be undone.</p>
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
          <Button type="submit" loading={save.isPending}>{creating ? 'Add round' : 'Save'}</Button>
        </div>
      </div>
      {picking && (
        <Suspense fallback={null}>
          <MatchPicker auctionId={auctionId} multi picked={matches} taken={taken} onPick={pickMatches} onClose={() => setPicking(false)} />
        </Suspense>
      )}
    </form>
  )
}

// `round` absent means create. The form edits the snapshot taken when the sheet opens;
// a refetch behind it never resets what the admin typed. Remount (key) for a fresh snapshot.
export default function RoundSheet({ auctionId, round, fixtures = [], taken, nextHint, onClose, onStale }) {
  const [snap] = useState(round)
  const [fx] = useState(fixtures)
  return (
    <Sheet open onClose={onClose} title={snap ? `Edit round ${snap.number}` : 'Add round'}>
      <RoundForm auctionId={auctionId} round={snap} fixtures={fx} taken={taken} nextHint={nextHint} onClose={onClose} onStale={onStale} />
    </Sheet>
  )
}
