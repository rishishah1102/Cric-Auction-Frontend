import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Button from '../../components/ui/Button'
import ErrorState from '../../components/ui/ErrorState'
import Pill from '../../components/ui/Pill'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toast-context'
import PlayerSearch from './PlayerSearch'
import { fixturePointsKey, getFixturePoints, invalidateSeason, putFixturePoints } from './season-api'

const MIN = -500
const MAX = 1000
const MAX_ROWS = 300
const NOTE_MAX = 80
const INT = /^-?\d+$/

// Row edits keyed by playerId: {points: string, note: string, cleared: bool}.
const base = (r) => ({ points: r ? String(r.points) : '', note: r?.note || '', cleared: false })

function checkPoints(v) {
  if (!INT.test(v.trim())) return 'Enter a whole number.'
  const n = Number(v)
  return n < MIN || n > MAX ? `Between ${MIN} and ${MAX}.` : ''
}

export default function ManualPoints({ auctionId, fixture }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const q = useQuery({ queryKey: fixturePointsKey(auctionId, fixture.id), queryFn: ({ signal }) => getFixturePoints(auctionId, fixture.id, signal) })
  const [edits, setEdits] = useState({})
  const [added, setAdded] = useState([]) // [{id, name, role}]
  const [errs, setErrs] = useState({}) // playerId -> {points, note, playerId}
  const [form, setForm] = useState('')
  const [adding, setAdding] = useState(false)

  const existing = q.data?.points || []
  const byId = new Map(existing.map((r) => [r.playerId, r]))
  const rows = [
    ...[...existing].sort((a, b) => a.name.localeCompare(b.name)).map((r) => ({ id: r.playerId, name: r.name, source: r.source, orig: r })),
    ...added.filter((a) => !byId.has(a.id)).map((a) => ({ id: a.id, name: a.name, source: '', orig: null })),
  ]
  const cur = (row) => edits[row.id] || base(row.orig)

  // Only rows that differ from the saved state are sent.
  const changed = rows.map((row) => {
    const e = cur(row)
    const o = base(row.orig)
    if (e.cleared) return row.orig ? { row, send: { playerId: row.id, points: null } } : null
    if (e.points.trim() === '' ) return null
    if (e.points.trim() === o.points && e.note.trim() === o.note) return null
    return { row, send: { playerId: row.id, points: Number(e.points), note: e.note.trim() } }
  }).filter(Boolean)

  const patch = (id, row, p) => {
    setEdits((all) => ({ ...all, [id]: { ...(all[id] || base(row.orig)), ...p } }))
    setErrs((x) => { const n = { ...x }; delete n[id]; return n })
    setForm('')
  }

  const save = useMutation({
    mutationFn: (list) => putFixturePoints(auctionId, fixture.id, list.map((c) => c.send)),
    meta: { silent: true },
    onSuccess: async (_r, list) => {
      await invalidateSeason(qc, auctionId)
      setEdits({})
      setAdded([])
      setErrs({})
      show({ tone: 'ok', title: `Saved ${list.length} ${list.length === 1 ? 'row' : 'rows'}.` })
    },
    onError: (e, list) => {
      const next = {}
      let banner = ''
      for (const [k, msg] of Object.entries(e.fieldsFlat())) {
        const m = /^points\.(\d+)\.(\w+)$/.exec(k)
        const c = m && list[Number(m[1])]
        if (c) next[c.row.id] = { ...(next[c.row.id] || {}), [m[2]]: msg }
        else banner = banner ? `${banner} ${msg}` : msg
      }
      if (!Object.keys(next).length && !banner) banner = e.message
      if (e.code === 'CONFLICT' || e.code === 'NOT_FOUND') invalidateSeason(qc, auctionId)
      setErrs(next)
      setForm(banner)
    },
  })

  const submit = (ev) => {
    ev.preventDefault()
    const local = {}
    for (const c of changed) {
      const e = cur(c.row)
      if (e.cleared) continue
      const msg = checkPoints(e.points)
      if (msg) local[c.row.id] = { points: msg }
      else if (e.note.trim().length > NOTE_MAX) local[c.row.id] = { note: `At most ${NOTE_MAX} characters.` }
    }
    // A typed value that never made it into `changed` (blank) is simply ignored.
    setErrs(local)
    if (Object.keys(local).length) { setForm('Fix the highlighted rows.'); return }
    if (changed.length > MAX_ROWS) { setForm(`At most ${MAX_ROWS} rows at a time. Save, then continue.`); return }
    setForm('')
    save.mutate(changed)
  }

  const dirty = changed.length > 0
  return (
    <section className="mn card" aria-label="Manual points">
      <div className="cb-head">
        <h3 className="card-h">Manual</h3>
        <span className="mini">{existing.length} {existing.length === 1 ? 'row' : 'rows'} saved</span>
      </div>
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.isPending ? (
        <div aria-busy="true" aria-label="Loading points">{[0, 1].map((i) => <Skeleton key={i} h={72} r={12} />)}</div>
      ) : (
        <form noValidate onSubmit={submit} className="mn-form">
          <p className="mini">Whole points from {MIN} to {MAX}. Clear removes a player's row. Saving a Cricbuzz row makes it manual.</p>
          {form && <p className="field-msg err ws-banner" role="alert">{form}</p>}
          {rows.length === 0 && <p className="mini">No points yet. Add a player to start.</p>}
          <ul className="mn-list">
            {rows.map((row) => {
              const e = cur(row)
              const er = errs[row.id] || {}
              const pid = `mn-p-${row.id}`
              const nid = `mn-n-${row.id}`
              const isChanged = changed.some((c) => c.row.id === row.id)
              return (
                <li key={row.id} className={`mn-row${e.cleared ? ' cleared' : ''}${isChanged ? ' dirty' : ''}`}>
                  <div className="mn-who">
                    <strong className="ellipsis" title={row.name}>{row.name}</strong>
                    {row.source === 'cricbuzz' && <Pill>Cricbuzz</Pill>}
                    {row.source === 'manual' && <Pill tone="warn">Manual</Pill>}
                  </div>
                  <div className="mn-fields">
                    <div className={`field${er.points ? ' has-error' : ''}`}>
                      <label htmlFor={pid} className="field-label">Points</label>
                      <input id={pid} className="field-input num" inputMode="text" pattern="-?[0-9]*" autoComplete="off" value={e.cleared ? '' : e.points} placeholder={e.cleared ? 'Cleared' : ''} disabled={e.cleared}
                        aria-invalid={er.points ? true : undefined} aria-describedby={er.points ? `${pid}-err` : undefined}
                        onChange={(ev) => patch(row.id, row, { points: ev.target.value })} />
                    </div>
                    <div className={`field${er.note ? ' has-error' : ''}`}>
                      <label htmlFor={nid} className="field-label">Note</label>
                      <input id={nid} className="field-input" maxLength={NOTE_MAX} autoComplete="off" value={e.note} disabled={e.cleared}
                        aria-invalid={er.note ? true : undefined} aria-describedby={er.note ? `${nid}-err` : undefined}
                        onChange={(ev) => patch(row.id, row, { note: ev.target.value })} />
                    </div>
                    {row.orig ? (
                      <Button variant="ghost" size="sm" aria-label={`${e.cleared ? 'Keep' : 'Clear'} points for ${row.name}`} onClick={() => patch(row.id, row, { cleared: !e.cleared })}>{e.cleared ? 'Keep' : 'Clear'}</Button>
                    ) : (
                      <Button variant="ghost" size="sm" aria-label={`Remove ${row.name}`} onClick={() => { setAdded((a) => a.filter((x) => x.id !== row.id)); setEdits((all) => { const n = { ...all }; delete n[row.id]; return n }) }}>Remove</Button>
                    )}
                  </div>
                  {row.orig && !e.cleared && e.points.trim() === '' && <p className="mini">Use Clear to remove</p>}
                  {er.points && <p id={`${pid}-err`} className="field-msg err" role="alert">{er.points}</p>}
                  {er.note && <p id={`${nid}-err`} className="field-msg err" role="alert">{er.note}</p>}
                  {er.playerId && <p className="field-msg err" role="alert">{row.name}: {er.playerId}</p>}
                </li>
              )
            })}
          </ul>
          {adding ? (
            <div className="mn-add">
              <PlayerSearch auctionId={auctionId} label="Add player" exclude={new Set(rows.map((r) => r.id))}
                onPick={(p) => { setAdded((a) => [...a, p]); setAdding(false) }} />
              <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setAdding(true)}>Add player</Button>
          )}
          <div className="ws-form-foot">
            {dirty && <Button variant="ghost" onClick={() => { setEdits({}); setAdded([]); setErrs({}); setForm('') }}>Discard</Button>}
            <Button type="submit" disabled={!dirty} loading={save.isPending}>{dirty ? `Save ${changed.length} ${changed.length === 1 ? 'change' : 'changes'}` : 'Save'}</Button>
          </div>
        </form>
      )}
    </section>
  )
}
