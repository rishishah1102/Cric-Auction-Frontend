import { useQuery } from '@tanstack/react-query'
import Overseas from '../../components/ui/Overseas'
import { useEffect, useState } from 'react'
import Field from '../../components/ui/Field'
import Money from '../../components/ui/Money'
import Pill from '../../components/ui/Pill'
import Sheet from '../../components/ui/Sheet'
import { api } from '../../lib/api'
import { roleLabel } from '../players/players-model'
import { playersKey, useHasOverseas } from '../workspace/workspace-context'

const LIMIT = 20

function useDebounced(value, ms) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

function usePlayers(auctionId, q, status, enabled) {
  return useQuery({
    queryKey: [...playersKey(auctionId), 'pick', { q, status }],
    queryFn: ({ signal }) => api(`/auctions/${encodeURIComponent(auctionId)}/players`, { signal, query: { q: q || undefined, status, limit: LIMIT } }),
    enabled,
    staleTime: 10_000,
  })
}

function Group({ title, query, onPick }) {
  const os = useHasOverseas()
  const rows = query.data?.data || []
  return (
    <section className="pk-group" aria-label={title}>
      <h3 className="lv-h">{title}</h3>
      {query.isPending ? <p className="lv-empty">Loading…</p>
        : query.isError ? <p className="lv-empty">Couldn't load these players.</p>
          : rows.length === 0 ? <p className="lv-empty">None found.</p> : (
            <ul className="pk-list">
              {rows.map((p) => (
                <li key={p.id}>
                  <button type="button" className="pk-row" onClick={() => onPick(p)}>
                    <span className="pk-no num">#{p.number}</span>
                    <span className="pk-name">
                      <strong className="ellipsis" title={p.name}>{p.name}</strong>
                      <small>{roleLabel(p.role)}{p.set ? ` · ${p.set}` : ''}</small>
                    </span>
                    {os && p.overseas && <Overseas />}
                    <Money value={p.basePrice} />
                  </button>
                </li>
              ))}
            </ul>
          )}
    </section>
  )
}

// Pick a specific player for the next lot: upcoming and unsold, searchable.
// Choosing one closes the sheet; the console sends next {playerId} once.
export default function PickPlayerSheet({ open, auctionId, onClose, onPick }) {
  const [text, setText] = useState('')
  const q = useDebounced(text.trim(), 250)
  const upcoming = usePlayers(auctionId, q, 'upcoming', open)
  const unsold = usePlayers(auctionId, q, 'unsold', open)
  return (
    <Sheet open={open} onClose={onClose} title="Pick the next player">
      <div className="pk">
        <Field
          label="Search players"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Name"
          autoComplete="off"
          maxLength={100}
        />
        <Group title="Upcoming" query={upcoming} onPick={onPick} />
        <Group title="Unsold" query={unsold} onPick={onPick} />
      </div>
    </Sheet>
  )
}
