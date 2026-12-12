import { Link, NavLink } from 'react-router'
import Ball from '../../components/atmosphere/Ball'
import Icon from '../../components/ui/Icon'
import useWorkspaceNav from './useWorkspaceNav'

function RailLink({ to, icon, label, end, className = '' }) {
  return <NavLink to={to} end={end} className={`rail-i ${className}`}><Icon name={icon} />{label}</NavLink>
}

// >= 1024 px chrome only; the routed page lives in AppShell's stable <main>.
export default function DesktopRail() {
  const { id, base, sections, roomLive, live } = useWorkspaceNav()
  // The live room sits right after the core sections (Hub, Players, Teams, and Members for admins).
  const cut = sections.findIndex((s) => !['hub', 'players', 'teams', 'members'].includes(s.key))
  return (
      <nav className="rail" aria-label="Main">
        <Link to="/home" className="rail-logo" aria-label="Cric Auction home"><Ball size={36} /></Link>
        {id ? (
          <>
            {sections.slice(0, cut < 0 ? sections.length : cut).map((s) => <RailLink key={s.key} {...s} />)}
            <RailLink to={`${base}/live`} icon="live" label={roomLive ? 'Live now' : 'Live room'} className={roomLive ? 'rail-live' : ''} />
            {sections.slice(cut < 0 ? sections.length : cut).map((s) => <RailLink key={s.key} {...s} />)}
            <RailLink to="/home" icon="back" label="All auctions" className="rail-end" />
          </>
        ) : (
          <>
            <RailLink to="/home" icon="home" label="Home" />
            <RailLink to="/join" icon="ticket" label="Join" />
            <RailLink to="/auctions/new" icon="plus" label="New" />
            {live[0] && <RailLink to={`/a/${encodeURIComponent(live[0].id)}/live`} icon="live" label="Live now" className="rail-live" />}
            <RailLink to="/me" icon="user" label="Me" className="rail-end" />
          </>
        )}
      </nav>
  )
}
