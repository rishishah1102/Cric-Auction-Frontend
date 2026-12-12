import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import QuestionInput from './QuestionInput'
import {
  LIMITS, LOCKED, QTYPES, ROLE_OPTIONS, formErrors, hasOptions, mapFormServerErrors, newQuestion, regKey, typeLabel,
} from './registration-model'

const withKeys = (qs) => qs.map((q) => ({ ...q, key: q.id, help: q.help || '' }))
const strip = (qs) => qs.map((q) => ({
  id: q.id, type: q.type, required: q.required, label: q.label.trim(), help: (q.help || '').trim(),
  options: q.options?.map((o) => o.trim()),
}))

function QuestionCard({ q, i, count, err, update, move, askRemove }) {
  const locked = LOCKED.has(q.type)
  return (
    <li className={`rq-card${q.label.trim() ? '' : ' rq-unasked'}`}>
      <div className="rq-head">
        <span className="rq-type">{typeLabel(q.type)}{locked && ' · always asked'}</span>
        {!locked && (
          <div className="rq-tools">
            <button type="button" className="rq-icon" aria-label="Move up" disabled={i <= LOCKED.size} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="rq-icon" aria-label="Move down" disabled={i >= count - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="text-link rq-del" onClick={() => askRemove(i)}>Remove</button>
          </div>
        )}
      </div>
      <Field label="Question" value={q.label} maxLength={LIMITS.label} onChange={(e) => update(i, { label: e.target.value })} error={err(`${i}.label`)} />
      <Field label="Help text (optional)" value={q.help} maxLength={LIMITS.help} onChange={(e) => update(i, { help: e.target.value })} error={err(`${i}.help`)} />
      {q.type === 'role' && (
        <div className="group">
          <span className="field-label">Options (fixed, one answer)</span>
          <div className="rq-fixed-opts">{ROLE_OPTIONS.map((o) => <span key={o} className="pill muted">{o}</span>)}</div>
        </div>
      )}
      {hasOptions(q.type) && (
        <div className="group">
          <span className="field-label">Options</span>
          <ul className="rq-opts">
            {q.options.map((o, k) => (
              <li key={k}>
                <input className="field-input" value={o} maxLength={LIMITS.option} aria-label={`Option ${k + 1}`}
                  onChange={(e) => update(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} />
                <button type="button" className="rq-icon" aria-label={`Remove option ${k + 1}`} disabled={q.options.length <= LIMITS.options[0]}
                  onClick={() => update(i, { options: q.options.filter((_, j) => j !== k) })}>×</button>
              </li>
            ))}
          </ul>
          {q.options.length < LIMITS.options[1] && (
            <button type="button" className="text-link" onClick={() => update(i, { options: [...q.options, ''] })}>+ Add option</button>
          )}
          {err(`${i}.options`) && <p className="field-msg err">{err(`${i}.options`)}</p>}
        </div>
      )}
      {!locked && (
        <label className="ps-check">
          <input type="checkbox" checked={q.required} onChange={(e) => update(i, { required: e.target.checked })} />
          <span>Required</span>
        </label>
      )}
      {err(`${i}.type`) && <p className="field-msg err">{err(`${i}.type`)}</p>}
    </li>
  )
}

export default function FormBuilder({ auctionId, form }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const [qs, setQs] = useState(() => withKeys(form.questions))
  const [errors, setErrors] = useState({})
  const [removing, setRemoving] = useState(-1)
  const [preview, setPreview] = useState(false)
  const [dirty, setDirty] = useState(false)
  const err = (k) => errors[k]

  const change = (next) => { setQs(next); setDirty(true) }
  const update = (i, patch) => {
    change(qs.map((q, j) => (j === i ? { ...q, ...patch } : q)))
    setErrors((e) => {
      const n = { ...e }
      Object.keys(patch).forEach((f) => delete n[`${i}.${f}`])
      delete n.form
      return n
    })
  }
  const move = (i, d) => {
    const j = i + d
    if (j < LOCKED.size || j >= qs.length) return
    const next = qs.slice()
    ;[next[i], next[j]] = [next[j], next[i]]
    change(next)
    setErrors({})
  }
  const add = (type) => { change([...qs, newQuestion(type)]); setErrors({}) }
  const remove = (i) => { change(qs.filter((_, j) => j !== i)); setRemoving(-1); setErrors({}) }

  const save = useMutation({
    mutationFn: (body) => api(`/auctions/${encodeURIComponent(auctionId)}/registration/form`, { method: 'PUT', body }),
    meta: { silent: true },
    onSuccess: (f) => {
      qc.setQueryData(regKey(auctionId), (old) => ({ ...old, form: f }))
      setQs(withKeys(f.questions))
      setDirty(false)
      show({ tone: 'ok', title: 'Registration form saved.' })
    },
    onError: async (e) => {
      if (e.code === 'CONFLICT') {
        show({ tone: 'warn', title: 'Someone else changed the form. Reloaded.' })
        await qc.refetchQueries({ queryKey: regKey(auctionId) })
        return
      }
      const mapped = mapFormServerErrors(e.fieldsFlat?.() || {})
      setErrors(Object.keys(mapped).length ? mapped : { form: e.message })
    },
  })
  const submit = () => {
    const errs = formErrors(qs)
    setErrors(errs)
    if (Object.keys(errs).length) return
    save.mutate({ questions: strip(qs), version: form.version })
  }

  const has = (t) => qs.some((q) => q.type === t)
  const addable = QTYPES.filter((t) => !t.hidden && !(t.once && has(t.value)))
  // A field cannot be saved without its question text.
  const blank = qs.filter((q) => !q.label.trim()).length
  return (
    <section className="ws-block rq-builder">
      <div className="rq-bar">
        <h2 className="card-h">Registration form</h2>
        <button type="button" className="text-link" onClick={() => setPreview((p) => !p)}>{preview ? 'Edit' : 'Preview'}</button>
      </div>
      <p className="mini">Players fill this in from the registration link. Each submission becomes a player.</p>
      {errors.form && <p className="field-msg err ws-banner" role="alert">{errors.form}</p>}
      {errors.questions && <p className="field-msg err ws-banner" role="alert">{errors.questions}</p>}
      {preview ? (
        <div className="rq-preview">
          {qs.map((q) => <QuestionInput key={q.key} q={q} value={q.type === 'multi' ? [] : ''} onChange={() => {}} />)}
        </div>
      ) : (
        <ol className="rq-list">
          {qs.map((q, i) => (
            <QuestionCard key={q.key} q={q} i={i} count={qs.length} err={err} update={update} move={move} askRemove={setRemoving} />
          ))}
        </ol>
      )}
      {!preview && qs.length < LIMITS.questions && (
        <div className="rq-add">
          <span className="field-label">Add a question</span>
          <div className="rq-chips">
            {addable.map((t) => <button key={t.value} type="button" className="chip" onClick={() => add(t.value)}>+ {t.label}</button>)}
          </div>
        </div>
      )}
      <div className="ws-save">
        <Button disabled={!dirty || blank > 0} loading={save.isPending} onClick={submit}>Save form</Button>
        {blank > 0
          ? <span className="mini rq-blank" role="status">Write the question for {blank === 1 ? 'the highlighted field' : `all ${blank} highlighted fields`} to save.</span>
          : !dirty && <span className="mini">No changes yet.</span>}
      </div>
      <Sheet open={removing >= 0} onClose={() => setRemoving(-1)} title="Remove this question?">
        <div className="ws-form">
          <p><b>{qs[removing]?.label || 'This question'}</b> will be removed from the form. Answers already given stay saved but hidden.</p>
          <div className="ws-form-foot">
            <Button variant="ghost" data-autofocus onClick={() => setRemoving(-1)}>Keep it</Button>
            <Button variant="danger" onClick={() => remove(removing)}>Remove</Button>
          </div>
        </div>
      </Sheet>
    </section>
  )
}
