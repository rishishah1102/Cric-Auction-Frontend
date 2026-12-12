import { Link } from 'react-router'
import ErrorState from '../../components/ui/ErrorState'
import { useAuction } from '../workspace/workspace-context'
import RegistrationPanel from './RegistrationPanel'

// Workspace page for local auctions: the player sign-up link and its form.
export default function Registration() {
  const { auction, isAdmin, base } = useAuction()

  if (auction.kind !== 'local' || !isAdmin) {
    const message = auction.kind !== 'local'
      ? 'Player registration links are only for local auctions.'
      : 'Only auction admins can manage player registration.'
    return (
      <section className="ws-page">
        <ErrorState error={{ code: 'FORBIDDEN', message }}>
          <Link to={base} className="btn ghost">Back to hub</Link>
        </ErrorState>
      </section>
    )
  }

  return (
    <section className="ws-page rq-page">
      <header className="rq-intro">
        <h2 className="card-h">Player registration</h2>
        <p className="mini">
          Share a link so players can sign themselves up. Everyone who registers is added to this auction's players.
        </p>
      </header>
      <RegistrationPanel auction={auction} />
    </section>
  )
}
