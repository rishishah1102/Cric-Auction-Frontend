import { useCallback, useEffect, useState } from 'react'
import Button from '../../../components/ui/Button'
import { useAuction } from '../../workspace/workspace-context'
import { useLive } from '../live-context'
import { useLiveOp } from '../useLiveOp'
import { getUsage, muteAll, setMicsLocked, setProject } from './media-api'
import './call.css'

// Admin call controls: mute everyone, lock mics, switch project, minutes used this month.
// open: the panel is showing (the phone sheet stays mounted while folded); usage loads on first open.
export default function CallAdmin({ open = true }) {
  const { auction } = useAuction()
  const id = auction.id
  const project = useLive((s) => s.media?.project ?? 'primary')
  const locked = useLive((s) => Boolean(s.media?.micsLocked))
  const configured = useLive((s) => s.media?.configured !== false)
  const [usage, setUsage] = useState(null)
  const [usageErr, setUsageErr] = useState(false)
  const [busy, setBusy] = useState(false)
  const op = useLiveOp({
    onError: (m) => window.dispatchEvent(new CustomEvent('cric:toast', { detail: { type: m.tone, message: m.title } })),
  })

  const load = useCallback(() => {
    setBusy(true)
    setUsageErr(false)
    getUsage(id).then(setUsage, () => setUsageErr(true)).finally(() => setBusy(false))
  }, [id])
  useEffect(() => {
    if (!configured || !open || usage) return undefined
    let off = false
    getUsage(id).then((d) => { if (!off) setUsage(d) }, () => { if (!off) setUsageErr(true) })
    return () => { off = true }
  }, [configured, open, id]) // eslint-disable-line react-hooks/exhaustive-deps
  const loading = busy || (open && !usage && !usageErr)

  if (!configured) return null
  const both = usage ? usage.projects.filter((p) => p.configured).length > 1 : false
  const other = project === 'primary' ? 'fallback' : 'primary'

  return (
    <section className="ca" aria-label="Call controls">
      <h3 className="ca-h">Call</h3>
      <div className="ca-row">
        <Button size="sm" variant="ghost" loading={op.isBusy('muteAll')} onClick={() => op.run('muteAll', 'muteAll', () => muteAll(id))}>Mute all</Button>
        <Button size="sm" variant={locked ? 'volt' : 'ghost'} aria-pressed={locked} loading={op.isBusy('lock')}
          onClick={() => op.run('lock', 'lock', () => setMicsLocked(id, !locked))}>
          {locked ? 'Mics locked' : 'Lock mics'}
        </Button>
      </div>
      <p className="ca-line">
        Project: <strong>{project}</strong>
        {both && (
          <Button size="sm" variant="ghost" loading={op.isBusy('project')}
            onClick={() => op.run('project', 'project', () => setProject(id, other))}>Switch to {other}</Button>
        )}
      </p>
      <div className="ca-usage">
        {usage?.projects.filter((p) => p.configured).map((p) => (
          <p key={p.name} className="ca-line">
            {p.name}{p.active ? ' (active)' : ''}: {p.minutes} / {usage.limit} min this month{p.reachable ? '' : ' (unreachable)'}
          </p>
        ))}
        {usageErr && <p className="ca-line" role="alert">Couldn&apos;t load usage.</p>}
        <Button size="sm" variant="ghost" loading={loading} onClick={load}>Refresh usage</Button>
      </div>
    </section>
  )
}
