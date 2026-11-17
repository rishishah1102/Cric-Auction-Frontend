import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import Button from '../../components/ui/Button'
import Sheet from '../../components/ui/Sheet'
import PlayerSearch from './PlayerSearch'
import { putMappings } from './season-api'

const keyOf = (u) => `${u.cricbuzzId}:${u.name}`
const REASON = { unmatched: 'No match', ambiguous: 'More than one match', conflict: 'Conflict' }

function Row({ auctionId, u, choice, error, onChoose }) {
  const cands = (u.candidates || []).map((id, i) => ({ id, name: u.candidateNames?.[i] || 'Player' }))
  const [other, setOther] = useState(choice && !cands.some((c) => c.id === choice.id))
  const group = `map-${keyOf(u)}`
  const usable = u.cricbuzzId > 0
  return (
    <fieldset className="mp-row" disabled={!usable}>
      <legend className="mp-name"><strong>{u.name}</strong> <span className="mini">{[u.team, REASON[u.reason] || u.reason].filter(Boolean).join(' · ')}</span></legend>
      {!usable && <p className="mini">Cricbuzz gave no id for this name, so it cannot be mapped. Enter its points by hand.</p>}
      {cands.map((c) => (
        <label key={c.id} className="ep-check">
          <input type="radio" name={group} checked={choice?.id === c.id} onChange={() => { setOther(false); onChoose({ id: c.id, name: c.name }) }} />
          <span>{c.name}</span>
        </label>
      ))}
      <label className="ep-check">
        <input type="radio" name={group} checked={other} onChange={() => { setOther(true); onChoose(null) }} />
        <span>Someone else</span>
      </label>
      {other && (
        <>
          {choice && <p className="mini">Selected: <b>{choice.name}</b></p>}
          <PlayerSearch auctionId={auctionId} label={`Search a player for ${u.name}`} onPick={(p) => onChoose({ id: p.id, name: p.name })} />
        </>
      )}
      {error && <p className="field-msg err" role="alert">{error}</p>}
    </fieldset>
  )
}

export default function MappingSheet({ auctionId, unmatched, onClose, onDone }) {
  const [rows] = useState(unmatched)
  const [choices, setChoices] = useState({})
  const [errs, setErrs] = useState({})
  const [form, setForm] = useState('')
  const chosen = rows.filter((u) => choices[keyOf(u)])
  const save = useMutation({
    mutationFn: (list) => putMappings(auctionId, list.map((u) => ({ playerId: choices[keyOf(u)].id, cricbuzzId: u.cricbuzzId, cricbuzzName: u.name }))),
    meta: { silent: true },
    onSuccess: (r) => onDone({ reapplied: r?.reapplied || [], skipped: r?.skipped || [] }),
    onError: (e, list) => {
      const next = {}
      let banner = ''
      if (e.code === 'MAPPING_CONFLICT') {
        // The server rejects the whole batch and does not say which row; one row gets it inline.
        if (list.length === 1) next[keyOf(list[0])] = e.message
        else banner = `${e.message} Nothing was saved. Change the selection and save again.`
      } else {
        const flat = e.fieldsFlat()
        for (const [k, msg] of Object.entries(flat)) {
          const m = /^mappings\.(\d+)\./.exec(k)
          if (m && list[Number(m[1])]) next[keyOf(list[Number(m[1])])] = msg
          else banner = banner ? `${banner} ${msg}` : msg
        }
        if (!Object.keys(next).length && !banner) banner = e.message
      }
      setErrs(next)
      setForm(banner)
    },
  })
  const choose = (u, p) => {
    setChoices((c) => { const n = { ...c }; if (p) n[keyOf(u)] = p; else delete n[keyOf(u)]; return n })
    setErrs((e) => { const n = { ...e }; delete n[keyOf(u)]; return n })
    setForm('')
  }
  return (
    <Sheet open onClose={onClose} title="Map Cricbuzz names">
      <div className="mp-form">
        <p className="mini">Pick who each Cricbuzz name is. Saving re-applies fixtures from the saved scorecard, with no new Cricbuzz call.</p>
        {form && <p className="field-msg err ws-banner" role="alert">{form}</p>}
        {rows.map((u) => <Row key={keyOf(u)} auctionId={auctionId} u={u} choice={choices[keyOf(u)]} error={errs[keyOf(u)]} onChoose={(p) => choose(u, p)} />)}
        <div className="ws-form-foot">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={chosen.length === 0} loading={save.isPending} onClick={() => { setErrs({}); setForm(''); save.mutate(chosen) }}>Save {chosen.length > 0 ? `${chosen.length} ` : ''}{chosen.length === 1 ? 'mapping' : 'mappings'}</Button>
        </div>
      </div>
    </Sheet>
  )
}
