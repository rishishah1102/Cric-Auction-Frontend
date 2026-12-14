import { useState } from 'react'
import Icon from '../../components/ui/Icon'
import Jersey from '../../components/ui/Jersey'
import Overseas from '../../components/ui/Overseas'
import { ROLE_ORDER, XI_RULES } from './xi-rules'

const roleName = (r) => ROLE_ORDER.find((x) => x[0] === r)?.[2]?.replace(/s$/, '') || r

// One player on the pitch. Editable: tap sends them back to the squad.
function PitchSlot({ p, color, editable, onToggle }) {
  const body = (
    <>
      <span className="xp-shirt"><Jersey number={p.number} color={color} size={46} />{p.overseas && <Overseas size={11} className="xp-os" />}</span>
      <span className="xp-name ellipsis">{p.name}</span>
      {editable && <span className="xp-x" aria-hidden="true"><Icon name="close" size={10} /></span>}
    </>
  )
  if (!editable) return <li className="xp-slot"><span className="xp-chip">{body}</span></li>
  return (
    <li className="xp-slot">
      <button type="button" className="xp-chip" data-pid={p.id} draggable
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', p.id); e.dataTransfer.setData('application/x-xi-from', 'xi') }}
        onClick={() => onToggle(p.id)} aria-label={`Remove from the XI: ${p.name}, ${roleName(p.role)}`}>
        {body}
      </button>
    </li>
  )
}

// The XI drawn as a field: keepers at the top, then batters, all-rounders and
// bowlers, with dashed open slots up to eleven.
export function Pitch({ xi, color, editable, onToggle, onAdd }) {
  const rows = ROLE_ORDER.map(([r, short]) => [short, xi.filter((p) => p.role === r)]).filter(([, l]) => l.length)
  const other = xi.filter((p) => !ROLE_ORDER.some((r) => r[0] === p.role))
  if (other.length) rows.push(['', other])
  const empty = Math.max(0, XI_RULES.size - xi.length)
  const drop = (e) => {
    if (!editable) return
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain')
    if (id && e.dataTransfer.getData('application/x-xi-from') === 'squad') onToggle(id)
  }
  const over = (e) => { if (editable) e.preventDefault() }
  return (
    <section className="xi-turf" aria-label="Playing XI" onDragOver={over} onDrop={drop}>
      <div className="xi-turf-art" aria-hidden="true"><i className="xi-strip" /><i className="xi-ring" /></div>
      {rows.map(([short, list]) => (
        <div key={short || 'other'} className="xp-row">
          {short && <span className="xp-rl">{short}</span>}
          <ul>{list.map((p) => <PitchSlot key={p.id} p={p} color={color} editable={editable} onToggle={onToggle} />)}</ul>
        </div>
      ))}
      {empty > 0 && (
        <div className="xp-row">
          <span className="xp-rl">Open</span>
          <ul>{Array.from({ length: empty }, (_, i) => (
            <li key={i} className="xp-slot" aria-hidden={editable && onAdd ? undefined : 'true'}>
              {editable && onAdd
                ? <button type="button" className="xp-ghost add" onClick={onAdd} aria-label="Add a player to the XI"><Icon name="plus" size={18} /></button>
                : <span className="xp-ghost">{editable && <Icon name="plus" size={16} />}</span>}
            </li>
          ))}</ul>
        </div>
      )}
      {xi.length === 0 && <p className="xp-hint">{editable ? 'Tap a + to add players.' : 'No XI picked yet.'}</p>}
    </section>
  )
}

// Fantasy-style picker: one tab per role with its count and allowed range,
// then that role's players with a circular add/remove control.
export function RolePicker({ xi, squad, color, editable, onToggle, ranges, initialTab, className = '' }) {
  const present = ROLE_ORDER.filter(([r]) => squad.some((p) => p.role === r))
  const [tab, setTab] = useState(initialTab || present[0]?.[0] || 'keeper')
  const inXi = new Set(xi.map((p) => p.id))
  const full = xi.length >= XI_RULES.size
  const cur = ROLE_ORDER.find(([r]) => r === tab) || ROLE_ORDER[0]
  const list = squad.filter((p) => p.role === tab)
  const [lo, hi] = ranges[tab] || [0, XI_RULES.size]
  const picked = list.filter((p) => inXi.has(p.id)).length
  return (
    <section className={`ft-picker glass ${className}`} aria-label="Squad">
      <div className="ft-tabs" role="tablist" aria-label="Role">
        {ROLE_ORDER.map(([r, short]) => {
          const total = squad.filter((p) => p.role === r).length
          return (
            <button key={r} type="button" role="tab" aria-selected={tab === r} className={`ft-tab${tab === r ? ' on' : ''}`} onClick={() => setTab(r)}
              aria-label={`${short}, ${total} in squad`}>
              {short}<span className="num">({total})</span>
            </button>
          )
        })}
      </div>
      {editable && (
        <p className="ft-hint">
          <span>Pick {lo === hi ? lo : `${lo}–${hi}`} {cur[2]}</span>
          <span className={`ft-hint-n${picked >= lo ? ' ok' : ''}`}>{picked} picked</span>
        </p>
      )}
      {list.length === 0 ? <p className="mini ft-empty">No {cur[2].toLowerCase()} in this squad.</p> : (
        <ul className="ft-list">
          {list.map((p, i) => {
            const on = inXi.has(p.id)
            const blocked = !on && (full || picked >= hi)
            const inner = (
              <>
                <span className="ft-av"><Jersey number={p.number} color={color} size={36} /></span>
                <span className="ft-who">
                  <b className="ellipsis">{p.name}</b>
                  <small>{cur[2].replace(/s$/, '')}{p.overseas && <><span aria-hidden="true"> · </span><Overseas size={12} /></>}</small>
                </span>
                {(editable || on) && <span className={`ft-add${on ? ' on' : ''}`} aria-hidden="true"><Icon name={on ? 'check' : 'plus'} size={16} /></span>}
              </>
            )
            return (
              <li key={p.id} style={{ animationDelay: `${Math.min(i, 10) * 25}ms` }}>
                {editable ? (
                  <button type="button" className={`ft-row${on ? ' on' : ''}`} data-pid={on ? undefined : p.id} disabled={blocked}
                    aria-pressed={on} aria-label={`${on ? 'Remove from' : 'Add to'} the XI: ${p.name}`} onClick={() => onToggle(p.id)}>{inner}</button>
                ) : <div className={`ft-row ro${on ? ' on' : ''}`}>{inner}</div>}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
