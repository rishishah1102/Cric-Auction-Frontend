import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import Sky from '../../components/atmosphere/Sky'
import Towers from '../../components/atmosphere/Towers'
import Turf from '../../components/atmosphere/Turf'
import Button from '../../components/ui/Button'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Segmented from '../../components/ui/Segmented'
import Skeleton from '../../components/ui/Skeleton'
import { formatCr } from '../../lib/format'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useAuction } from '../workspace/workspace-context'
import '../teams/teams.css'
import BidLadder from './BidLadder'
import CallAdmin from './call/CallAdmin'
import CallDock from './call/CallDock'
import CallProvider from './call/CallProvider'
import VideoTiles from './call/VideoTiles'
import ConnBanner from './ConnBanner'
import { useLive, useLiveActions, useLiveAllowed, useLiveReady } from './live-context'
import Paddles from './Paddles'
import PreLive from './PreLive'
import Reactions, { ReactionFloat } from './Reactions'
import RoomSummary from './RoomSummary'
import { AdminSlot, BidSlot } from './slots'
import SoldScene from './SoldScene'
import Stage from './Stage'
import TopBar from './TopBar'
import WalkOut from './WalkOut'
import './live.css'

const STOP_TEXT = {
  restarting: 'The server is restarting.',
  full: 'The room is full right now.',
  offline: "You're offline.",
  'role-changed': 'Your role changed.',
  protocol: 'The connection kept failing.',
  auth: 'Your session ended.',
}

function Atmosphere({ desktop }) {
  return (
    <>
      <Sky night />
      <Towers beams={desktop} />
      <Turf />
    </>
  )
}

// The one polite live region: short strings for lot, sale and pause changes.
function Announcer() {
  const scene = useLive((s) => s.scene)
  const paused = useLive((s) => s.auction?.status === 'paused')
  const lotNo = useLive((s) => s.lot?.lotNo ?? null)
  const name = useLive((s) => s.lot?.player?.name ?? '')
  const team = useLive((s) => (scene.kind === 'sold' ? scene.data?.team?.name || s.teams[scene.data?.teamId]?.name || 'a team' : ''))
  let msg = ''
  if (paused) msg = 'Auction paused'
  else if (scene.kind === 'sold') msg = `${scene.data?.playerName} sold to ${team} for ${formatCr(scene.data?.price)}`
  else if (scene.kind === 'unsold') msg = `${scene.data?.playerName} unsold`
  else if (lotNo !== null) msg = `Lot ${lotNo}: ${name} on the block`
  return <p className="sr-only" aria-live="polite">{msg}</p>
}

function BoardSkeleton() {
  return (
    <div className="lv-skel" aria-busy="true" aria-label="Loading the room">
      <Skeleton w={112} h={112} r={56} />
      <Skeleton w="min(320px,80%)" h={36} />
      <Skeleton w="min(240px,60%)" h={16} />
      <Skeleton w="min(360px,90%)" h={96} r={12} />
    </div>
  )
}

function DesktopBoard() {
  // Live audio and video are for IPL auctions only.
  const calls = useAuction().auction.kind !== 'local'
  const canAdmin = useLive((s) => Boolean(s.me?.canAdmin))
  const side = calls || canAdmin
  return (
    <div className={`lv-board desk${side ? '' : ' noside'}`}>
      <aside className="lv-ladder"><BidLadder /></aside>
      <section className="lv-center">
        <div className="lv-stagebox">
          <Stage />
          <ReactionFloat />
        </div>
        <Reactions />
        <div className="lv-bid"><BidSlot /></div>
      </section>
      {side && (
        <aside className="lv-side">
          {calls && <CallDock />}
          {calls && <VideoTiles />}
          {calls && canAdmin && <CallAdmin />}
          {canAdmin && <AdminSlot />}
        </aside>
      )}
      <div className="lv-paddle-row"><Paddles /></div>
    </div>
  )
}

function PhoneBoard() {
  // Live audio and video are for IPL auctions only.
  const calls = useAuction().auction.kind !== 'local'
  const canAdmin = useLive((s) => Boolean(s.me?.canAdmin))
  const [tab, setTab] = useState('bids')
  const [adminOpen, setAdminOpen] = useState(false)
  return (
    <div className="lv-board mob">
      <div className="lv-scroll">
        {calls && <VideoTiles />}
        {canAdmin && (
          <div className="lv-admin-row">
            <button type="button" className="btn ghost sm" aria-expanded={adminOpen} onClick={() => setAdminOpen((o) => !o)}>
              <Icon name="cog" size={18} /><span className="btn-label">{adminOpen ? 'Close admin' : 'Admin'}</span>
            </button>
          </div>
        )}
        <div className="lv-stagebox">
          <Stage />
          <ReactionFloat />
        </div>
        <Reactions />
        <Segmented
          label="Bids or teams"
          value={tab}
          onChange={setTab}
          options={[{ value: 'bids', label: 'Bids' }, { value: 'teams', label: 'Teams' }]}
        />
        <div className="lv-tab">{tab === 'bids' ? <BidLadder /> : <Paddles />}</div>
      </div>
      <div className="lv-bid"><BidSlot /></div>
      {canAdmin && (
        <div className="lv-admin-sheet" role="region" aria-label="Admin controls" hidden={!adminOpen}>
          {calls && <CallAdmin open={adminOpen} />}
          <AdminSlot />
        </div>
      )}
    </div>
  )
}

export default function LiveRoom() {
  const { base, auction } = useAuction()
  const allowed = useLiveAllowed()
  const ready = useLiveReady()
  const connState = useLive((s) => s.conn.state)
  const code = useLive((s) => s.conn.code)
  const reason = useLive((s) => s.conn.reason)
  const status = useLive((s) => s.auction?.status)
  const { retry } = useLiveActions()
  const desktop = useMediaQuery('(min-width: 1024px)')

  // The room's number and display fonts are not used before it opens; fetch them while the
  // skeleton shows so their swap does not re-wrap the top bar and shift the board.
  useEffect(() => {
    for (const f of ['500 12px "Chakra Petch"', '700 12px "Chakra Petch"', '700 12px "Saira Condensed"', '800 12px "Saira Condensed"']) document.fonts?.load(f).catch(() => {})
  }, [])

  if (!allowed) return <Navigate to={base} replace />
  if (connState === 'stopped' && code === 4404) {
    return <ErrorState error={{ code: 'NOT_FOUND' }}><Link to="/home" className="btn ghost">Back home</Link></ErrorState>
  }

  let body
  if (connState === 'stopped') {
    body = (
      <div className="lv-state">
        <ErrorState error={{ code: 'STOPPED', message: STOP_TEXT[reason] || 'The live connection stopped.' }} onRetry={retry}>
          <Link to={base} className="btn ghost">Back to hub</Link>
        </ErrorState>
      </div>
    )
  } else if (!ready) body = <BoardSkeleton />
  else if (status === 'live' || status === 'paused') body = desktop ? <DesktopBoard /> : <PhoneBoard />
  else if (status === 'completed') body = <div className="lv-page"><RoomSummary /></div>
  else body = <div className="lv-page"><PreLive /></div>

  const inBoard = ready && connState !== 'stopped' && (status === 'live' || status === 'paused')
  return (
    <CallProvider key={auction.id}>
    <div className="lv" data-status={status || 'loading'}>
      <Atmosphere desktop={desktop} />
      {ready ? <TopBar>{inBoard && !desktop && auction.kind !== 'local' && <CallDock bar />}</TopBar> : (
        <header className="lv-top">
          <Link to={base} className="btn icon lv-back" aria-label="Back to hub"><Icon name="back" size={22} /></Link>
        </header>
      )}
      <ConnBanner />
      {body}
      <div className="lv-scenes"><WalkOut /><SoldScene /></div>
      <Announcer />
    </div>
    </CallProvider>
  )
}
