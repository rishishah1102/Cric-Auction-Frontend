import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import Button from '../../components/ui/Button'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import { MINE_KEY } from '../lobby/useMyAuctions'
import { auctionKey } from './workspace-context'

// Admin-only danger card at the foot of the hub. Only draft auctions can be deleted.
export default function DeleteAuction({ auction }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { show } = useToast()
  const [open, setOpen] = useState(false)
  const [err, setErr] = useState('')
  const draft = auction.status === 'draft'

  const del = useMutation({
    mutationFn: () => api(`/auctions/${encodeURIComponent(auction.id)}`, { method: 'DELETE' }),
    meta: { silent: true },
    onSuccess: () => {
      qc.removeQueries({ queryKey: auctionKey(auction.id) })
      qc.invalidateQueries({ queryKey: MINE_KEY })
      show({ tone: 'ok', title: `${auction.name} deleted.` })
      navigate('/home', { replace: true })
    },
    onError: (e) => setErr(e.message),
  })

  return (
    <>
      <section className="glass ws-danger del-card" aria-labelledby="ws-del-h">
        <div>
          <h2 id="ws-del-h" className="card-h">Delete auction</h2>
          <p className="mini">
            {draft
              ? 'Removes the auction, its teams, players and members for good.'
              : 'Only draft auctions can be deleted.'}
          </p>
        </div>
        <Button variant="danger" disabled={!draft} onClick={() => { setErr(''); setOpen(true) }}>Delete</Button>
      </section>

      <Sheet open={open} onClose={() => setOpen(false)} title="Delete this auction?">
        <div className="ws-form">
          <p>
            <b>{auction.name}</b> and everything in it will be deleted. This cannot be undone.
          </p>
          {err && <p className="field-msg err" role="alert">{err}</p>}
          <div className="ws-form-foot">
            <Button variant="ghost" data-autofocus onClick={() => setOpen(false)}>Keep it</Button>
            <Button variant="danger" loading={del.isPending} onClick={() => del.mutate()}>Delete</Button>
          </div>
        </div>
      </Sheet>
    </>
  )
}
