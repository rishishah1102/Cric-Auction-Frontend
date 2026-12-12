import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import ErrorState from '../../components/ui/ErrorState'
import Skeleton from '../../components/ui/Skeleton'
import FormBuilder from './FormBuilder'
import LinkCard from './LinkCard'
import { regKey } from './registration-model'
import './registration.css'

// Registration page body for local auctions: the sign-up form and its public link.
export default function RegistrationPanel({ auction }) {
  const q = useQuery({
    queryKey: regKey(auction.id),
    queryFn: ({ signal }) => api(`/auctions/${encodeURIComponent(auction.id)}/registration`, { signal }),
  })
  if (q.isPending) return <Skeleton h={240} r={16} />
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />
  return (
    <div className="rq-panel">
      <LinkCard key={q.data.link?.token || 'none'} auctionId={auction.id} auctionName={auction.name} link={q.data.link} />
      <FormBuilder key={q.data.form.version} auctionId={auction.id} form={q.data.form} />
    </div>
  )
}
