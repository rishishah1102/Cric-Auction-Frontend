import { useState } from 'react'
import { api } from '../../lib/api'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import { useToast } from '../../components/ui/toast-context'
import { useAuction } from '../workspace/workspace-context'
import './export.css'

const PAGE = 100

// Every player of the auction (admin view, so answers and email come along).
async function allPlayers(id, status) {
  const out = []
  let after
  for (;;) {
    const r = await api(`/auctions/${id}/players`, { query: { limit: PAGE, after, status: status || undefined } })
    out.push(...(r?.data || []))
    if (!r?.next) return out
    after = r.next
  }
}

// Admin button on local auctions: downloads the players or teams PDF.
export default function ExportPdf({ kind, className = '' }) {
  const { auction } = useAuction()
  const { show } = useToast()
  const [busy, setBusy] = useState('')

  const run = async () => {
    if (busy) return
    setBusy('Loading…')
    try {
      const id = encodeURIComponent(auction.id)
      const [players, reg, teams, lib] = await Promise.all([
        allPlayers(id, kind === 'teams' ? 'sold' : ''),
        api(`/auctions/${id}/registration`),
        api(`/auctions/${id}/teams`),
        import('./export-pdf'),
      ])
      const args = {
        auction,
        players,
        questions: reg?.form?.questions || [],
        teams: Array.isArray(teams) ? teams : teams?.data || [],
        onProgress: (done, total) => setBusy(total ? `Photos ${done}/${total}` : 'Building…'),
      }
      await (kind === 'teams' ? lib.exportTeams(args) : lib.exportPlayers(args))
      show({ tone: 'ok', title: kind === 'teams' ? 'Teams PDF downloaded.' : 'Players PDF downloaded.' })
    } catch (e) {
      show({ tone: 'error', title: 'Could not make the PDF.', body: e?.message || 'Please try again.' })
    } finally {
      setBusy('')
    }
  }

  return (
    <Button variant="ghost" className={`xp-btn ${className}`} onClick={run} loading={Boolean(busy)}
      aria-label={kind === 'teams' ? 'Export teams as PDF' : 'Export players as PDF'}>
      {!busy && <Icon name="download" size={18} />}
      <span aria-live="polite">{busy || <><span className="xp-full">Export </span>PDF</>}</span>
    </Button>
  )
}
