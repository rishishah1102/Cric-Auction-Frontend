import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import Field from '../../components/ui/Field'
import { playerSearchKey, searchPlayers } from './season-api'
import { ROLE_ORDER } from './xi-rules'

const ROLE_SHORT = Object.fromEntries(ROLE_ORDER.map(([r, s]) => [r, s]))

// Name search over the auction's players. Results are buttons; onPick gets {id, name, role}.
export default function PlayerSearch({ auctionId, label, exclude, onPick }) {
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])
  const res = useQuery({
    queryKey: playerSearchKey(auctionId, q),
    queryFn: ({ signal }) => searchPlayers(auctionId, q, signal),
    enabled: q.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 30000,
  })
  const rows = q.length >= 2 ? (res.data || []).filter((p) => !exclude?.has(p.id)) : []
  return (
    <div className="ps">
      <Field label={label} type="search" value={text} maxLength={60} placeholder="Type 2 or more letters" onChange={(e) => setText(e.target.value)} />
      {res.isError && <p className="field-msg err" role="alert">{res.error.message}</p>}
      {q.length >= 2 && !res.isPending && !res.isError && rows.length === 0 && <p className="mini">No players found.</p>}
      {rows.length > 0 && (
        <ul className="ps-list">
          {rows.map((p) => (
            <li key={p.id}>
              <button type="button" className="ps-item" onClick={() => onPick({ id: p.id, name: p.name, role: p.role })}>
                <span className="ellipsis">{p.name}</span>
                <span className="mini">{ROLE_SHORT[p.role] || p.role}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
