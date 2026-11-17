import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Skeleton from '../../components/ui/Skeleton'
import CricbuzzPanel from './CricbuzzPanel'
import ManualPoints from './ManualPoints'
import SeasonStatus from './SeasonStatus'
import { fixturesKey, listFixtures, listRounds, roundsKey } from './season-api'

const sortNum = (a, b) => a.number - b.number

export default function EnterPoints({ auctionId }) {
  const [params] = useSearchParams()
  const [pickedRound, setPickedRound] = useState('')
  const [picked, setPicked] = useState(null) // null: follow ?enterFixture, '' none
  const rounds = useQuery({ queryKey: roundsKey(auctionId), queryFn: ({ signal }) => listRounds(auctionId, signal) })
  const fixtures = useQuery({ queryKey: fixturesKey(auctionId), queryFn: ({ signal }) => listFixtures(auctionId, undefined, signal) })

  if (rounds.isError || fixtures.isError) {
    const e = rounds.error || fixtures.error
    return <ErrorState error={e} onRetry={() => { rounds.refetch(); fixtures.refetch() }} />
  }
  if (rounds.isPending || fixtures.isPending) return <div aria-busy="true" aria-label="Loading fixtures">{[0, 1].map((i) => <Skeleton key={i} h={56} r={12} />)}</div>

  const rs = [...rounds.data].sort(sortNum)
  const fxAll = fixtures.data
  const want = picked !== null ? picked : params.get('enterFixture') || ''
  const fixture = fxAll.find((f) => f.id === want) || null
  const roundId = pickedRound || fixture?.roundId || rs[0]?.id || ''
  const inRound = fxAll.filter((f) => f.roundId === roundId).sort(sortNum)
  const fxById = new Map(fxAll.map((f) => [f.id, f]))

  return (
    <div className="ep">
      <SeasonStatus auctionId={auctionId} />
      {rs.length === 0 ? (
        <EmptyState title="No rounds yet" body="Add a round and its fixtures first, then enter points here." />
      ) : (
        <div className="ep-pick">
          <div className="field">
            <label htmlFor="ep-round" className="field-label">Round</label>
            <select id="ep-round" className="field-input" value={roundId} onChange={(e) => { setPickedRound(e.target.value); setPicked('') }}>
              {rs.map((r) => <option key={r.id} value={r.id}>Round {r.number} · {r.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ep-fixture" className="field-label">Fixture</label>
            <select id="ep-fixture" className="field-input" value={fixture && fixture.roundId === roundId ? fixture.id : ''} onChange={(e) => setPicked(e.target.value)}>
              <option value="">{inRound.length ? 'Pick a fixture' : 'No fixtures in this round'}</option>
              {inRound.map((f) => <option key={f.id} value={f.id}>{f.number}. {f.title}</option>)}
            </select>
          </div>
        </div>
      )}
      {fixture && fixture.roundId === roundId && (
        <>
          {fixture.cricbuzzMatchId > 0 && <CricbuzzPanel key={`cb:${fixture.id}`} auctionId={auctionId} fixture={fixture} fixtureTitles={fxById} />}
          <ManualPoints key={`mp:${fixture.id}`} auctionId={auctionId} fixture={fixture} />
        </>
      )}
    </div>
  )
}
