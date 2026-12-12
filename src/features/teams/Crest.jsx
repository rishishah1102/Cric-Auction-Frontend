import { imgUrl } from '../../lib/cloudinary'

export default function Crest({ team, size = 44 }) {
  const style = { width: size, height: size, '--c': team.color || 'var(--dim)', fontSize: Math.max(11, size * 0.32) }
  return (
    <span className={`crest${team.logoUrl ? ' has-logo' : ''}`} style={style} aria-hidden="true">
      {team.logoUrl ? <img src={imgUrl(team.logoUrl, size * 2)} width={size} height={size} alt="" loading="lazy" decoding="async" /> : team.shortCode}
    </span>
  )
}
