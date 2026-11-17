import { useEffect, useRef } from 'react'
import { useMediaQuery } from '../../../lib/useMediaQuery'
import { useRoomCall } from './call-context'
import './call.css'

const MAX_PHONE = 4
const initials = (n) => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?'

function Tile({ p }) {
  const ref = useRef(null)
  const track = p.video
  useEffect(() => {
    const el = ref.current
    if (!track || !el) return undefined
    track.attach(el)
    return () => { track.detach(el) }
  }, [track])
  return (
    <figure className={`vt${p.speaking ? ' speaking' : ''}`} data-speaking={p.speaking ? '1' : '0'} aria-label={`${p.name}${p.local ? ' (you)' : ''}${p.speaking ? ', speaking' : ''}`}>
      {track ? <video ref={ref} className="vt-video" autoPlay playsInline muted={p.local} /> : <span className="vt-av" aria-hidden="true">{initials(p.name)}</span>}
      <figcaption className="vt-name">{p.local ? 'You' : p.name}{p.mic ? '' : ' (muted)'}{p.speaking ? ' · speaking' : ''}</figcaption>
    </figure>
  )
}

// Everyone in the call; nothing renders while nobody is in it.
export default function VideoTiles() {
  const call = useRoomCall()
  const phone = !useMediaQuery('(min-width: 1024px)')
  if (!call || call.state !== 'in' || call.participants.length === 0) return null
  const list = call.participants
  const shown = phone ? list.slice(0, MAX_PHONE) : list
  const more = list.length - shown.length
  return (
    <div className={`vts${phone ? ' strip' : ''}`}>
      {shown.map((p) => <Tile key={p.identity} p={p} />)}
      {more > 0 && <span className="vt-more">+{more}</span>}
    </div>
  )
}
