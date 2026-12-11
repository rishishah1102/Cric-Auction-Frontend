import { Suspense, lazy, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { toLocalInput } from '../../lib/format'
import { serverErrors } from '../../lib/server-errors'
import Button from '../../components/ui/Button'
import ErrorState from '../../components/ui/ErrorState'
import Field from '../../components/ui/Field'
import ImageField from '../../components/ui/ImageField'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import { BiddingFields, BudgetFields } from '../rules/RulesFields'
import { buildRules, friendlyRuleErrors, rulesToForm } from '../rules/rules-model'
import { MINE_KEY } from '../lobby/useMyAuctions'
import { auctionKey, hubKey, useAuction } from './workspace-context'

const RegistrationPanel = lazy(() => import('../registration/RegistrationPanel'))

const SETTINGS_FIELDS = ['name', 'imageUrl', 'scheduledAt', 'rules.purse', 'rules.basePrice', 'rules.squadMin', 'rules.squadMax', 'rules.overseasMax', 'rules.bidMode', 'rules.increments']

const ruleKey = (f) => JSON.stringify([f.purse, f.basePrice, f.squadMin, f.squadMax, f.overseasMax, f.bidMode, f.tiers.map((t) => [String(t.upTo).trim(), String(t.step).trim()])])

// The form edits a snapshot taken when it mounts. Version, locked state and status
// come from that same snapshot as the field values, so a background refetch can never
// bump the version under stale values: a change made elsewhere is caught as CONFLICT.
// The snapshot is only replaced via onReload (after a conflict, or from a save response).
function SettingsForm({ snap: initial, onReload }) {
  const [snap] = useState(initial)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { show } = useToast()
  const id = encodeURIComponent(snap.id)
  const locked = Boolean(snap.wentLiveAt)
  const [base] = useState(() => ({ ...rulesToForm(snap.rules), name: snap.name, imageUrl: snap.imageUrl || '', when: toLocalInput(snap.scheduledAt) }))
  const [f, setF] = useState(base)
  const [errors, setErrors] = useState({})
  const [delOpen, setDelOpen] = useState(false)
  const [delErr, setDelErr] = useState('')

  const set = (patch, ...clear) => {
    setF((p) => ({ ...p, ...patch }))
    setErrors((e) => {
      const keys = clear.length ? clear : Object.keys(patch)
      if (!keys.some((k) => e[k]) && !e.form) return e
      const n = { ...e }
      delete n.form
      keys.forEach((k) => delete n[k])
      return n
    })
  }
  const err = (k) => errors[k]

  const rulesDirty = ruleKey(f) !== ruleKey(base)
  const dirty = rulesDirty || f.name !== base.name || f.imageUrl !== base.imageUrl || (f.when !== base.when && f.when !== '')

  const save = useMutation({
    mutationFn: (body) => api(`/auctions/${id}`, { method: 'PATCH', body }),
    meta: { silent: true },
    onSuccess: (a) => {
      qc.setQueryData(auctionKey(snap.id), a)
      qc.invalidateQueries({ queryKey: auctionKey(snap.id), exact: true })
      qc.invalidateQueries({ queryKey: hubKey(snap.id) })
      qc.invalidateQueries({ queryKey: MINE_KEY })
      show({ tone: 'ok', title: 'Settings saved.' })
      onReload(a) // re-seed the form from the server's response
    },
    onError: async (e) => {
      if (e.code === 'CONFLICT') {
        show({ tone: 'warn', title: 'Someone else changed this. Reloaded.' })
        await onReload()
        return
      }
      if (e.code === 'RULES_LOCKED') {
        await onReload()
        setErrors({ form: e.message })
        return
      }
      setErrors(serverErrors(e, SETTINGS_FIELDS, friendlyRuleErrors(e.fieldsFlat(), f)))
    },
  })

  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    const body = { version: snap.version }
    const name = f.name.trim()
    if (name !== base.name) {
      if (name.length < 2) errs.name = 'Give your auction a name of at least 2 characters.'
      else if (name.length > 60) errs.name = 'Keep it to 60 characters or fewer.'
      else body.name = name
    }
    if (f.imageUrl !== base.imageUrl) body.imageUrl = f.imageUrl
    if (f.when && f.when !== base.when) {
      const d = new Date(f.when)
      if (Number.isNaN(d.getTime())) errs.scheduledAt = 'Pick a valid date and time.'
      else body.scheduledAt = d.toISOString()
    }
    // buildRules reports its problems into errs; any error stops the save below,
    // so the rules only ever reach the request when they are valid.
    if (rulesDirty) body.rules = buildRules(f, errs)
    setErrors(errs)
    if (Object.keys(errs).length) return
    save.mutate(body)
  }

  const del = useMutation({
    mutationFn: () => api(`/auctions/${id}`, { method: 'DELETE' }),
    meta: { silent: true },
    onSuccess: () => {
      qc.removeQueries({ queryKey: auctionKey(snap.id) })
      qc.invalidateQueries({ queryKey: MINE_KEY })
      show({ tone: 'ok', title: `${snap.name} deleted.` })
      navigate('/home', { replace: true })
    },
    onError: (e) => setDelErr(e.message),
  })

  const noop = () => undefined
  return (
    <>
      <form className="ws-settings" noValidate onSubmit={submit}>
        {errors.form && <p className="field-msg err ws-banner" role="alert">{errors.form}</p>}
        <div className="ws-col ws-col-basics">
        <section className="ws-block">
          <h2 className="card-h">Basics</h2>
          <Field label="Auction name" value={f.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} error={err('name')} />
          <ImageField label="Cover image" value={f.imageUrl} onChange={(imageUrl) => set({ imageUrl })} error={err('imageUrl')} />
          <Field label="Date and time" type="datetime-local" value={f.when} onChange={(e) => set({ when: e.target.value }, 'scheduledAt', 'when')} error={err('scheduledAt')}
            hint={base.when ? 'A date can be changed but not cleared.' : undefined} />
        </section>

        </div>
        <div className="ws-col ws-col-budget">
        <section className="ws-block">
          <h2 className="card-h">Budget and squad</h2>
          {locked && <p className="ws-note" role="status">Rules are locked once the auction has gone live. You can still change the name, cover image and date.</p>}
          <BudgetFields f={f} set={locked ? noop : set} err={err} disabled={locked} kind={snap.kind} />
        </section>

        </div>
        <div className="ws-col ws-col-bidding">
        <section className="ws-block">
          <h2 className="card-h">Bidding</h2>
          <BiddingFields f={f} set={locked ? noop : set} err={err} errors={errors} disabled={locked} />
        </section>
        </div>

        <div className="ws-save">
          <Button type="submit" disabled={!dirty} loading={save.isPending}>Save changes</Button>
          {!dirty && <span className="mini">No changes yet.</span>}
        </div>
      </form>

      <section className="glass ws-danger" aria-labelledby="ws-del-h">
        <div>
          <h2 id="ws-del-h" className="card-h">Delete auction</h2>
          <p className="mini">
            {snap.status === 'draft'
              ? 'Removes the auction, its teams, players and members for good.'
              : 'Only draft auctions can be deleted.'}
          </p>
        </div>
        <Button variant="danger" disabled={snap.status !== 'draft'} onClick={() => { setDelErr(''); setDelOpen(true) }}>Delete</Button>
      </section>

      <Sheet open={delOpen} onClose={() => setDelOpen(false)} title="Delete this auction?">
        <div className="ws-form">
          <p>
            <b>{snap.name}</b> and everything in it will be deleted. This cannot be undone.
          </p>
          {delErr && <p className="field-msg err" role="alert">{delErr}</p>}
          <div className="ws-form-foot">
            <Button variant="ghost" data-autofocus onClick={() => setDelOpen(false)}>Keep it</Button>
            <Button variant="danger" loading={del.isPending} onClick={() => del.mutate()}>Delete</Button>
          </div>
        </div>
      </Sheet>
    </>
  )
}

export default function Settings() {
  const { auction, isAdmin, base } = useAuction()
  const qc = useQueryClient()
  // The server copy the form is seeded from; replaced only by reload().
  const [seed, setSeed] = useState(auction)
  const [epoch, setEpoch] = useState(0)

  if (!isAdmin) {
    return (
      <section className="ws-page">
        <ErrorState error={{ code: 'FORBIDDEN', message: 'Only auction admins can change settings.' }}>
          <Link to={base} className="btn ghost">Back to hub</Link>
        </ErrorState>
      </section>
    )
  }

  // reload(fresh): re-seed from `fresh` (a save response); without it, refetch the
  // server copy first (conflict path). Either way the form remounts from the new seed.
  const reload = async (fresh) => {
    if (!fresh) {
      await qc.refetchQueries({ queryKey: auctionKey(auction.id), exact: true })
      fresh = qc.getQueryData(auctionKey(auction.id))
    }
    if (fresh) setSeed(fresh)
    setEpoch((n) => n + 1)
  }
  return (
    <section className="ws-page ws-settings-page">
      <SettingsForm key={epoch} snap={seed} onReload={reload} />
      {auction.kind === 'local' && (
        <Suspense fallback={null}>
          <RegistrationPanel auction={auction} />
        </Suspense>
      )}
    </section>
  )
}
