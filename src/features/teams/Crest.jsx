export default function Crest({ team, size = 44 }) {
  const style = { width: size, height: size, '--c': team.color || 'var(--dim)', fontSize: Math.max(11, size * 0.32) }
  return (
    <span className="crest" style={style} aria-hidden="true">
      {team.logoUrl ? <img src={team.logoUrl} alt="" loading="lazy" /> : team.shortCode}
    </span>
  )
}
