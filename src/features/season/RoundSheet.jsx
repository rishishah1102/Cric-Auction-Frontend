import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { formatDate, toLocalInput } from '../../lib/format'
import { serverErrors } from '../../lib/server-errors'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import { createRound, deleteRound, invalidateSeason, updateRound } from './season-api'
import { liveStatus, localToIso } from './season-format'

const KNOWN = ['name', 'locksAt']

function RoundForm({ auctionId, round, nextHint, onClose, onStale }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const creating = !round
  const [f, setF] = useState(() => ({ name: round?.name || '', locksAt: toLocalInput(round?.locksAt) }))
  const [errors, setErrors] = useState({})
  const [confirm, setConfirm] = useState(false)
  const [delErr, setDelErr] = useState('')
  const status = round ? liveStatus(round) : 'open'
  const set = (patch) => {
    setF((p) => ({ ...p, ...patch }))
    setErrors((e) => { const n = { ...e }; delete n.form; Object.keys(patch).forEach((k) => delete n[k]); return n })
  }

  const done = (msg) => {
    invalidateSeason(qc, auctionId)
    show({ tone: 'ok', title: msg })
    onClose()
  }
  const save = useMutation({
    mutationFn: (body) => (creating ? createRound(auctionId, body) : updateRound(auctionId, round.id, body)),
    meta: { silent: true },
    onSuccess: (r) => done(creating ? `Round ${r.number} added.` : `Round ${r.number} saved.`),
    onError: (e) => {
      // A frozen round (409) or a stale list: refresh the cards behind the sheet and keep the message here.
      if (!creating && (e.code === 'CONFLICT' || e.code === 'NOT_FOUND')) { onStale?.(e.message); return }
      setErrors(serverErrors(e, KNOWN))
    },
  })
  const del = useMutation({
    mutationFn: () => deleteRound(auctionId, round.id),
    meta: { silent: true },
    onSuccess: () => done(`Round ${round.number} deleted.`),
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
    const iso = localToIso(f.locksAt)
    if (!iso) errs.locksAt = 'Pick the lock date and time.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (creating) { save.mutate({ name, locksAt: iso }); return }
    const patch = {}
    if (name !== round.name) patch.name = name
    if (status === 'open' && f.locksAt !== toLocalInput(round.locksAt)) patch.locksAt = iso
    if (!Object.keys(patch).length) { onClose(); return }
    save.mutate(patch)
  }

  const lockedOut = !creating && status !== 'open'
  return (
    <form className="ws-form" noValidate onSubmit={submit}>
      {errors.form && <p className="field-msg err ws-banner" role="alert">{errors.form}</p>}
      <Field label="Round name" value={f.name} maxLength={40} data-autofocus placeholder="Week 1" onChange={(e) => set({ name: e.target.value })} error={errors.name} />
      <Field
        label="Locks at" type="datetime-local" value={f.locksAt} disabled={lockedOut}
        onChange={(e) => set({ locksAt: e.target.value })} error={errors.locksAt}
        hint={lockedOut ? `Locked ${formatDate(round.locksAt)}. XIs are frozen, so the time can't change.` : nextHint || 'Owners can change their XI until this time. Each round locks after the one before.'}
      />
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
    </form>
  )
}

// `round` absent means create. The form edits the snapshot taken when the sheet opens;
// a refetch behind it never resets what the admin typed. Remount (key) for a fresh snapshot.
export default function RoundSheet({ auctionId, round, nextHint, onClose, onStale }) {
  const [snap] = useState(round)
  return (
    <Sheet open onClose={onClose} title={snap ? `Edit round ${snap.number}` : 'Add round'}>
      <RoundForm auctionId={auctionId} round={snap} nextHint={nextHint} onClose={onClose} onStale={onStale} />
    </Sheet>
  )
}
