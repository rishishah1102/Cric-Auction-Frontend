import Icon from '../../components/ui/Icon'
import Jersey from '../../components/ui/Jersey'
import { ROLE_ORDER, XI_RULES } from './xi-rules'

const roleLabel = (r) => ROLE_ORDER.find((x) => x[0] === r)?.[2]?.replace(/s$/, '').replace('Wicket-keeper', 'keeper') || r


function Slot({ p, color, editable, onToggle, from }) {
  const body = (
    <>
      <Jersey number={p.number} color={color} size={40} />
      <span className="xi-name ellipsis">{p.name}</span>
      {p.overseas && <span className="xi-os" title="Overseas" aria-label="Overseas"><Icon name="plane" size={12} /></span>}
    </>
  )
  if (!editable) return <li className={`xi-slot ${from}`}><span className="xi-chip static">{body}</span></li>
  return (
    <li className={`xi-slot ${from}`}>
      <button
        type="button"
        className="xi-chip"
        data-pid={p.id}
        draggable
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', p.id); e.dataTransfer.setData('application/x-xi-from', from); e.dataTransfer.effectAllowed = 'move' }}
        onClick={() => onToggle(p.id)}
        aria-label={`${from === 'xi' ? 'Move to the bench' : 'Add to the XI'}: ${p.name}, ${roleLabel(p.role)}${p.overseas ? ', overseas' : ''}`}
      >
        {body}
      </button>
    </li>
  )
}

// The oval: the XI by role (keepers, batters, all-rounders, bowlers) with empty slots up to 11,
// then the bench. Tap moves a player across; on pointer devices drag works too.
export default function Ground({ xi, bench, color, editable, onToggle: toggle }) {
  const onToggle = (id) => {
    toggle(id)
    // The chip remounts in the other list; hand focus to it.
    requestAnimationFrame(() => document.querySelector(`[data-pid="${id}"]`)?.focus())
  }
  const rows = ROLE_ORDER.map(([role, short]) => [short, xi.filter((p) => p.role === role)]).filter(([, l]) => l.length)
  const other = xi.filter((p) => !ROLE_ORDER.some((r) => r[0] === p.role))
  if (other.length) rows.push(['', other])
  const empty = Math.max(0, XI_RULES.size - xi.length)
  const drop = (target) => (e) => {
    if (!editable) return
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain')
    const from = e.dataTransfer.getData('application/x-xi-from')
    if (id && from && from !== target) onToggle(id)
  }
  const over = (e) => { if (editable) e.preventDefault() }
  return (
    <div className="xi-field">
      <div className="xi-oval" role="group" onDragOver={over} onDrop={drop('xi')} aria-label="Playing XI">
        <div className="xi-pitch" aria-hidden="true" />
        {rows.map(([short, list]) => (
          <div key={short || 'other'} className="xi-row">
            {short && <span className="xi-rl label">{short}</span>}
            <ul>{list.map((p) => <Slot key={p.id} p={p} color={color} editable={editable} onToggle={onToggle} from="xi" />)}</ul>
          </div>
        ))}
        {empty > 0 && (
          <div className="xi-row">
            <ul>{Array.from({ length: empty }, (_, i) => <li key={i} className="xi-slot empty" aria-hidden="true"><span className="xi-ghost" /></li>)}</ul>
          </div>
        )}
      </div>
      <section className="xi-bench" aria-label="Bench" onDragOver={over} onDrop={drop('bench')}>
        <h3 className="label">Bench <span className="num">{bench.length}</span></h3>
        {bench.length ? <ul>{bench.map((p) => <Slot key={p.id} p={p} color={color} editable={editable} onToggle={onToggle} from="bench" />)}</ul>
          : <p className="mini">No one on the bench.</p>}
      </section>
    </div>
  )
}
