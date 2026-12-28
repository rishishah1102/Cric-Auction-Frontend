// Builds the players and teams PDFs of a local auction. Loaded on demand (jsPDF is large).
import { jsPDF } from 'jspdf'
import { formatCr, initials } from '../../lib/format'
import { roleLabel } from '../players/players-model'
import { BUILTIN } from '../registration/registration-model'
import { photoRot } from '../../lib/cloudinary'

const PAGE_W = 210
const PAGE_H = 297
const M = 12 // page margin, mm
const PHOTO = 26
const TEXT_X = M + PHOTO + 6
const TEXT_W = PAGE_W - M - TEXT_X
const COL_GAP = 6
const COL_W = (TEXT_W - COL_GAP) / 2
const BOTTOM = PAGE_H - M - 6 // leaves room for the footer
const INK = [22, 26, 33]
const DIM = [112, 120, 132]
const LINE = [224, 228, 234]
const ACCENT = [21, 128, 61]
const PHOTO_PX = 240
const POOL = 6

const STATUS = { upcoming: 'Upcoming', onBlock: 'On the block', sold: 'Sold', unsold: 'Unsold' }
// The built-in core font has no rupee sign.
const money = (n) => formatCr(n).replace('₹', 'Rs ')

function answerText(q, v) {
  if (v === null || v === undefined || v === '') return ''
  if (Array.isArray(v)) return v.join(', ')
  if (q.type === 'date') {
    const d = new Date(`${v}T00:00:00`)
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }
  return String(v)
}

// Every field of the auction's players: the registration questions, plus each
// built-in field at least one player has. Sorted A to Z by label.
function fieldList(players, questions, teamName, inTeam) {
  const std = [
    ['Base price', (p) => money(p.basePrice)],
    ['Email', (p) => p.email],
    ['Role', (p) => roleLabel(p.role)],
    ['Country', (p) => p.country],
    ['Batting style', (p) => p.battingStyle],
    ['Bowling style', (p) => p.bowlingStyle],
    ['Set', (p) => p.set],
    ['Real team', (p) => p.realTeam],
    ['Overseas', (p) => (p.overseas ? 'Yes' : '')],
  ]
  if (!inTeam) {
    std.push(
      ['Status', (p) => STATUS[p.status] || p.status],
      ['Sold to', (p) => (p.sale ? teamName(p.sale.teamId) : '')],
      ['Sold price', (p) => (p.sale ? money(p.sale.price) : '')],
    )
  }
  const kept = std.filter(([, get]) => players.some((p) => get(p)))
  const custom = questions
    .filter((q) => !BUILTIN.has(q.type))
    .map((q) => [q.label?.trim() || 'Untitled question', (p) => answerText(q, p.answers?.[q.id])])
  return [...kept, ...custom].sort((a, b) => a[0].localeCompare(b[0], undefined, { sensitivity: 'base' }))
}

// ---- photos ----

function photoSrc(url) {
  if (!url.includes('/image/upload/')) return url
  return url.replace('/image/upload/', `/image/upload/c_fill,g_face,w_${PHOTO_PX},h_${PHOTO_PX},f_jpg,q_80/`)
}

// A square JPEG data URL of the photo, or null when it cannot be loaded.
async function photoData(url) {
  if (!url) return null
  try {
    const res = await fetch(photoSrc(url), { mode: 'cors' })
    if (!res.ok) return null
    const bmp = await createImageBitmap(await res.blob())
    const c = document.createElement('canvas')
    c.width = PHOTO_PX
    c.height = PHOTO_PX
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, PHOTO_PX, PHOTO_PX)
    const s = Math.min(bmp.width, bmp.height)
    const rot = photoRot(url)
    if (rot) {
      ctx.translate(PHOTO_PX / 2, PHOTO_PX / 2)
      ctx.rotate((rot * Math.PI) / 180)
      ctx.translate(-PHOTO_PX / 2, -PHOTO_PX / 2)
    }
    ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, PHOTO_PX, PHOTO_PX)
    bmp.close?.()
    return c.toDataURL('image/jpeg', 0.85)
  } catch {
    return null
  }
}

async function loadPhotos(players, onProgress) {
  const out = new Map()
  const todo = players.filter((p) => p.photoUrl)
  let next = 0
  let done = 0
  onProgress?.(0, todo.length)
  const work = async () => {
    while (next < todo.length) {
      const p = todo[next++]
      const d = await photoData(p.photoUrl)
      if (d) out.set(p.id, d)
      onProgress?.(++done, todo.length)
    }
  }
  await Promise.all(Array.from({ length: Math.min(POOL, todo.length) }, work))
  return out
}

// ---- drawing ----

function rgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return ACCENT
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const light = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b > 160

function font(doc, size, style = 'normal', color = INK) {
  doc.setFont('helvetica', style)
  doc.setFontSize(size)
  doc.setTextColor(...color)
}

// Line height in mm for a font size in pt.
const lh = (pt) => pt * 0.3528 * 1.25

// Splits the fields into rows of two, each cell with its wrapped value lines.
function layoutFields(doc, p, fields) {
  font(doc, 9.5)
  const cells = fields.map(([label, get]) => {
    const v = String(get(p) || '').trim()
    return { label, lines: doc.splitTextToSize(v || '—', COL_W), empty: !v }
  })
  const rows = []
  for (let i = 0; i < cells.length; i += 2) {
    const pair = cells.slice(i, i + 2)
    const n = Math.max(...pair.map((c) => c.lines.length))
    rows.push({ cells: pair, h: lh(7) + n * lh(9.5) + 2.2 })
  }
  return rows
}

class Writer {
  constructor(auction, title) {
    this.doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
    this.doc.setProperties({ title: `${auction.name} - ${title}`, creator: 'Cricket Auction' })
    this.footer = `${auction.name} · ${title}`
    this.y = M
  }

  page() {
    this.doc.addPage()
    this.y = M
  }

  fits(h) { return this.y + h <= BOTTOM }

  ensure(h) { if (!this.fits(h)) this.page() }

  title(auction, title, sub) {
    const { doc } = this
    font(doc, 20, 'bold')
    const lines = doc.splitTextToSize(auction.name, PAGE_W - 2 * M)
    doc.text(lines, M, this.y + 7)
    this.y += 7 + (lines.length - 1) * lh(20)
    font(doc, 11, 'normal', DIM)
    doc.text(`${title} · ${sub}`, M, this.y + 6)
    this.y += 11
    this.rule(ACCENT, 0.8)
    this.y += 4
  }

  rule(color = LINE, w = 0.25) {
    this.doc.setDrawColor(...color)
    this.doc.setLineWidth(w)
    this.doc.line(M, this.y, PAGE_W - M, this.y)
  }

  photo(p, img, x, y, color) {
    const { doc } = this
    if (img) {
      doc.addImage(img, 'JPEG', x, y, PHOTO, PHOTO, undefined, 'FAST')
      doc.setDrawColor(...LINE)
      doc.setLineWidth(0.3)
      doc.roundedRect(x, y, PHOTO, PHOTO, 2, 2, 'S')
      return
    }
    const c = color || DIM
    doc.setFillColor(...c)
    doc.roundedRect(x, y, PHOTO, PHOTO, 2, 2, 'F')
    font(doc, 16, 'bold', light(c) ? INK : [255, 255, 255])
    doc.text(initials(p.name), x + PHOTO / 2, y + PHOTO / 2 + 2, { align: 'center' })
  }

  // One player: photo on the left, name (wrapped, never cut) and a badge on top,
  // then the fields two to a row. Kept on one page when it fits on one.
  player(p, fields, img, badge, color) {
    const { doc } = this
    const rows = layoutFields(doc, p, fields)
    font(doc, 11, 'bold')
    const badgeW = badge ? doc.getTextWidth(badge.text) + 4 : 0
    font(doc, 13, 'bold')
    const nameLines = doc.splitTextToSize(p.name || 'Unnamed player', TEXT_W - badgeW)
    const nameH = nameLines.length * lh(13) + 1.5
    const subH = lh(8.5) + 1.5
    const head = nameH + subH
    const total = Math.max(PHOTO, head + rows.reduce((s, r) => s + r.h, 0)) + 8
    if (!this.fits(total)) {
      // Too tall for what is left: start a new page, then flow row by row.
      if (this.y > M) this.page()
    }
    this.ensure(Math.max(PHOTO, head + (rows[0]?.h || 0)) + 8)
    const top = this.y + 4
    this.photo(p, img, M, top, color)

    font(doc, 13, 'bold')
    doc.text(nameLines, TEXT_X, top + lh(13) - 1)
    if (badge) {
      font(doc, 11, 'bold', badge.color || INK)
      doc.text(badge.text, PAGE_W - M, top + lh(13) - 1, { align: 'right' })
    }
    font(doc, 8.5, 'normal', DIM)
    doc.text(`#${p.number}`, TEXT_X, top + nameH + lh(8.5) - 1)

    let y = top + head
    for (const r of rows) {
      if (y + r.h > BOTTOM) {
        this.page()
        y = this.y + 2
      }
      r.cells.forEach((c, i) => {
        const x = TEXT_X + i * (COL_W + COL_GAP)
        font(doc, 7, 'bold', DIM)
        doc.text(c.label.toUpperCase(), x, y + lh(7) - 0.6, { maxWidth: COL_W })
        font(doc, 9.5, 'normal', c.empty ? DIM : INK)
        doc.text(c.lines, x, y + lh(7) + lh(9.5) - 0.8)
      })
      y += r.h
    }
    this.y = Math.max(y, top + PHOTO) + 4
    this.rule()
  }

  team(t, count) {
    const { doc } = this
    const c = rgb(t.color)
    font(doc, 16, 'bold')
    const code = t.shortCode || ''
    const codeW = code ? doc.getTextWidth(code) + 6 : 0
    const lines = doc.splitTextToSize(t.name, PAGE_W - 2 * M - 10 - codeW)
    const bandH = 8 + lines.length * lh(16)
    this.ensure(bandH + 20)
    const fg = light(c) ? INK : [255, 255, 255]
    doc.setFillColor(...c)
    doc.roundedRect(M, this.y, PAGE_W - 2 * M, bandH, 3, 3, 'F')
    font(doc, 16, 'bold', fg)
    doc.text(lines, M + 5, this.y + 4 + lh(16) - 1.2)
    if (code) doc.text(code, PAGE_W - M - 5, this.y + 4 + lh(16) - 1.2, { align: 'right' })
    this.y += bandH + 3
    const stats = [
      ['Players', String(count)],
      ['Purse', money(t.purse?.total)],
      ['Spent', money(t.purse?.spent)],
      ['Left', money(t.purse?.left)],
    ]
    const w = (PAGE_W - 2 * M) / stats.length
    stats.forEach(([k, v], i) => {
      font(doc, 7, 'bold', DIM)
      doc.text(k.toUpperCase(), M + i * w, this.y + lh(7))
      font(doc, 11, 'bold')
      doc.text(v, M + i * w, this.y + lh(7) + lh(11))
    })
    this.y += lh(7) + lh(11) + 3
    this.rule()
    return c
  }

  note(text) {
    font(this.doc, 10, 'normal', DIM)
    this.doc.text(text, M, this.y + 7)
    this.y += 11
  }

  save(file) {
    const { doc } = this
    const n = doc.getNumberOfPages()
    for (let i = 1; i <= n; i++) {
      doc.setPage(i)
      font(doc, 8, 'normal', DIM)
      doc.text(doc.splitTextToSize(this.footer, 140)[0], M, PAGE_H - M + 2)
      doc.text(`Page ${i} of ${n}`, PAGE_W - M, PAGE_H - M + 2, { align: 'right' })
    }
    doc.save(file)
  }
}

const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const slug = (s) => String(s || 'auction').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'auction'
const byName = (a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' })

// All players A to Z with every field.
export async function exportPlayers({ auction, players, questions, teams, onProgress }) {
  const teamById = new Map(teams.map((t) => [t.id, t]))
  const teamName = (id) => teamById.get(id)?.name || 'A team'
  const list = [...players].sort(byName)
  const fields = fieldList(list, questions, teamName, false)
  const photos = await loadPhotos(list, onProgress)
  const w = new Writer(auction, 'Players')
  w.title(auction, 'Players', `${list.length} ${list.length === 1 ? 'player' : 'players'} · ${today()}`)
  if (!list.length) w.note('No players yet.')
  for (const p of list) {
    const sold = p.status === 'sold' && p.sale
    const team = sold ? teamById.get(p.sale.teamId) : null
    const badge = sold
      ? { text: `${team?.shortCode || 'SOLD'} · ${money(p.sale.price)}`, color: ACCENT }
      : { text: STATUS[p.status] || p.status, color: DIM }
    w.player(p, fields, photos.get(p.id), badge, team ? rgb(team.color) : null)
  }
  w.save(`${slug(auction.name)}-players.pdf`)
}

// Each team on its own page, its players by selling price, highest first.
export async function exportTeams({ auction, players, questions, teams, onProgress }) {
  const sold = players.filter((p) => p.status === 'sold' && p.sale)
  const fields = fieldList(sold, questions, () => '', true)
  const photos = await loadPhotos(sold, onProgress)
  const w = new Writer(auction, 'Teams')
  const list = [...teams].sort(byName)
  w.title(auction, 'Teams', `${list.length} ${list.length === 1 ? 'team' : 'teams'} · ${sold.length} players bought · ${today()}`)
  if (!list.length) w.note('No teams yet.')
  list.forEach((t, i) => {
    if (i > 0) w.page()
    const mine = sold.filter((p) => p.sale.teamId === t.id)
      .sort((a, b) => b.sale.price - a.sale.price || byName(a, b))
    const color = w.team(t, mine.length)
    if (!mine.length) w.note('No players bought yet.')
    for (const p of mine) w.player(p, fields, photos.get(p.id), { text: money(p.sale.price), color: ACCENT }, color)
  })
  w.save(`${slug(auction.name)}-teams.pdf`)
}
