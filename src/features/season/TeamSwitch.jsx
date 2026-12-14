import { useEffect, useId, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon'

// A button that opens a plain list of names (teams, or rounds with label="Round").
export default function TeamSwitch({ teams, value, onChange, label = 'Team', placeholder = 'Pick a team' }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const listId = useId()
  const cur = teams.find((t) => t.id === value)

  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false) }
    const key = (e) => {
      if (e.key === 'Escape') { setOpen(false); root.current?.querySelector('.tsw-btn')?.focus() }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const items = [...root.current.querySelectorAll('.tsw-opt')]
        const i = items.indexOf(document.activeElement)
        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
      }
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    requestAnimationFrame(() => (root.current?.querySelector('.tsw-opt.on') || root.current?.querySelector('.tsw-opt'))?.focus())
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key) }
  }, [open])

  const pick = (id) => { setOpen(false); if (id !== value) onChange(id) }
  return (
    <div className={`tsw${open ? ' open' : ''}`} ref={root}>
      <button type="button" className="tsw-btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)}>
        <span className="tsw-l">{label}</span>
        <span className="tsw-cur ellipsis">{cur?.name || placeholder}</span>
        <Icon name="back" size={14} />
      </button>
      {open && (
        <ul className="tsw-list" id={listId} role="listbox" aria-label={label}>
          {teams.map((t, i) => (
            <li key={t.id} role="presentation" style={{ animationDelay: `${i * 22}ms` }}>
              <button type="button" role="option" aria-selected={t.id === value} className={`tsw-opt${t.id === value ? ' on' : ''}`} onClick={() => pick(t.id)}>
                <span className="ellipsis">{t.name}</span>
                {t.id === value && <Icon name="check" size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
