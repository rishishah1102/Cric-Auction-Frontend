import Chip from '../../components/ui/Chip'
import Field from '../../components/ui/Field'
import ImageField from '../../components/ui/ImageField'
import { ROLE_OPTIONS } from './registration-model'
import './registration.css'

// One input for a registration question. value is the raw answer: a string,
// a number-ish string, or (multi) an array of option strings.
export default function QuestionInput({ q, value, onChange, error, disabled }) {
  const label = `${q.label}${q.required ? ' *' : ''}`
  const common = { label, error, hint: q.help || undefined, disabled, value: value ?? '', onChange: (e) => onChange(e.target.value) }
  switch (q.type) {
    case 'name':
      return <Field {...common} autoComplete="name" maxLength={100} />
    case 'email':
      return <Field {...common} type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} maxLength={254} />
    case 'phone':
      return <Field {...common} type="tel" autoComplete="tel" inputMode="tel" maxLength={20} />
    case 'number':
      return <Field {...common} inputMode="decimal" />
    case 'date':
      return <Field {...common} type="date" />
    case 'longtext':
      return <Field {...common} type="textarea" maxLength={2000} />
    case 'photo':
      return <ImageField label={label} value={value || ''} onChange={onChange} error={error} />
    case 'role':
    case 'choice':
    case 'multi': {
      const opts = q.type === 'role' ? ROLE_OPTIONS : q.options || []
      const multi = q.type === 'multi'
      const list = multi ? (Array.isArray(value) ? value : []) : []
      const isOn = (o) => (multi ? list.includes(o) : value === o)
      const toggle = (o) => {
        if (multi) onChange(isOn(o) ? list.filter((x) => x !== o) : [...list, o])
        else onChange(isOn(o) && !q.required ? '' : o)
      }
      return (
        <div className="group" role="group" aria-label={q.label}>
          <span className="field-label">{label}</span>
          {q.help && <p className="field-msg">{q.help}</p>}
          <div className="rq-chips">
            {opts.map((o) => <Chip key={o} on={isOn(o)} disabled={disabled} onClick={() => toggle(o)}>{o}</Chip>)}
          </div>
          {error && <p className="field-msg err">{error}</p>}
        </div>
      )
    }
    default:
      return <Field {...common} maxLength={500} />
  }
}

