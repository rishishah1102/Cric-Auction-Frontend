import { formatCr, formatDate, formatTime } from '../../lib/format'
import Icon from '../../components/ui/Icon'
import { MODE_HINT, MODE_LABEL, ROLE_MINS, hasOverseas } from '../rules/rules-model'

const UNIT_NAME = { cr: 'Crore', l: 'Lakh', k: 'Thousand' }

function Stat({ label, value, sub, wide = false }) {
  return (
    <div className={`rv-stat${wide ? ' wide' : ''}`}>
      <span className="rv-l">{label}</span>
      <b className="rv-v num">{value}</b>
      {sub && <span className="mini">{sub}</span>}
    </div>
  )
}

// Read-only view of the auction setup for owners and viewers.
export default function RulesView({ auction }) {
  const r = auction.rules || {}
  const unit = auction.kind === 'local' ? r.unit || 'cr' : 'cr'
  const ipl = auction.kind !== 'local'
  const mins = ROLE_MINS.filter((m) => Number(r[m.key]) > 0)
  const inc = r.increments || []
  const at = auction.scheduledAt
  return (
    <div className="rv">
      <div className="rv-note glass">
        <span className="rv-lock"><Icon name="shield" size={18} /></span>
        <div>
          <b>Set by the auction admins</b>
          <span className="mini">You can see the rules here. Only admins can change them.</span>
        </div>
      </div>

      <section className="glass card rv-card">
        <h2 className="card-h">Schedule</h2>
        <div className="rv-grid two">
          <Stat label="Bidding opens" value={at ? formatDate(at) : 'Not set'} sub={at ? formatTime(at) : 'The admins have not picked a date yet.'} />
          <Stat label="Format" value={ipl ? 'IPL' : 'Local'} sub={ipl ? 'Fixed in crore' : `Money in ${UNIT_NAME[unit]}`} />
        </div>
      </section>

      <section className="glass card rv-card">
        <h2 className="card-h">Budget and squad</h2>
        <div className="rv-grid">
          <Stat label="Team purse" value={formatCr(r.purse, unit)} />
          <Stat label="Base price" value={formatCr(r.basePrice, unit)} sub="Every player starts here" />
          <Stat label="Squad size" value={`${r.squadMin}–${r.squadMax}`} sub="Minimum to maximum players" />
          {hasOverseas(auction.kind) && <Stat label="Overseas max" value={r.overseasMax} sub="Per squad" />}
        </div>
        {ipl && (
          <>
            <h3 className="rv-h3">Minimum per role</h3>
            {mins.length ? (
              <div className="rv-grid">
                {ROLE_MINS.map((m) => <Stat key={m.key} label={m.label} value={Number(r[m.key]) || 0} />)}
              </div>
            ) : <p className="dim rv-empty">No role minimums. Teams can build any mix.</p>}
          </>
        )}
      </section>

      <section className="glass card rv-card">
        <h2 className="card-h">Bidding</h2>
        <div className="rv-grid">
          <Stat wide label="Who bids" value={MODE_LABEL[r.bidMode] || r.bidMode} sub={MODE_HINT[r.bidMode]} />
        </div>
        {inc.length > 0 && (
          <>
            <h3 className="rv-h3">Bid increments</h3>
            <ol className="rv-bands">
              {inc.map((t, i) => {
                const from = i === 0 ? 0 : inc[i - 1].upTo
                const last = i === inc.length - 1
                return (
                  <li key={i}>
                    <span className="rv-band">{last ? `Above ${formatCr(from, unit)}` : `${formatCr(from, unit)} to ${formatCr(t.upTo, unit)}`}</span>
                    <b className="num">+{formatCr(t.step, unit)}</b>
                  </li>
                )
              })}
            </ol>
          </>
        )}
      </section>
    </div>
  )
}
