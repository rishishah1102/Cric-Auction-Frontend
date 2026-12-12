import { XI_RULES } from './xi-rules'

// ok when the rule is met, bad when broken, idle while the XI is still being built.
export default function XiMeters({ meters, errors, serverFields }) {
  const full = meters.count === XI_RULES.size
  const minState = (key, have, need) => (serverFields[key] ? 'bad' : have >= need ? 'ok' : full ? 'bad' : 'idle')
  const items = [
    { key: 'playerIds', label: 'XI', value: `${meters.count}/${XI_RULES.size}`, state: serverFields.playerIds || meters.count > XI_RULES.size ? 'bad' : full && !errors.playerIds ? 'ok' : 'idle' },
    { key: 'batters', label: 'BAT', value: `${meters.batters}`, rule: `≥${XI_RULES.batter}`, state: minState('batters', meters.batters, XI_RULES.batter) },
    { key: 'bowlers', label: 'BOWL', value: `${meters.bowlers}`, rule: `≥${XI_RULES.bowler}`, state: minState('bowlers', meters.bowlers, XI_RULES.bowler) },
    { key: 'allrounders', label: 'AR', value: `${meters.allrounders}`, rule: `≥${XI_RULES.allrounder}`, state: minState('allrounders', meters.allrounders, XI_RULES.allrounder) },
    { key: 'keepers', label: 'WK', value: `${meters.keepers}`, rule: `≥${XI_RULES.keeper}`, state: minState('keepers', meters.keepers, XI_RULES.keeper) },
    { key: 'overseas', label: '✈ Overseas', value: `${meters.overseas}`, rule: `≤${XI_RULES.overseasMax}`, state: meters.overseas > XI_RULES.overseasMax || serverFields.overseas ? 'bad' : 'ok' },
  ]
  return (
    <ul className="xi-meters" aria-label="Lineup rules">
      {items.map((m) => (
        <li key={m.key} className={`xi-meter ${m.state}`} title={errors[m.key] || undefined}>
          <span className="xi-m-l">{m.label}</span>
          <b className="num">{m.value}</b>
          {m.rule && <small>{m.rule}</small>}
          <span className="sr-only">{m.state === 'ok' ? ' met' : m.state === 'bad' ? ` broken. ${errors[m.key] || ''}` : ' not met yet'}</span>
        </li>
      ))}
    </ul>
  )
}
