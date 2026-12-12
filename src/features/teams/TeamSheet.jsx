import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { serverErrors } from '../../lib/server-errors'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import ImageField from '../../components/ui/ImageField'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import { useAuction } from '../workspace/workspace-context'
import { COLOR_NAMES, paletteColors, refreshTeams } from './teams-model'

const CODE_RE = /^[A-Z0-9]{2,3}$/

function TeamForm({ team, taken, onClose, onSaved, onReload }) {
  const { auction } = useAuction()
  const qc = useQueryClient()
  const { show } = useToast()
  const creating = !team
  const [colors] = useState(() => {
    const p = paletteColors()
    if (team?.color && !p.includes(team.color.toLowerCase())) p.unshift(team.color.toLowerCase())
    return p
  })
  const [f, setF] = useState(() => ({
    name: team?.name || '', shortCode: team?.shortCode || '', logoUrl: team?.logoUrl || '',
    color: team?.color?.toLowerCase() || colors.find((c) => !taken.includes(c)) || colors[0],
  }))
  const [errors, setErrors] = useState({})
  const set = (patch) => {
    setF((p) => ({ ...p, ...patch }))
    setErrors((e) => { const n = { ...e }; delete n.form; Object.keys(patch).forEach((k) => delete n[k]); return n })
  }

  const save = useMutation({
    mutationFn: (body) => (creating
      ? api(`/auctions/${encodeURIComponent(auction.id)}/teams`, { method: 'POST', body })
      : api(`/auctions/${encodeURIComponent(auction.id)}/teams/${encodeURIComponent(team.id)}`, { method: 'PATCH', body: { ...body, version: team.version } })),
    meta: { silent: true },
    onSuccess: (t) => {
      refreshTeams(qc, auction.id)
      show({ tone: 'ok', title: creating ? `${t.name} added.` : `${t.name} saved.` })
      onSaved?.(t)
      onClose()
    },
    onError: (e) => {
      if (e.code === 'CONFLICT') {
        show({ tone: 'warn', title: 'Someone else changed this team. Reloaded.' })
        onReload?.()
        return
      }
      const flat = e.fieldsFlat()
      if (e.code === 'ALREADY_EXISTS') for (const k of Object.keys(flat)) flat[k] = e.message
      setErrors(serverErrors(e, ['name', 'shortCode', 'color', 'logoUrl'], flat))
    },
  })

  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    const name = f.name.trim()
    const code = f.shortCode.trim().toUpperCase()
    if (name.length < 2 || name.length > 40) errs.name = 'Name must be 2 to 40 characters.'
    if (code && !CODE_RE.test(code)) errs.shortCode = 'Use 2 or 3 letters or digits.'
    if (!creating && !code) errs.shortCode = 'Use 2 or 3 letters or digits.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    save.mutate({ name, ...(code ? { shortCode: code } : {}), color: f.color, logoUrl: f.logoUrl })
  }

  return (
    <form className="ps-form" noValidate onSubmit={submit}>
      {errors.form && <p className="field-msg err ws-banner" role="alert">{errors.form}</p>}
      <Field label="Team name" value={f.name} maxLength={40} data-autofocus onChange={(e) => set({ name: e.target.value })} error={errors.name} />
      <Field label="Short code" value={f.shortCode} maxLength={3} autoCapitalize="characters" onChange={(e) => set({ shortCode: e.target.value.toUpperCase() })}
        error={errors.shortCode} hint={creating ? 'Optional. 2 or 3 letters; made from the name if left empty.' : undefined} />
      <div className="group">
        <span className="field-label" id="ts-colour">Colour</span>
        <div className="swatches" role="radiogroup" aria-labelledby="ts-colour">
          {colors.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={f.color === c} aria-label={COLOR_NAMES[c] || c} title={COLOR_NAMES[c] || c} className={`swatch${f.color === c ? ' on' : ''}`}
              style={{ '--c': c }} onClick={() => set({ color: c })} />
          ))}
        </div>
        {errors.color && <p className="field-msg err">{errors.color}</p>}
      </div>
      <ImageField label="Logo" value={f.logoUrl} onChange={(logoUrl) => set({ logoUrl })} error={errors.logoUrl} />
      <div className="ws-form-foot">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={save.isPending}>{creating ? 'Add team' : 'Save'}</Button>
      </div>
    </form>
  )
}

// `team` absent means create. `taken` lists colours other teams already use.
// The form edits the snapshot taken when the sheet opens; a live refetch never resets it.
// A fresh snapshot comes only from remounting (the parent bumps `key` after a CONFLICT reload).
export default function TeamSheet({ team, taken = [], onClose, onSaved, onReload }) {
  const [snap] = useState(team)
  return (
    <Sheet open onClose={onClose} title={snap ? 'Edit team' : 'Add team'}>
      <TeamForm team={snap} taken={taken} onClose={onClose} onSaved={onSaved} onReload={onReload} />
    </Sheet>
  )
}
