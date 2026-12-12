import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { serverErrors } from '../../lib/server-errors'
import Avatar from '../../components/ui/Avatar'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Field from '../../components/ui/Field'
import Icon from '../../components/ui/Icon'
import Pager from '../../components/ui/Pager'
import { slideClass, usePaged } from '../../lib/paging'
import Pill from '../../components/ui/Pill'
import Segmented from '../../components/ui/Segmented'
import Sheet from '../../components/ui/Sheet'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toast-context'
import { useAuth } from '../auth/auth-context'
import { MINE_KEY } from '../lobby/useMyAuctions'
import { useMemberList } from '../teams/useTeams'
import { ROLE_TONE, auctionKey, hubKey, roleLabel, useAuction } from './workspace-context'

const ROLES = [{ value: 'viewer', label: 'Viewer' }, { value: 'owner', label: 'Owner' }, { value: 'admin', label: 'Admin' }]
const RANK = { admin: 0, owner: 1, viewer: 2 }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Inline copy for the errors the brief names; anything else shows the server message.
function inlineError(e) {
  if (e.code === 'ALREADY_EXISTS') return { email: 'That person is already in this auction.' }
  if (e.code === 'LAST_ADMIN') return { form: 'An auction needs at least one admin.' }
  return serverErrors(e, ['email', 'role', 'teamId'])
}

function TeamSelect({ teams, value, onChange, error }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label className="field-label" htmlFor="member-team">Team</label>
      <select id="member-team" className="field-input" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined}>
        <option value="">Choose a team</option>
        {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      {error ? <p className="field-msg err">{error}</p>
        : !teams.length ? <p className="field-msg">Create a team first; owners need one.</p> : null}
    </div>
  )
}

function InviteSheet({ open, onClose, auctionId, teams }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('viewer')
  const [teamId, setTeamId] = useState('')
  const [errs, setErrs] = useState({})

  const invite = useMutation({
    mutationFn: (body) => api(`/auctions/${encodeURIComponent(auctionId)}/members`, { method: 'POST', body }),
    meta: { silent: true },
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: auctionKey(auctionId) }) // members, hub and the auction itself
      show({ tone: 'ok', title: m.userId ? `${m.email} added.` : `Invited ${m.email}.`, body: m.userId ? 'We emailed them a link to the auction.' : 'We emailed them an invite. They join when they sign in with that email.' })
      setEmail(''); setRole('viewer'); setTeamId(''); setErrs({})
      onClose()
    },
    onError: (e) => setErrs(inlineError(e)),
  })

  const submit = (e) => {
    e.preventDefault()
    const em = email.trim()
    const next = {}
    if (!EMAIL_RE.test(em)) next.email = 'Enter a valid email address.'
    if (role === 'owner' && !teamId) next.teamId = 'Pick the team this owner runs.'
    setErrs(next)
    if (Object.keys(next).length) return
    invite.mutate({ email: em, role, ...(role === 'owner' ? { teamId } : {}) })
  }

  return (
    <Sheet open={open} onClose={onClose} title="Invite someone">
      <form className="ws-form" noValidate onSubmit={submit}>
        {errs.form && <p className="field-msg err" role="alert">{errs.form}</p>}
        <Field label="Email" type="email" inputMode="email" autoComplete="off" value={email} data-autofocus
          onChange={(e) => { setEmail(e.target.value); setErrs((x) => ({ ...x, email: undefined })) }} error={errs.email} placeholder="name@example.com" />
        <div className="group">
          <span className="field-label">Role</span>
          <Segmented label="Role" options={ROLES} value={role} onChange={(r) => { setRole(r); setErrs((x) => ({ ...x, role: undefined, teamId: undefined })) }} />
          {errs.role && <p className="field-msg err">{errs.role}</p>}
        </div>
        {role === 'owner' && <TeamSelect teams={teams} value={teamId} onChange={(v) => { setTeamId(v); setErrs((x) => ({ ...x, teamId: undefined })) }} error={errs.teamId} />}
        <div className="ws-form-foot">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={invite.isPending}>Send invite</Button>
        </div>
      </form>
    </Sheet>
  )
}

function EditSheet({ member, onClose, auctionId, auctionName, teams }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { show } = useToast()
  const [role, setRole] = useState(member.role)
  const [teamId, setTeamId] = useState(member.teamId || '')
  const [confirm, setConfirm] = useState(false)
  const [errs, setErrs] = useState({})
  const who = member.name || member.email
  const root = `/auctions/${encodeURIComponent(auctionId)}/members/${encodeURIComponent(member.id)}`

  const isSelf = Boolean(member.userId) && member.userId === user?.id

  const done = (msg) => {
    qc.invalidateQueries({ queryKey: auctionKey(auctionId) })
    // The caller's own role may have just changed.
    qc.invalidateQueries({ queryKey: MINE_KEY })
    show({ tone: 'ok', title: msg })
    onClose()
  }
  const fail = (e) => { setConfirm(false); setErrs(inlineError(e)) }

  const save = useMutation({
    mutationFn: (body) => api(root, { method: 'PATCH', body }),
    meta: { silent: true },
    onSuccess: () => done(`${who} updated.`),
    onError: fail,
  })
  const remove = useMutation({
    mutationFn: () => api(root, { method: 'DELETE' }),
    meta: { silent: true },
    onSuccess: () => {
      if (!isSelf) { done(`${who} removed.`); return }
      // Removed myself: leave the workspace; its queries would only 404 now.
      navigate('/home', { replace: true })
      qc.removeQueries({ queryKey: auctionKey(auctionId) })
      qc.invalidateQueries({ queryKey: MINE_KEY })
      show({ tone: 'ok', title: `You left ${auctionName}.` })
    },
    onError: fail,
  })

  const changed = role !== member.role || (role === 'owner' && teamId !== (member.teamId || ''))
  const submit = (e) => {
    e.preventDefault()
    if (role === 'owner' && !teamId) { setErrs({ teamId: 'Pick the team this owner runs.' }); return }
    setErrs({})
    const body = {}
    if (role !== member.role) body.role = role
    if (role === 'owner') body.teamId = teamId
    save.mutate(body)
  }

  return (
    <Sheet open onClose={onClose} title={who}>
      <form className="ws-form" noValidate onSubmit={submit}>
        <p className="mini ellipsis">{member.email}</p>
        {errs.form && <p className="field-msg err" role="alert">{errs.form}</p>}
        <div className="group">
          <span className="field-label">Role</span>
          <Segmented label="Role" options={ROLES} value={role} onChange={(r) => { setRole(r); setErrs({}) }} />
          {errs.role && <p className="field-msg err">{errs.role}</p>}
        </div>
        {role === 'owner' && <TeamSelect teams={teams} value={teamId} onChange={(v) => { setTeamId(v); setErrs({}) }} error={errs.teamId} />}
        {confirm ? (
          <div className="ws-confirm" role="alertdialog" aria-label="Confirm removal">
            <p>{isSelf ? `Leave ${auctionName}? You lose access to it.` : `Remove ${who}? They lose access to this auction.`}</p>
            <div className="ws-form-foot">
              <Button variant="ghost" onClick={() => setConfirm(false)}>Keep</Button>
              <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>Remove</Button>
            </div>
          </div>
        ) : (
          <div className="ws-form-foot split">
            <Button variant="ghost" onClick={() => { setErrs({}); setConfirm(true) }}>Remove</Button>
            <Button type="submit" disabled={!changed} loading={save.isPending}>Save</Button>
          </div>
        )}
      </form>
    </Sheet>
  )
}

function Row({ m, canEdit, onEdit }) {
  const pending = !m.userId
  return (
    <li className="glass member">
      <Avatar name={m.name || m.email} src={m.photoUrl} size={52} />
      <div className="m-main">
        <strong className="ellipsis" title={m.name || m.email}>{m.name || m.email}</strong>
        {m.name && <span className="mini ellipsis" title={m.email}>{m.email}</span>}
        {(pending || m.teamName) && (
          <span className="m-meta">
            {m.teamName && <span className="m-team ellipsis" title={m.teamName}><Icon name="shield" size={13} />{m.teamName}</span>}
            {pending && <span className="m-pending" title="Invited, not signed in yet">Invite pending</span>}
          </span>
        )}
      </div>
      <div className="m-side">
        <Pill tone={ROLE_TONE[m.role] || 'muted'}>{roleLabel(m.role)}</Pill>
        {canEdit && <button type="button" className="step-btn m-edit" aria-label={`Edit ${m.name || m.email}`} onClick={() => onEdit(m)}><Icon name="cog" size={18} /></button>}
      </div>
    </li>
  )
}

export default function Members() {
  const { auction, isAdmin } = useAuction()
  const [inviting, setInviting] = useState(false)
  const [editing, setEditing] = useState(null)

  const q = useMemberList(auction.id)
  // Team choices come from the hub so the list is shared with the hub page.
  const hub = useQuery({
    queryKey: hubKey(auction.id),
    queryFn: ({ signal }) => api(`/auctions/${encodeURIComponent(auction.id)}/hub`, { signal }),
    enabled: isAdmin,
  })
  const teams = hub.data?.teams || []
  const list = useMemo(() => [...(q.data || [])].sort((a, b) => (RANK[a.role] - RANK[b.role]) || (a.name || a.email).localeCompare(b.name || b.email)), [q.data])
  const [search, setSearch] = useState('')
  const needle = search.trim().toLowerCase()
  const matches = useMemo(() => (needle
    ? list.filter((m) => (m.name || '').toLowerCase().includes(needle) || (m.email || '').toLowerCase().includes(needle))
    : list), [list, needle])
  const [shown, pager] = usePaged(matches, needle)

  if (q.isPending) {
    return <section className="ws-page" aria-busy="true"><Skeleton h={64} r={14} /><Skeleton h={64} r={14} /><Skeleton h={64} r={14} /></section>
  }
  if (q.isError) return <section className="ws-page"><ErrorState error={q.error} onRetry={() => q.refetch()} /></section>

  return (
    <section className="ws-page">
      <div className="ws-sec-h">
        <h2 className="card-h">{needle ? `${matches.length} of ${list.length}` : list.length} {list.length === 1 ? 'member' : 'members'}</h2>
        {isAdmin && <Button size="sm" onClick={() => setInviting(true)}><Icon name="plus" size={16} />Invite</Button>}
      </div>
      {list.length > 0 && (
        <label className="m-search glass">
          <Icon name="search" size={18} />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100}
            placeholder="Search by name or email" aria-label="Search members" autoComplete="off" />
        </label>
      )}
      {list.length && !matches.length ? (
        <EmptyState title="No members match" body="Try another name or email." />
      ) : list.length ? (
        <>
          <ul key={pager.page} className={`members ${slideClass(pager.dir)}`}>{shown.map((m) => <Row key={m.id} m={m} canEdit={isAdmin} onEdit={setEditing} />)}</ul>
          <Pager {...pager} label="Member pages" />
        </>
      ) : <EmptyState title="No members" body="Invite people with their email or share the join code." />}
      {isAdmin && <InviteSheet open={inviting} onClose={() => setInviting(false)} auctionId={auction.id} teams={teams} />}
      {isAdmin && editing && <EditSheet key={editing.id} member={editing} onClose={() => setEditing(null)} auctionId={auction.id} auctionName={auction.name} teams={teams} />}
    </section>
  )
}
