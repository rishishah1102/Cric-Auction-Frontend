import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import Icon from '../../components/ui/Icon'
import { useToast } from '../../components/ui/toast-context'
import { formatCr, moneyUnit, unitSuffix } from '../../lib/format'
import { useAuction } from '../workspace/workspace-context'
import { toCr } from '../rules/rules-model'
import { ROLES, refreshAuctionData } from './players-model'

const ROLE_SHORT = Object.fromEntries(ROLES.map((r) => [r.value, r.short]))
const LOAD_ALL_MAX = 12

// "https://www.cricbuzz.com/cricket-series/9241/indian-premier-league-2026/squads" or "9241".
function seriesIdFrom(text) {
  const t = text.trim()
  const m = t.match(/cricket-series\/(\d+)/) || t.match(/^(\d{1,9})$/)
  return m ? Number(m[1]) : 0
}

function Team({ t, data, loading, error, open, picks, onToggleOpen, onLoad, onPick, onAll, onShort, onEdit }) {
  const players = data?.players || []
  const fresh = players.filter((p) => !p.exists)
  const chosen = fresh.filter((p) => picks[p.cricbuzzId]?.on).length
  return (
    <li className={`cbi-team${open ? ' open' : ''}`}>
      <div className="cbi-th">
        <button type="button" className="cbi-tname" aria-expanded={open} onClick={() => (data ? onToggleOpen() : onLoad())}>
          <b>{t.name}</b>
          <small className="mini">{data ? `${chosen} of ${fresh.length} picked${players.length > fresh.length ? ` · ${players.length - fresh.length} already added` : ''}` : loading ? 'Loading players…' : 'Tap to load players · 1 call'}</small>
          {data && <Icon name="back" size={16} className="cbi-chev" />}
        </button>
        <label className="cbi-code">
          <span className="sr-only">Short code for {t.name}</span>
          <input value={t.short} maxLength={6} onChange={(e) => onShort(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} aria-label={`IPL code for ${t.name}`} />
        </label>
      </div>
      {error && <p className="field-msg err" role="alert">{error} <button type="button" className="text-link" onClick={onLoad}>Retry</button></p>}
      {data && open && (
        <div className="cbi-body">
          {fresh.length > 0 && (
            <label className="cbi-all">
              <input type="checkbox" checked={chosen === fresh.length} ref={(el) => { if (el) el.indeterminate = chosen > 0 && chosen < fresh.length }} onChange={(e) => onAll(e.target.checked)} />
              <span>Pick all {fresh.length}</span>
            </label>
          )}
          <ul className="cbi-list">
            {players.map((p, i) => {
              const pk = picks[p.cricbuzzId] || {}
              return (
                <li key={p.cricbuzzId} className={`cbi-p${p.exists ? ' done' : ''}${pk.on ? ' on' : ''}`} style={{ '--i': i }}>
                  <label className="cbi-pick">
                    <input type="checkbox" disabled={p.exists} checked={Boolean(pk.on) && !p.exists} onChange={(e) => onPick(p, { on: e.target.checked })} />
                    <span className="cbi-who">
                      <b>{p.name}{p.captain && <i className="cbi-c" title="Captain">C</i>}</b>
                      <small className="ellipsis">{p.exists ? 'Already in this auction' : [p.country, p.battingStyle, p.bowlingStyle].filter(Boolean).join(' · ')}</small>
                    </span>
                  </label>
                  {!p.exists && (
                    <span className="cbi-opts">
                      <select aria-label={`Role of ${p.name}`} value={pk.role || p.role} onChange={(e) => onEdit(p, { role: e.target.value })}>
                        {ROLES.map((r) => <option key={r.value} value={r.value}>{r.short}</option>)}
                      </select>
                      <button type="button" className={`cbi-os${pk.overseas ? ' on' : ''}`} aria-pressed={Boolean(pk.overseas)} onClick={() => onEdit(p, { overseas: !pk.overseas })} title="Overseas player">
                        <Icon name="plane" size={14} /><span>OS</span>
                      </button>
                    </span>
                  )}
                  {p.exists && <span className="cbi-tag">{ROLE_SHORT[p.role]}</span>}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </li>
  )
}

// Pick a Cricbuzz series, load team squads (one call each, kept a week), tick the
// players to add, mark overseas, then import them with their Cricbuzz ids.
export default function CricbuzzImport({ onClose }) {
  const { auction } = useAuction()
  const qc = useQueryClient()
  const { show } = useToast()
  const id = encodeURIComponent(auction.id)
  const [text, setText] = useState('')
  const [series, setSeries] = useState(null)
  const [findErr, setFindErr] = useState('')
  const [shorts, setShorts] = useState({})
  const [squads, setSquads] = useState({}) // squadId -> { data, loading, error }
  const [open, setOpen] = useState({})
  const [picks, setPicks] = useState({}) // cricbuzzId -> { on, role, overseas }
  const [base, setBase] = useState('')
  const [set, setSet] = useState('')
  const [baseErr, setBaseErr] = useState('')

  const find = useMutation({
    mutationFn: (sid) => api(`/auctions/${id}/cricbuzz/series/${sid}/squads`),
    meta: { silent: true },
    onSuccess: (r) => { setSeries(r); setShorts(Object.fromEntries(r.squads.map((s) => [s.id, s.short]))); setSquads({}); setPicks({}); setOpen({}) },
    onError: (e) => setFindErr(e.message),
  })
  const submitFind = (e) => {
    e.preventDefault()
    setFindErr('')
    const sid = seriesIdFrom(text)
    if (!sid) { setFindErr('Paste a Cricbuzz series link or its number.'); return }
    find.mutate(sid)
  }

  const load = async (s) => {
    setSquads((m) => ({ ...m, [s.id]: { loading: true } }))
    try {
      const r = await api(`/auctions/${id}/cricbuzz/series/${series.seriesId}/squads/${s.id}`)
      setSquads((m) => ({ ...m, [s.id]: { data: r } }))
      setPicks((m) => {
        const n = { ...m }
        for (const p of r.players) if (!p.exists && !n[p.cricbuzzId]) n[p.cricbuzzId] = { on: true, overseas: Boolean(p.overseas) }
        return n
      })
      setOpen((m) => ({ ...m, [s.id]: true }))
      return true
    } catch (e) {
      setSquads((m) => ({ ...m, [s.id]: { error: e.message } }))
      return e.code !== 'QUOTA_EXHAUSTED'
    }
  }
  const [loadingAll, setLoadingAll] = useState(false)
  const loadAll = async () => {
    setLoadingAll(true)
    for (const s of series.squads) {
      if (squads[s.id]?.data) continue
      if (!(await load(s))) break
    }
    setLoadingAll(false)
  }

  const chosen = useMemo(() => {
    const out = []
    for (const s of series?.squads || []) {
      for (const p of squads[s.id]?.data?.players || []) {
        const pk = picks[p.cricbuzzId]
        if (!p.exists && pk?.on) out.push({ p, pk, team: shorts[s.id] || s.short })
      }
    }
    return out
  }, [series, squads, picks, shorts])
  const overseas = chosen.filter((c) => c.pk.overseas).length
  const loaded = (series?.squads || []).filter((s) => squads[s.id]?.data).length
  const badCode = chosen.some((c) => !c.team)

  const run = useMutation({
    mutationFn: (players) => api(`/auctions/${id}/players/cricbuzz`, { method: 'POST', body: { players } }),
    meta: { silent: true },
    onSuccess: (r) => {
      refreshAuctionData(qc, auction.id)
      show({ tone: 'ok', title: `Imported ${r.inserted} ${r.inserted === 1 ? 'player' : 'players'}${r.skipped ? `, skipped ${r.skipped} already added` : ''}.` })
      onClose()
    },
    onError: (e) => show({ tone: 'error', title: e.message }),
  })
  const submit = () => {
    setBaseErr('')
    let price
    if (base.trim()) {
      const errs = {}
      const v = toCr(base.trim(), 'basePrice', errs)
      if (v === null || v <= 0) { setBaseErr(errs.basePrice || 'Base price must be more than 0.'); return }
      price = v
    }
    run.mutate(chosen.map(({ p, pk, team }) => ({
      cricbuzzId: p.cricbuzzId, name: p.name, role: pk.role || p.role, realTeam: team,
      battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle, overseas: Boolean(pk.overseas),
      country: p.country || '', imageId: p.imageId || 0,
      ...(price ? { basePrice: price } : {}), ...(set.trim() ? { set: set.trim() } : {}),
    })))
  }
  const edit = (p, patch) => setPicks((m) => ({ ...m, [p.cricbuzzId]: { ...(m[p.cricbuzzId] || { on: true }), ...patch } }))

  return (
    <div className="cbi">
      <form className="cbi-find" onSubmit={submitFind}>
        <Field label="Cricbuzz series link or number" value={text} onChange={(e) => setText(e.target.value)} maxLength={300}
          placeholder="cricbuzz.com/cricket-series/9241/…" hint="Open the tournament on cricbuzz.com and copy the link from the address bar." error={findErr} data-autofocus />
        <Button type="submit" loading={find.isPending}><Icon name="search" size={18} />Find squads</Button>
      </form>

      {series && (
        <>
          <div className="cbi-head">
            <div>
              <b className="cbi-sname">{series.name || `Series ${series.seriesId}`}</b>
              <small className="mini">{series.squads.length} teams · {loaded} loaded · players load 1 call per team, kept for a week</small>
            </div>
            {loaded < series.squads.length && series.squads.length <= LOAD_ALL_MAX && (
              <Button size="sm" variant="ghost" loading={loadingAll} onClick={loadAll}>Load all teams</Button>
            )}
          </div>
          <ul className="cbi-teams">
            {series.squads.map((s) => (
              <Team key={s.id} t={{ ...s, short: shorts[s.id] ?? s.short }} data={squads[s.id]?.data} loading={squads[s.id]?.loading} error={squads[s.id]?.error}
                open={Boolean(open[s.id])} picks={picks}
                onToggleOpen={() => setOpen((m) => ({ ...m, [s.id]: !m[s.id] }))} onLoad={() => load(s)}
                onShort={(v) => setShorts((m) => ({ ...m, [s.id]: v }))}
                onPick={edit} onEdit={edit}
                onAll={(on) => setPicks((m) => {
                  const n = { ...m }
                  for (const p of squads[s.id].data.players) if (!p.exists) n[p.cricbuzzId] = { ...(n[p.cricbuzzId] || {}), on }
                  return n
                })} />
            ))}
          </ul>
          <div className="cbi-defaults">
            <Field label={`Base price (${unitSuffix(moneyUnit())})`} inputMode="decimal" value={base} onChange={(e) => setBase(e.target.value)}
              placeholder={`Default ${formatCr(auction.rules?.basePrice)}`} error={baseErr} />
            <Field label="Set (optional)" value={set} maxLength={40} onChange={(e) => setSet(e.target.value)} placeholder="e.g. Set 1" />
          </div>
          <p className="mini">Country and photo come from each player's Cricbuzz profile; anyone not from India is marked <b>OS</b>. Tap <b>OS</b> to change it. Base price and set apply to everyone here; edit single players later.</p>
          {badCode && <p className="field-msg err" role="alert">Every picked team needs a short code (like CSK).</p>}
        </>
      )}

      <div className="ws-form-foot">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button disabled={chosen.length === 0 || badCode} loading={run.isPending} onClick={submit}>
          {chosen.length ? `Import ${chosen.length} ${chosen.length === 1 ? 'player' : 'players'}${overseas ? ` (${overseas} OS)` : ''}` : 'Import'}
        </Button>
      </div>
    </div>
  )
}
