import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { formatCr } from '../../lib/format'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import ImageField from '../../components/ui/ImageField'
import Segmented from '../../components/ui/Segmented'
import { BiddingFields, BudgetFields } from '../rules/RulesFields'
import { KINDS, KIND_LABEL, MODE_LABEL, hasOverseas, RULE_DEFAULTS, ROLE_MINS, buildRules, crText, formUnit, friendlyRuleErrors, roleMinTotal } from '../rules/rules-model'
import { MINE_KEY } from './useMyAuctions'
import './lobby.css'

const STEPS = ['Basics', 'Budget & squad', 'Bidding', 'Review']
function stepOfField(key) {
  if (/^rules\.(increments|bidMode)/.test(key)) return 2
  if (key.startsWith('rules.')) return 1
  return 0
}

export default function CreateAuction() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState({})
  const [f, setF] = useState({
    name: '', imageUrl: '', kind: 'fantasy', when: '',
    ...RULE_DEFAULTS,
  })

  const set = (patch, ...clear) => {
    setF((p) => ({ ...p, ...patch }))
    setErrors((e) => {
      const keys = clear.length ? clear : Object.keys(patch)
      if (!keys.some((k) => e[k])) return e
      const n = { ...e }
      keys.forEach((k) => delete n[k])
      return n
    })
  }
  const create = useMutation({
    mutationFn: (body) => api('/auctions', { method: 'POST', body }),
    meta: { silent: true },
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: MINE_KEY })
      navigate(`/a/${encodeURIComponent(a.id)}`, { replace: true })
    },
    onError: (e) => {
      const flat = friendlyRuleErrors(e.fieldsFlat(), f, f.kind)
      const keys = Object.keys(flat)
      if (keys.length) {
        setErrors(flat)
        setStep(Math.min(...keys.map(stepOfField)))
      } else {
        setErrors({ form: e.message })
      }
    },
  })

  // Parses the form into the request body; errs collects client-side problems.
  const build = () => {
    const errs = {}
    const name = f.name.trim()
    if (name.length < 2) errs.name = 'Give your auction a name of at least 2 characters.'
    else if (name.length > 60) errs.name = 'Keep it to 60 characters or fewer.'
    const rules = buildRules(f, errs, f.kind)
    let scheduledAt = null
    if (f.when) {
      const d = new Date(f.when)
      if (Number.isNaN(d.getTime())) errs.scheduledAt = 'Pick a valid date and time.'
      else scheduledAt = d.toISOString()
    }
    const body = {
      name, imageUrl: f.imageUrl, kind: f.kind, scheduledAt,
      rules,
    }
    return { body, errs }
  }

  const next = () => {
    const { errs } = build()
    const mine = Object.fromEntries(Object.entries(errs).filter(([k]) => stepOfField(k) === step))
    // Keep errors that belong to other steps; replace this step's.
    setErrors((e) => ({ ...Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'form' && stepOfField(k) !== step)), ...mine }))
    if (Object.keys(mine).length) return
    setStep((s) => s + 1)
  }

  const submit = () => {
    const { body, errs } = build()
    const keys = Object.keys(errs)
    if (keys.length) {
      setErrors(errs)
      setStep(Math.min(...keys.map(stepOfField)))
      return
    }
    setErrors({})
    create.mutate(body)
  }

  const err = (k) => (stepOfField(k) === step ? errors[k] : undefined)
  return (
    <section className="lobby-page narrow wiz">
      <p className="eyebrow scrim">Step {step + 1} of 4</p>
      <div className="wz-prog" role="progressbar" aria-label="Wizard progress" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1}>
        {STEPS.map((s, i) => <i key={s} className={i < step ? 'done' : i === step ? 'cur' : ''} />)}
      </div>
      <h1 className="h-display wz-title scrim">{STEPS[step]}</h1>

      <form className="wz-form" noValidate onSubmit={(e) => { e.preventDefault(); if (step < 3) next(); else submit() }}>
      {errors.form && <p className="field-msg err wz-form-err" role="alert">{errors.form}</p>}

      {step === 0 && (
        <div className="wz-body">
          <Field label="Auction name" value={f.name} maxLength={60} placeholder="Weekend Premier League" onChange={(e) => set({ name: e.target.value })} error={err('name')} autoFocus />
          <div className="group">
            <span className="field-label">Kind</span>
            <Segmented label="Kind" options={KINDS} value={f.kind} onChange={(kind) => set({ kind })} />
            {err('kind') && <p className="field-msg err">{err('kind')}</p>}
            <p className="field-msg">{f.kind === 'fantasy' ? 'IPL: real IPL players, overseas limits, and a fantasy points season after the auction.' : 'Local: your own club or friends. No overseas limits, no points season.'}</p>
          </div>
          <Field label="Date and time (optional)" type="datetime-local" value={f.when} onChange={(e) => set({ when: e.target.value }, 'scheduledAt', 'when')} error={err('scheduledAt')} />
          <ImageField label="Cover image (optional)" value={f.imageUrl} onChange={(imageUrl) => set({ imageUrl })} error={err('imageUrl')} />
        </div>
      )}

      {step === 1 && (
        <div className="wz-body"><BudgetFields f={f} set={set} err={err} kind={f.kind} /></div>
      )}

      {step === 2 && (
        <div className="wz-body"><BiddingFields f={f} set={set} err={err} errors={errors} kind={f.kind} /></div>
      )}

      {step === 3 && (
        <div className="wz-body">
          <dl className="glass review">
            <div><dt>Name</dt><dd className="ellipsis" title={f.name}>{f.name.trim()}</dd></div>
            <div><dt>Kind</dt><dd>{KIND_LABEL[f.kind]}</dd></div>
            <div><dt>When</dt><dd>{f.when ? new Date(f.when).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not scheduled'}</dd></div>
            <div><dt>Purse</dt><dd className="num">{formatCr(f.purse, formUnit(f, f.kind))}</dd></div>
            <div><dt>Base price</dt><dd className="num">{formatCr(f.basePrice, formUnit(f, f.kind))}</dd></div>
            <div><dt>Squad</dt><dd className="num">{f.squadMin} to {f.squadMax}</dd></div>
            {hasOverseas(f.kind) && <div><dt>Overseas cap</dt><dd className="num">{f.overseasMax}</dd></div>}
            {hasOverseas(f.kind) && roleMinTotal(f) > 0 && <div><dt>Role minimums</dt><dd className="num">{ROLE_MINS.filter((r) => f[r.key] > 0).map((r) => `${f[r.key]} ${r.label.toLowerCase()}`).join(' · ')}</dd></div>}
            <div><dt>Bid mode</dt><dd>{MODE_LABEL[f.bidMode]}</dd></div>
            <div><dt>Increments</dt><dd className="num">{f.tiers.map((t, i) => `${i === f.tiers.length - 1 ? `Above ${crText(f.tiers[i - 1]?.upTo || 0, formUnit(f, f.kind))}` : `Up to ${crText(t.upTo, formUnit(f, f.kind))}`}: ${crText(t.step, formUnit(f, f.kind))}`).join(' · ')}</dd></div>
          </dl>
        </div>
      )}

      <div className="wz-foot">
        {step > 0
          ? <Button variant="ghost" onClick={() => setStep(step - 1)}>Back</Button>
          : <Button variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>}
        {step < 3
          ? <Button type="submit">Next</Button>
          : <Button type="submit" loading={create.isPending}>Create auction</Button>}
      </div>
      </form>
    </section>
  )
}
