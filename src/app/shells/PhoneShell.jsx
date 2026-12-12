import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import Ball from '../../components/atmosphere/Ball'
import Icon from '../../components/ui/Icon'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import useWorkspaceNav from './useWorkspaceNav'

const DOCK_SECTIONS = ['hub', 'players', 'teams']

// Inside an auction: its own sections, the ball as the way into the live room,
// and More for the rest. Outside: home, join, new auction, what's live, you.
function AuctionDock({ nav }) {
  const [more, setMore] = useState(false)
  const { pathname } = useLocation()
  const { base, sections, roomLive, auction } = nav
  const docked = sections.filter((s) => DOCK_SECTIONS.includes(s.key))
  const rest = sections.filter((s) => !DOCK_SECTIONS.includes(s.key))
  const inRest = rest.some((s) => pathname === s.to || pathname.startsWith(`${s.to}/`))
  const [hub, players, teams] = docked
  return (
    <>
      <nav className="dock" aria-label="Auction">
        <NavLink to={hub.to} end className="dock-i"><Icon name={hub.icon} />{hub.label}</NavLink>
        <NavLink to={players.to} className="dock-i"><Icon name={players.icon} />{players.label}</NavLink>
        <Link to={`${base}/live`} className={`dock-ball${roomLive ? ' on' : ''}`} aria-label={roomLive ? 'Live room, bidding now' : 'Live room'}>
          <Ball size={44} spin={roomLive} />
          <span className="dock-ball-l">{roomLive ? 'Live' : 'Room'}</span>
        </Link>
        <NavLink to={teams.to} className="dock-i"><Icon name={teams.icon} />{teams.label}</NavLink>
        <button type="button" className={`dock-i${inRest ? ' active' : ''}`} onClick={() => setMore(true)} aria-haspopup="dialog">
          <Icon name="grid" />More
        </button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title={auction?.name || 'Auction'}>
        <div className="more-grid">
          {rest.map((s) => (
            <NavLink key={s.key} to={s.to} className="more-tile" onClick={() => setMore(false)}>
              <span className="more-ic"><Icon name={s.icon} size={22} /></span>{s.label}
            </NavLink>
          ))}
        </div>
        <div className="more-foot">
          <Link to="/home" className="more-row" onClick={() => setMore(false)}><Icon name="back" size={18} />All auctions</Link>
          <Link to="/me" className="more-row" onClick={() => setMore(false)}><Icon name="user" size={18} />My profile</Link>
        </div>
      </Sheet>
    </>
  )
}

function LobbyDock({ nav }) {
  const navigate = useNavigate()
  const { show } = useToast()
  const [pick, setPick] = useState(false)
  const { live } = nav
  const goLive = () => {
    if (live.length === 1) navigate(`/a/${encodeURIComponent(live[0].id)}/live`)
    else if (live.length > 1) setPick(true)
    else show({ tone: 'info', title: 'Nothing is live right now.', body: 'When one of your auctions goes live, this lights up.' })
  }
  return (
    <>
      <nav className="dock" aria-label="Main">
        <NavLink to="/home" className="dock-i"><Icon name="home" />Home</NavLink>
        <NavLink to="/join" className="dock-i"><Icon name="ticket" />Join</NavLink>
        <NavLink to="/auctions/new" className="dock-plus" aria-label="New auction"><Icon name="plus" size={24} /></NavLink>
        <button type="button" className={`dock-i dock-live${live.length ? ' on' : ''}`} onClick={goLive}>
          <span className="dock-live-ic"><Icon name="live" />{live.length > 0 && <b className="dock-badge num">{live.length}</b>}</span>Live
        </button>
        <NavLink to="/me" className="dock-i"><Icon name="user" />Me</NavLink>
      </nav>
      <Sheet open={pick} onClose={() => setPick(false)} title="Live now">
        <div className="more-foot">
          {live.map((a) => (
            <Link key={a.id} to={`/a/${encodeURIComponent(a.id)}/live`} className="more-row" onClick={() => setPick(false)}>
              <i className="live-dot" aria-hidden="true" />{a.name}
            </Link>
          ))}
        </div>
      </Sheet>
    </>
  )
}

// < 1024 px chrome only; the routed page lives in AppShell's stable <main>.
export default function PhoneDock() {
  const nav = useWorkspaceNav()
  return nav.id && nav.sections.length ? <AuctionDock nav={nav} /> : <LobbyDock nav={nav} />
}
