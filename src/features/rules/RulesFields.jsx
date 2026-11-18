import { formatCr } from '../../lib/format'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import Icon from '../../components/ui/Icon'
import Segmented from '../../components/ui/Segmented'
import Slider from '../../components/ui/Slider'
import Stepper from '../../components/ui/Stepper'
import { MODES, MODE_HINT, hasOverseas, round2 } from './rules-model'
import './rules.css'

// Props shared by both groups:
//   f      form state {purse, basePrice, squadMin, squadMax, overseasMax, bidMode, tiers}
//   set    (patch, ...clearKeys) merges into f and clears those error keys
//   err    (key) -> message to show for a field
//   disabled  locks every control (rules lock once the auction has gone live)

export function BudgetFields({ f, set, err, disabled = false, kind = 'fantasy' }) {
  return (
    <fieldset className="rules-fs" disabled={disabled}>
      <div className={`glass rule${err('rules.purse') ? ' bad' : ''}`}>
        <div className="r-top"><span>Team purse</span><b className="num">{formatCr(f.purse)}</b></div>
        <Slider label="Team purse" min={50} max={200} step={0.5} value={f.purse} onChange={(purse) => set({ purse }, 'rules.purse')} format={formatCr} />
        <div className="r-ticks num"><span>₹50</span><span>₹125</span><span>₹200 Cr</span></div>
        {err('rules.purse') && <p className="field-msg err" role="alert">{err('rules.purse')}</p>}
      </div>
      <div className={`glass rule${err('rules.basePrice') ? ' bad' : ''}`}>
        <span className="r-l">Base price</span>
        <Stepper label="Base price" value={f.basePrice} min={0.05} max={25} step={0.05} onChange={(basePrice) => set({ basePrice }, 'rules.basePrice', 'rules.purse')} />
        {err('rules.basePrice') && <p className="field-msg err" role="alert">{err('rules.basePrice')}</p>}
      </div>
      <div className="rule-row">
        <div className={`glass rule${err('rules.squadMin') ? ' bad' : ''}`}>
          <span className="r-l">Squad min</span>
          <Stepper label="Squad minimum" value={f.squadMin} min={1} max={50} format={String}
            onChange={(squadMin) => set({ squadMin, squadMax: Math.max(f.squadMax, squadMin) }, 'rules.squadMin', 'rules.squadMax', 'rules.purse')} />
          {err('rules.squadMin') && <p className="field-msg err" role="alert">{err('rules.squadMin')}</p>}
        </div>
        <div className={`glass rule${err('rules.squadMax') ? ' bad' : ''}`}>
          <span className="r-l">Squad max</span>
          <Stepper label="Squad maximum" value={f.squadMax} min={f.squadMin} max={50} format={String}
            onChange={(squadMax) => set({ squadMax, overseasMax: Math.min(f.overseasMax, squadMax) }, 'rules.squadMax', 'rules.overseasMax')} />
          {err('rules.squadMax') && <p className="field-msg err" role="alert">{err('rules.squadMax')}</p>}
        </div>
      </div>
      {hasOverseas(kind) && (
        <div className={`glass rule${err('rules.overseasMax') ? ' bad' : ''}`}>
          <span className="r-l">Overseas players per squad (max)</span>
          <Stepper label="Overseas cap" value={f.overseasMax} min={0} max={f.squadMax} format={String} onChange={(overseasMax) => set({ overseasMax }, 'rules.overseasMax')} />
          {err('rules.overseasMax') && <p className="field-msg err" role="alert">{err('rules.overseasMax')}</p>}
        </div>
      )}
    </fieldset>
  )
}

// errors: the raw error map, used to find which band fields to clear/highlight.
export function BiddingFields({ f, set, err, errors, disabled = false }) {
  const incKeys = Object.keys(errors).filter((k) => k.startsWith('rules.increments'))
  const incErrs = incKeys.filter((k) => errors[k])
  const setTier = (i, patch) => set({ tiers: f.tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)) }, 'tiers', ...incKeys)
  const addTier = () => {
    const tiers = f.tiers.slice()
    const prev = Number(tiers[tiers.length - 2]?.upTo) || 0
    tiers.splice(tiers.length - 1, 0, { upTo: String(round2(prev + 1)), step: tiers[tiers.length - 1].step })
    set({ tiers })
  }
  const removeTier = (i) => set({ tiers: f.tiers.filter((_, j) => j !== i) })

  return (
    <fieldset className="rules-fs" disabled={disabled}>
      <div className="group">
        <span className="field-label">Who bids</span>
        <Segmented label="Bid mode" options={MODES} value={f.bidMode} onChange={(bidMode) => set({ bidMode }, 'rules.bidMode')} />
        <p className={err('rules.bidMode') ? 'field-msg err' : 'field-msg'}>{err('rules.bidMode') || MODE_HINT[f.bidMode]}</p>
      </div>
      <div className="group">
        <span className="field-label">Bid increments</span>
        <p className="field-msg">Each bid moves up by the step of the band the current price is in.</p>
        <ul className="tiers">
          {f.tiers.map((t, i) => {
            const last = i === f.tiers.length - 1
            return (
              <li key={i} className="tier">
                {last
                  ? <Field label={`Band ${i + 1} up to`} value="No limit" disabled readOnly />
                  : <Field label={`Band ${i + 1} up to (Cr)`} inputMode="decimal" value={t.upTo} onChange={(e) => setTier(i, { upTo: e.target.value })} error={err(`rules.increments[${i}].upTo`)} />}
                <Field label="Step (Cr)" inputMode="decimal" value={t.step} onChange={(e) => setTier(i, { step: e.target.value })} error={err(`rules.increments[${i}].step`)} />
                {f.tiers.length > 1 && !last
                  ? <button type="button" className="step-btn tier-rm" aria-label={`Remove band ${i + 1}`} onClick={() => removeTier(i)}>&#215;</button>
                  : <span className="tier-rm" aria-hidden="true" />}
              </li>
            )
          })}
        </ul>
        {err('rules.increments') && <p className="field-msg err" role="alert">{err('rules.increments')}</p>}
        {incErrs.length > 0 && <p className="field-msg err" role="alert">Fix the highlighted bands.</p>}
        <Button variant="ghost" size="sm" onClick={addTier} disabled={f.tiers.length >= 8}><Icon name="plus" size={16} />Add band</Button>
      </div>
    </fieldset>
  )
}
