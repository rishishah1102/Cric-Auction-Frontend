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
// bowlers, with dashed open slots up to eleven. Next to it, the whole squad
// grouped by role with an add/remove control per player.
export default function Ground({ xi, squad, color, editable, onToggle: toggle }) {
  const [role, setRole] = useState('')
  const onToggle = (id) => {
    toggle(id)
    requestAnimationFrame(() => document.querySelector(`[data-pid="${id}"]`)?.focus())
  }
  const inXi = new Set(xi.map((p) => p.id))
  const rows = ROLE_ORDER.map(([r, short]) => [short, xi.filter((p) => p.role === r)]).filter(([, l]) => l.length)
  const other = xi.filter((p) => !ROLE_ORDER.some((r) => r[0] === p.role))
  if (other.length) rows.push(['', other])
  const empty = Math.max(0, XI_RULES.size - xi.length)
  const full = xi.length >= XI_RULES.size
  const drop = (e) => {
    if (!editable) return
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain')
    if (id && e.dataTransfer.getData('application/x-xi-from') === 'squad') onToggle(id)
  }
  const over = (e) => { if (editable) e.preventDefault() }
  const groups = ROLE_ORDER.map(([r, , label]) => [r, label, squad.filter((p) => p.role === r)]).filter(([, , l]) => l.length)

  return (
    <div className="xi-board">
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
            <ul>{Array.from({ length: empty }, (_, i) => <li key={i} className="xp-slot" aria-hidden="true"><span className="xp-ghost"><Icon name="plus" size={16} /></span></li>)}</ul>
          </div>
        )}
        {xi.length === 0 && <p className="xp-hint">{editable ? 'Add players from the squad to build your XI.' : 'No XI picked yet.'}</p>}
      </section>

      <section className="xi-squad glass" aria-label="Squad">
        <header className="xs-head">
          <h3 className="card-h">Squad <span className="num dim">{squad.length}</span></h3>
          <div className="xs-filter" role="group" aria-label="Filter by role">
            <button type="button" className={`chip${!role ? ' on' : ''}`} aria-pressed={!role} onClick={() => setRole('')}>All</button>
            {ROLE_ORDER.filter(([r]) => squad.some((p) => p.role === r)).map(([r, short]) => (
              <button key={r} type="button" className={`chip${role === r ? ' on' : ''}`} aria-pressed={role === r} onClick={() => setRole(role === r ? '' : r)}>{short}</button>
            ))}
          </div>
        </header>
        {squad.length === 0 ? <p className="mini">This team has no players yet.</p> : (
          <div className="xs-list">
            {groups.filter(([r]) => !role || r === role).map(([r, label, list]) => (
              <div key={r} className="xs-group">
                <h4 className="xs-gh">{label} <span className="num">{list.filter((p) => inXi.has(p.id)).length}/{list.length}</span></h4>
                <ul>
                  {list.map((p) => {
                    const on = inXi.has(p.id)
                    const blocked = !on && full
                    return (
                      <li key={p.id}>
                        <div className={`xs-row${on ? ' on' : ''}`} draggable={editable && !on}
                          onDragStart={(e) => { e.dataTransfer.setData('text/plain', p.id); e.dataTransfer.setData('application/x-xi-from', 'squad') }}>
                          <Jersey number={p.number} color={color} size={30} />
                          <span className="xs-name ellipsis">{p.name}{p.overseas && <Overseas size={11} />}</span>
                          {editable ? (
                            <button type="button" className={`xs-btn${on ? ' on' : ''}`} data-pid={on ? undefined : p.id} disabled={blocked}
                              aria-pressed={on} aria-label={`${on ? 'Remove from' : 'Add to'} the XI: ${p.name}`} onClick={() => onToggle(p.id)}>
                              <Icon name={on ? 'check' : 'plus'} size={16} />
                            </button>
                          ) : on && <span className="xs-in">In XI</span>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
