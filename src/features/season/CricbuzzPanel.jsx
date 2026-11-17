import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Button from '../../components/ui/Button'
import Pill from '../../components/ui/Pill'
import { useToast } from '../../components/ui/toast-context'
import { cbUsageKey, cricbuzzPoints, getCbUsage, invalidateSeason } from './season-api'

const MappingSheet = lazy(() => import('./MappingSheet'))
const COOLDOWN_MS = 15000
const REASON = { unmatched: 'No match', ambiguous: 'More than one match', conflict: 'Conflict' }
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

export default function CricbuzzPanel({ auctionId, fixture, fixtureTitles }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [overwrite, setOverwrite] = useState(false)
  const [confirmRefresh, setConfirmRefresh] = useState(false)
  const [cool, setCool] = useState(false)
  const [mapping, setMapping] = useState(false)
  const [mapNote, setMapNote] = useState(null)
  const coolTimer = useRef(0)
  const confirmRef = useRef(null)
  useEffect(() => { if (confirmRefresh) confirmRef.current?.querySelector('button')?.focus() }, [confirmRefresh])
  useEffect(() => () => clearTimeout(coolTimer.current), [])

  const usage = useQuery({ queryKey: cbUsageKey(auctionId), queryFn: ({ signal }) => getCbUsage(auctionId, signal), retry: false })
  const u = usage.data
  const left = u ? Math.max(0, u.quota - u.calls) : null

  const run = useMutation({
    mutationFn: (o) => cricbuzzPoints(auctionId, fixture.id, o),
    meta: { silent: true },
    onMutate: () => setError(''),
    onSuccess: (r, o) => {
      setPreview(r)
      setMapNote(null)
      qc.invalidateQueries({ queryKey: cbUsageKey(auctionId) })
      if (o.apply) {
        invalidateSeason(qc, auctionId)
        show({ tone: 'ok', title: `Applied ${r.rows.length} ${r.rows.length === 1 ? 'player' : 'players'} from Cricbuzz.` })
      }
      if (o.refresh) {
        setCool(true)
        clearTimeout(coolTimer.current)
        coolTimer.current = setTimeout(() => setCool(false), COOLDOWN_MS)
      }
    },
    onError: (e, o) => {
      if (e.code === 'PREVIEW_STALE') {
        // The card moved on after the preview. Show the new one (from the server cache, no quota).
        setPreview(null)
        setInfo('The scorecard changed since you previewed it. Nothing was applied. Review the new preview, then apply.')
        run.mutate({ overwriteManual: overwrite })
        return
      }
      if (o.refresh) { setCool(true); clearTimeout(coolTimer.current); coolTimer.current = setTimeout(() => setCool(false), COOLDOWN_MS) }
      if (e.code === 'QUOTA_EXHAUSTED') qc.invalidateQueries({ queryKey: cbUsageKey(auctionId) })
      setError(e.message)
    },
  })
  const busy = run.isPending

  const doPreview = () => { setInfo(''); run.mutate({ overwriteManual: overwrite }) }
  const doApply = () => { setInfo(''); run.mutate({ apply: true, hash: preview.hash, overwriteManual: overwrite }) }
  const doRefresh = () => { setConfirmRefresh(false); setInfo(''); run.mutate({ refresh: true, overwriteManual: overwrite }) }

  const unmatched = preview ? preview.unmatched || [] : fixture.unmatched || []
  const manualKept = preview ? preview.rows.filter((r) => r.manual).length : 0
  const exhausted = Boolean(u && (u.exhausted || left === 0))
  const resets = u?.resetsAt ? day.format(new Date(u.resetsAt)) : ''

  const mapped = (r) => {
    setMapping(false)
    setPreview(null)
    setMapNote(r)
    invalidateSeason(qc, auctionId)
    const n = r.reapplied.length
    show({ tone: 'ok', title: `Re-applied ${n} ${n === 1 ? 'fixture' : 'fixtures'}.` })
  }
  const titleOf = (id) => fixtureTitles?.get(id)?.title || 'A fixture'

  return (
    <section className="cb card" aria-label="From Cricbuzz">
      <div className="cb-head">
        <h3 className="card-h">From Cricbuzz</h3>
        <span className="mini num" aria-live="polite">{u ? `${u.calls} / ${u.quota} calls this month` : usage.isError ? 'Usage unavailable' : '...'}</span>
      </div>
      <p className="mini">Match #{fixture.cricbuzzMatchId}. Preview first, then apply. Manual rows are kept unless you overwrite them.</p>
      <label className="ep-check">
        <input type="checkbox" checked={overwrite} disabled={Boolean(preview) || busy} onChange={(e) => setOverwrite(e.target.checked)} />
        <span>Overwrite manual points{preview ? <small className="mini"> (set before previewing)</small> : null}</span>
      </label>
      <div className="cb-actions">
        <Button variant={preview ? 'ghost' : 'volt'} loading={busy && !run.variables?.apply && !run.variables?.refresh} disabled={busy} onClick={doPreview}>{preview ? 'Preview again' : 'Preview'}</Button>
        <Button disabled={!preview || preview.applied || busy} loading={busy && run.variables?.apply} onClick={doApply}>Apply</Button>
        <Button variant="ghost" disabled={busy || cool || exhausted || usage.isError} onClick={() => setConfirmRefresh(true)}>{cool ? 'Refreshed' : 'Refresh scorecard'}</Button>
      </div>
      {confirmRefresh && (
        <div className="ws-confirm" role="alertdialog" aria-label="Confirm refresh" ref={confirmRef} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setConfirmRefresh(false) } }}>
          <p>Refreshing fetches the scorecard from Cricbuzz again and {left !== null ? <>uses 1 of <b className="num">{left}</b> {left === 1 ? 'call' : 'calls'} left this month</> : 'uses 1 Cricbuzz call'}.</p>
          <div className="ws-form-foot">
            <Button variant="ghost" size="sm" onClick={() => setConfirmRefresh(false)}>Cancel</Button>
            <Button size="sm" onClick={doRefresh}>Refresh</Button>
          </div>
        </div>
      )}
      {exhausted && <p className="field-msg err mp-soft">Cricbuzz has used up its allowance for this month{resets ? `. It resets on ${resets}` : ''}. Preview and apply still work from the saved scorecard.</p>}
      {info && <p className="field-msg mp-soft" role="status">{info}</p>}
      {error && <p className="field-msg err" role="alert">{error} Manual entry below still works.</p>}
      {mapNote && (
        <div className="cb-note" role="status">
          <p>{mapNote.reapplied.length ? `Re-applied: ${mapNote.reapplied.map(titleOf).join(', ')}.` : 'Mapping saved. No fixture needed re-applying.'}</p>
          {mapNote.skipped?.length > 0 && <ul className="cb-skip">{mapNote.skipped.map((s) => <li key={s.fixtureId} className="mini">{titleOf(s.fixtureId)} was not re-applied: {s.reason}</li>)}</ul>}
          <p className="mini">Preview again to check the result.</p>
        </div>
      )}
      {preview && (
        <div className="cb-prev">
          <div className="fx-pills">
            {preview.changed && !preview.applied && <Pill tone="warn">Scorecard changed</Pill>}
            {preview.applied && <Pill tone="ok">Applied</Pill>}
            {preview.fromCache && <Pill>Saved scorecard</Pill>}
            <Pill>{preview.rows.length} matched</Pill>
            {unmatched.length > 0 && <Pill tone="warn">{unmatched.length} unmatched</Pill>}
          </div>
          {manualKept > 0 && <p className="mini">{manualKept} {manualKept === 1 ? 'player has' : 'players have'} manual points{overwrite ? ' that will be overwritten.' : ' that stay as they are.'}</p>}
          {preview.rows.length === 0 ? <p className="mini">No players matched yet.</p> : (
            <div className="cb-scroll" tabIndex={0} role="region" aria-label="Preview rows">
              <table className="cb-table">
                <thead><tr><th scope="col">Player</th><th scope="col" className="cb-c2">Cricbuzz name</th><th scope="col" className="cb-c3">Match</th><th scope="col" className="r">Pts</th></tr></thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <tr key={r.playerId}>
                      <th scope="row"><span className="ellipsis" title={r.name}>{r.name}</span>{r.manual && <Pill tone="warn">Manual</Pill>}{r.cricbuzzName && r.cricbuzzName !== r.name && <span className="mini cb-alt">Cricbuzz: {r.cricbuzzName}</span>}{r.match === 'lastName' && <span className="mini cb-alt cb-c3x">Matched by last name</span>}</th>
                      <td className="cb-c2"><span className="ellipsis" title={r.cricbuzzName}>{r.cricbuzzName}</span></td>
                      <td className="cb-c3">{r.match === 'lastName' ? 'Last name' : 'Exact'}</td>
                      <td className="r num">{r.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {unmatched.length > 0 && (
        <div className="cb-un">
          <h4 className="label">Unmatched names</h4>
          <ul className="fp-list">
            {unmatched.map((x) => (
              <li key={`${x.cricbuzzId}:${x.name}`} className="fp-row">
                <div className="fp-main"><span className="pb-who"><strong className="ellipsis" title={x.name}>{x.name}</strong><span className="mini">{[x.team, REASON[x.reason] || x.reason].filter(Boolean).join(' · ')}</span></span><span className="tb-n num">{x.points}</span></div>
              </li>
            ))}
          </ul>
          <Button variant="ghost" onClick={() => setMapping(true)}>Map names</Button>
        </div>
      )}
      {mapping && (
        <Suspense fallback={null}>
          <MappingSheet auctionId={auctionId} unmatched={unmatched} onClose={() => setMapping(false)} onDone={mapped} />
        </Suspense>
      )}
    </section>
  )
}
