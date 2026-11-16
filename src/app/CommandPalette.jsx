import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useMatch, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import Sheet from '../components/ui/Sheet'
import Icon from '../components/ui/Icon'
import Jersey from '../components/ui/Jersey'
import { useAuth } from '../features/auth/auth-context'
import './palette.css'

const MAX_PER_GROUP = 8

// Subsequence match; consecutive and word-start hits score higher.
function fuzzy(text, q) {
  if (!q) return { score: 0, hits: [] }
  const t = text.toLowerCase()
  const hits = []
  let qi = 0
  let score = 0
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] !== q[qi]) continue
    score += 1
    if (hits.length && hits[hits.length - 1] === i - 1) score += 3
    if (i === 0 || t[i - 1] === ' ') score += 2
    hits.push(i)
    qi++
  }
  return qi === q.length ? { score: score - t.length * 0.01, hits } : null
}

function Marked({ text, hits }) {
  if (!hits.length) return text
  const set = new Set(hits)
  const parts = []
  let run = ''
  let on = false
  for (let i = 0; i < text.length; i++) {
    const hit = set.has(i)
    if (hit !== on && run) { parts.push(on ? <mark key={i}>{run}</mark> : run); run = '' }
    on = hit
    run += text[i]
  }
  if (run) parts.push(on ? <mark key="end">{run}</mark> : run)
  return parts
}

// Lists the auction's players/teams already in the query cache (no network).
// Convention for later tasks: queries keyed ['auctions', auctionId, 'players' | 'teams', ...]
// holding an array, {data: []} or infinite {pages: [{data: []}]}.
function cachedList(qc, auctionId, kind) {
  const seen = new Map()
  for (const [, data] of qc.getQueriesData({ queryKey: ['auctions', auctionId, kind] })) {
    let list = []
    if (Array.isArray(data)) list = data
    else if (Array.isArray(data?.data)) list = data.data
    else if (Array.isArray(data?.pages)) list = data.pages.flatMap((p) => (Array.isArray(p) ? p : p?.data || []))
    for (const item of list) if (item?.id && item.name && !seen.has(item.id)) seen.set(item.id, item)
  }
  return [...seen.values()]
}

function PaletteBody({ onClose }) {
  const uid = useId()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { signOut } = useAuth()
  const match = useMatch('/a/:auctionId/*')
  const auctionId = match?.params.auctionId
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef(null)

  const items = useMemo(() => {
    const out = []
    if (auctionId) {
      const base = `/a/${encodeURIComponent(auctionId)}`
      for (const p of cachedList(qc, auctionId, 'players')) {
        out.push({ id: `p-${p.id}`, group: 'Players', label: p.name, hint: [p.role, p.status].filter(Boolean).join(' · '),
          art: <Jersey number={p.jerseyNumber ?? p.number} size={28} />, run: () => navigate(`${base}/players?player=${encodeURIComponent(p.id)}`) })
      }
      for (const t of cachedList(qc, auctionId, 'teams')) {
        out.push({ id: `t-${t.id}`, group: 'Teams', label: t.name, hint: t.shortCode || 'Team', icon: 'shield',
          run: () => navigate(`${base}/teams/${encodeURIComponent(t.id)}`) })
      }
    }
    out.push(
      { id: 'a-new', group: 'Actions', label: 'Create auction', hint: 'Set up a new auction', icon: 'plus', run: () => navigate('/auctions/new') },
      { id: 'a-join', group: 'Actions', label: 'Join an auction', hint: 'Enter an auction code', icon: 'ticket', run: () => navigate('/join') },
      { id: 'a-me', group: 'Actions', label: 'My card', hint: 'Edit your player card', icon: 'user', run: () => navigate('/me') },
      { id: 'a-out', group: 'Actions', label: 'Sign out', hint: 'End this session', icon: 'out', run: () => signOut() },
    )
    return out
  }, [auctionId, qc, navigate, signOut])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const groups = new Map()
    for (const it of items) {
      const m = fuzzy(it.label, q)
      if (!m) continue
      if (!groups.has(it.group)) groups.set(it.group, [])
      groups.get(it.group).push({ ...it, ...m })
    }
    const flat = []
    for (const [group, list] of groups) {
      if (q) list.sort((a, b) => b.score - a.score)
      list.slice(0, MAX_PER_GROUP).forEach((it, i) => flat.push({ ...it, first: i === 0, group }))
    }
    return flat
  }, [items, query])

  const current = Math.min(active, Math.max(0, results.length - 1))

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [current, results])

  const pick = (it) => {
    if (!it) return
    onClose()
    it.run()
  }

  const onKeyDown = (e) => {
    const n = results.length
    if (!n) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((current + 1) % n) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((current - 1 + n) % n) }
    else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); setActive(0) }
    else if (e.key === 'End' && e.ctrlKey) { e.preventDefault(); setActive(n - 1) }
    else if (e.key === 'Enter') { e.preventDefault(); pick(results[current]) }
  }

  const optId = (i) => `${uid}-opt-${i}`
  const sections = []
  results.forEach((it, i) => {
    if (it.first) sections.push({ group: it.group, items: [] })
    sections[sections.length - 1].items.push({ it, i })
  })

  return (
    <div className="cmd">
      <label className="cmd-in">
        <Icon name="search" size={18} />
        <input
          data-autofocus
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${uid}-list`}
          aria-activedescendant={results.length ? optId(current) : undefined}
          aria-autocomplete="list"
          aria-label="Search players, teams and actions"
          placeholder="Search players, teams, actions"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0) }}
          onKeyDown={onKeyDown}
        />
        <kbd>Esc</kbd>
      </label>
      <div ref={listRef} id={`${uid}-list`} role="listbox" aria-label="Results" className="cmd-list">
        {sections.map(({ group, items: rows }) => (
          <div key={group} role="group" aria-label={group}>
            <div className="cmd-grp" aria-hidden="true">{group}</div>
            {rows.map(({ it, i }) => (
              <div
                key={it.id}
                id={optId(i)}
                role="option"
                aria-selected={i === current}
                className={`cmd-row${i === current ? ' hl' : ''}`}
                onMouseMove={() => { if (i !== current) setActive(i) }}
                onClick={() => pick(it)}
              >
                {it.art || <span className="cmd-ic"><Icon name={it.icon} size={16} /></span>}
                <div>
                  <strong><Marked text={it.label} hits={it.hits} /></strong>
                  {it.hint && <small>{it.hint}</small>}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      {!results.length && <p className="cmd-empty" role="status">No matches for “{query.trim()}”.</p>}
    </div>
  )
}

export default function CommandPalette({ open, onClose }) {
  return (
    <Sheet open={open} onClose={onClose} title="Search">
      {open && <PaletteBody onClose={onClose} />}
    </Sheet>
  )
}
