import Icon from '../../components/ui/Icon'
import { XI_RULES } from './xi-rules'

// The lineup rules as a checklist: a count ring for the eleven, then one chip
// per rule. ok = met, bad = broken, idle = not met yet while the XI is building.
export default function XiMeters({ meters, errors, serverFields }) {
  const full = meters.count === XI_RULES.size
  const minState = (key, have, need) => (serverFields[key] ? 'bad' : have >= need ? 'ok' : full ? 'bad' : 'idle')
  const countState = serverFields.playerIds || meters.count > XI_RULES.size ? 'bad' : full && !errors.playerIds ? 'ok' : 'idle'
  const items = [
    { key: 'keepers', label: 'Wicket-keeper', short: 'WK', have: meters.keepers, rule: `${XI_RULES.keeper}+`, state: minState('keepers', meters.keepers, XI_RULES.keeper) },
    { key: 'batters', label: 'Batters', short: 'BAT', have: meters.batters, rule: `${XI_RULES.batter}+`, state: minState('batters', meters.batters, XI_RULES.batter) },
    { key: 'allrounders', label: 'All-rounder', short: 'AR', have: meters.allrounders, rule: `${XI_RULES.allrounder}+`, state: minState('allrounders', meters.allrounders, XI_RULES.allrounder) },
    { key: 'bowlers', label: 'Bowlers', short: 'BOWL', have: meters.bowlers, rule: `${XI_RULES.bowler}+`, state: minState('bowlers', meters.bowlers, XI_RULES.bowler) },
    { key: 'overseas', label: 'Overseas', short: 'OS', have: meters.overseas, rule: `max ${XI_RULES.overseasMax}`, state: meters.overseas > XI_RULES.overseasMax || serverFields.overseas ? 'bad' : 'ok', icon: 'plane' },
  ]
  const pct = Math.min(1, meters.count / XI_RULES.size)
  return (
    <div className="xi-rules glass">
      <div className={`xi-ring-meter ${countState}`} role="img" aria-label={`${meters.count} of ${XI_RULES.size} picked`} style={{ '--p': pct }}>
        <b className="num">{meters.count}</b><small>/{XI_RULES.size}</small>
      </div>
      <ul className="xi-checks" aria-label="Lineup rules">
        {items.map((m) => (
          <li key={m.key} className={`xi-check ${m.state}`} title={errors[m.key] || undefined}>
            <span className="xc-ic" aria-hidden="true"><Icon name={m.state === 'ok' ? 'check' : m.state === 'bad' ? 'close' : (m.icon || 'dot')} size={12} /></span>
            <span className="xc-l">{m.label}</span><span className="xc-s" aria-hidden="true">{m.short}</span>
            <b className="num">{m.have}</b><small>{m.rule}</small>
            <span className="sr-only">{m.state === 'ok' ? ' met' : m.state === 'bad' ? ` broken. ${errors[m.key] || ''}` : ' not met yet'}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
