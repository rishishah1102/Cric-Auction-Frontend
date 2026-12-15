import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import Segmented from '../../components/ui/Segmented'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import { useAuction } from '../workspace/workspace-context'
import CricbuzzImport from './CricbuzzImport'
import { refreshAuctionData } from './players-model'

const MAX_BYTES = 2 * 1024 * 1024
const SHOWN = 200

function importMessage(e) {
  if (e.status === 413) return 'That file is too large. Keep it under 2 MB.'
  const file = e.fieldsFlat?.().file
  if (file) return `The file ${file}`
  return e.message
}

const FROM = [{ value: 'cricbuzz', label: 'From Cricbuzz' }, { value: 'excel', label: 'From Excel' }]

export default function ImportPlayers({ onClose }) {
  const { auction } = useAuction()
  const ipl = auction.kind === 'fantasy'
  const [from, setFrom] = useState(ipl ? 'cricbuzz' : 'excel')
  return (
    <Sheet open onClose={onClose} title="Import players">
      {ipl && <div className="ip-from"><Segmented label="Import from" options={FROM} value={from} onChange={setFrom} /></div>}
      {from === 'cricbuzz' ? <CricbuzzImport onClose={onClose} /> : <ExcelImport onClose={onClose} />}
    </Sheet>
  )
}

function ExcelImport({ onClose }) {
  const { auction } = useAuction()
  const qc = useQueryClient()
  const { show } = useToast()
  const id = encodeURIComponent(auction.id)
  const input = useRef(null)
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [dl, setDl] = useState(false)

  const run = useMutation({
    mutationFn: ({ f, dryRun }) => {
      const body = new FormData()
      body.append('file', f)
      return api(`/auctions/${id}/players/import`, { method: 'POST', body, query: { dryRun } })
    },
    meta: { silent: true },
    onSuccess: (r, { dryRun }) => {
      if (dryRun) { setResult(r); return }
      refreshAuctionData(qc, auction.id)
      show({ tone: 'ok', title: `Imported ${r.inserted} ${r.inserted === 1 ? 'player' : 'players'}.` })
      onClose()
    },
    onError: (e, { f, dryRun }) => {
      setResult(null)
      setError(importMessage(e))
      if (!dryRun && e.code === 'IMPORT_INVALID') run.mutate({ f, dryRun: true }) // refresh the preview
    },
  })

  const pick = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setResult(null)
    setError('')
    setFile(f)
    if (!/\.xlsx$/i.test(f.name)) { setError('Choose an .xlsx Excel file.'); return }
    if (f.size > MAX_BYTES) { setError('That file is too large. Keep it under 2 MB.'); return }
    run.mutate({ f, dryRun: true })
  }

  const template = async () => {
    setDl(true)
    try {
      const res = await api(`/auctions/${id}/players/import/template`, { raw: true })
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = 'cric-auction-players.xlsx'
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      show({ tone: 'error', title: e.message || 'Could not download the template.' })
    } finally {
      setDl(false)
    }
  }

  const errors = result?.errors || []
  const clean = result && errors.length === 0 && result.valid > 0
  const checking = run.isPending && run.variables?.dryRun
  const importing = run.isPending && !run.variables?.dryRun

  return (
      <div className="ip">
        <p className="dim">Upload an Excel file (.xlsx, up to 1000 players, 2 MB). We check every row first; nothing is added until all rows pass.</p>
        <div className="ip-actions">
          <Button variant="ghost" loading={dl} onClick={template}><Icon name="file" size={18} />Download template</Button>
          <input ref={input} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={pick} />
          <Button data-autofocus loading={checking} disabled={importing} onClick={() => input.current?.click()}><Icon name="upload" size={18} />{file ? 'Choose another file' : 'Choose file'}</Button>
        </div>
        {file && <p className="mini ellipsis" title={file.name}>{file.name}</p>}
        {error && <p className="field-msg err ws-banner" role="alert">{error}</p>}
        {result && (
          <div aria-live="polite">
            <div className="ip-counts">
              <span className="ip-n ok"><b className="num">{result.valid}</b> ready</span>
              <span className={`ip-n${result.invalid ? ' bad' : ''}`}><b className="num">{result.invalid}</b> with problems</span>
            </div>
            {errors.length > 0 && (
              <div className="ip-table" role="region" aria-label="Rows to fix" tabIndex={0}>
                <table>
                  <thead><tr><th scope="col">Row</th><th scope="col">Field</th><th scope="col">Problem</th></tr></thead>
                  <tbody>
                    {errors.slice(0, SHOWN).map((e, i) => (
                      <tr key={`${e.row}-${e.field}-${i}`}><td className="num">{e.row}</td><td>{e.field || '-'}</td><td>{e.message}</td></tr>
                    ))}
                  </tbody>
                </table>
                {errors.length > SHOWN && <p className="mini">and {errors.length - SHOWN} more problems.</p>}
              </div>
            )}
            {errors.length > 0 && <p className="mini">Fix these in your file, then choose it again.</p>}
          </div>
        )}
        <div className="ws-form-foot">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={!clean || checking} loading={importing} onClick={() => run.mutate({ f: file, dryRun: false })}>
            {clean ? `Import ${result.valid} ${result.valid === 1 ? 'player' : 'players'}` : 'Import'}
          </Button>
        </div>
      </div>
  )
}
