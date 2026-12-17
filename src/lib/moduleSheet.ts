/**
 * Pre-Immersion Answer Sheets (PDF at Word).
 * Iisang renderer para sa BLANGKONG template at sa NASAGUTANG bersyon, kaya pareho ang itsura.
 * May "marks" lang (✓/✗ at score) kapag teacher ang nag-download.
 */
import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage, PDFImage } from 'pdf-lib'
import {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, AlignmentType,
  BorderStyle, PageBreak, ShadingType, Header, Footer, PageNumber, VerticalAlign, HeightRule, TabStopType,
} from 'docx'
import { MODULES, ModuleDef, Answers, Part, isAutoPart, sectionMax } from './modules'
import { pdfSafe, wrapText } from './pdfUtil'

export interface SheetOwner { name: string; section?: string; schoolName: string; schoolYear: string }
export interface SheetMarks {
  items: Record<string, boolean>
  manual: Record<string, number>
  sectionScores: Record<string, { score: number; max: number }>
  total: number
  totalMax: number
}
export interface SheetModule { def: ModuleDef; answers: Answers; marks?: SheetMarks }

// ---------------------------------------------------------------------
// Abstract blocks
// ---------------------------------------------------------------------
type Cell = { n?: number; text: string; ok?: boolean }
type Block =
  | { t: 'cover'; fields: [string, string][] }
  | { t: 'modhead'; no: number; title: string; objectives: string; items: string[]; score?: string }
  | { t: 'head'; text: string; score?: string }
  | { t: 'grid'; cols: number; cells: Cell[] }
  | { t: 'table'; columns: string[]; rows: string[][]; minLines: number; numbered?: boolean }
  | { t: 'label'; text: string }
  | { t: 'lines'; text: string; n: number }
  | { t: 'checks'; items: { label: string; checked: boolean }[] }
  | { t: 'field'; label: string; value: string }
  | { t: 'pyramid'; values: string[] }
  | { t: 'break' }

function blocksFor(mods: SheetModule[], owner: SheetOwner, cover: boolean): Block[] {
  const out: Block[] = []
  if (cover) {
    const overall = mods.every(m => m.marks) && mods.length ? `${mods.reduce((t, m) => t + m.marks!.total, 0)} / ${mods.reduce((t, m) => t + m.marks!.totalMax, 0)}` : ''
    out.push({ t: 'cover', fields: [['Name', owner.name], ['Grade and Section', owner.section ?? ''], ['Overall Score', overall]] })
  }
  mods.forEach(({ def, answers: a, marks }, mi) => {
    if (cover || mi > 0) out.push({ t: 'break' })
    const v = (k: string) => a[k] ?? ''
    out.push({
      t: 'modhead', no: def.no, title: def.title, objectives: def.objectives,
      items: def.sections.map(s => s.title.replace(/:.*$/, '').replace(/ \(.*$/, '')),
      score: marks ? `${marks.total} / ${marks.totalMax}` : undefined,
    })
    for (const s of def.sections) {
      let score: string | undefined
      if (marks) {
        const auto = marks.sectionScores[s.id]
        const man = s.points ? marks.manual[s.id] : undefined
        if (auto) score = `${auto.score}/${auto.max}`
        else if (s.points) score = `${man ?? '—'}/${s.points}`
      }
      out.push({ t: 'head', text: s.title, score })
      for (const p of s.parts) out.push(...partBlocks(s.id, p, v, marks))
    }
  })
  return out
}

function partBlocks(sid: string, p: Part, v: (k: string) => string, marks?: SheetMarks): Block[] {
  const ok = (id: string) => (marks ? marks.items[id] : undefined)
  switch (p.kind) {
    case 'mc': case 'letter': case 'tf': {
      const n = p.items.length
      return [{ t: 'grid', cols: n === 8 ? 4 : 5, cells: p.items.map((_, i) => {
        const id = `${sid}.${i + 1}`
        const raw = v(id)
        const text = p.kind === 'tf' && p.labels ? (raw === 'T' ? 'TRUE' : raw === 'F' ? 'FALSE' : '') : raw
        return { n: i + 1, text, ok: ok(id) }
      }) }]
    }
    case 'word':
      return [{ t: 'grid', cols: 1, cells: p.items.map((it, i) => ({ n: i + 1, text: v(`${sid}.${i + 1}`), ok: ok(`${sid}.${i + 1}`) })) }]
    case 'mtf':
      return [{ t: 'table', columns: ['#', 'T or F', 'Correction (if false)'], minLines: 1, rows: p.items.map((_, i) => {
        const id = `${sid}.${i + 1}`
        const m = ok(id)
        return [String(i + 1), v(id) + (m === undefined ? '' : m ? '  ✓' : '  ✗'), v(`${id}.fix`)]
      }) }]
    case 'table': {
      const rows = Array.from({ length: p.rows }, (_, r) => p.columns.map((_, c) => v(`${p.id}.${r + 1}.${c + 1}`)))
      const numbered = p.rows === 5 && p.columns.length === 3
      return [
        ...(p.title ? [{ t: 'label', text: p.title } as Block] : []),
        { t: 'table', columns: p.columns, rows: numbered ? rows.map((r, i) => r.map(x => `${i + 1}. ${x}`.trimEnd())) : rows, minLines: p.rowHeight ?? (p.rows === 1 ? 5 : 1) },
      ]
    }
    case 'texts':
      return p.prompts.flatMap((pr, i) => {
        const id = p.prompts.length === 1 ? p.id : `${p.id}.${i + 1}`
        return [...(pr.label ? [{ t: 'label', text: pr.label } as Block] : []), { t: 'lines', text: v(id), n: pr.lines } as Block]
      })
    case 'check':
      return [{ t: 'checks', items: p.labels.map((l, i) => ({ label: l, checked: v(`${p.id}.${i + 1}`) === 'true' })) }]
    case 'list':
      if (p.n === 1) return [{ t: 'field', label: p.label ?? '', value: v(p.id) }]
      return [{ t: 'table', columns: [], minLines: 4, rows: [Array.from({ length: p.n }, (_, i) => `${i + 1}. ${v(`${p.id}.${i + 1}`)}`.trimEnd())] }]
    case 'pyramid':
      return [{ t: 'pyramid', values: Array.from({ length: 10 }, (_, i) => v(`${p.id}.${i + 1}`)) }]
    case 'mock':
      return Array.from({ length: p.n }, (_, i) => {
        const id = `${p.id}.${i + 1}`
        return [{ t: 'label', text: `Question no. ${v(`${id}.q`) || '____'}` } as Block, { t: 'lines', text: v(`${id}.a`), n: 4 } as Block]
      }).flat()
  }
}

// =====================================================================
// PDF
// =====================================================================
const W = 612, H = 936, M = 65, CWp = W - 2 * M
const TEAL = rgb(0.06, 0.37, 0.33), TEAL_L = rgb(0.90, 0.95, 0.94), AMBER = rgb(0.85, 0.54, 0.04)
const INK = rgb(0.10, 0.12, 0.16), GREY = rgb(0.37, 0.42, 0.46), LINEC = rgb(0.60, 0.64, 0.68), CELLB = rgb(0.75, 0.77, 0.80)
const PEN = rgb(0.05, 0.15, 0.45)   // kulay ng sagot (parang bolpen)
const OKC = rgb(0.06, 0.55, 0.30), BADC = rgb(0.80, 0.15, 0.15)

async function fetchBytes(url: string) {
  const r = await fetch(url)
  if (!r.ok) throw new Error('Hindi ma-load ang ' + url)
  return new Uint8Array(await r.arrayBuffer())
}

function drawCheck(pg: PDFPage, x: number, y: number, s: number, color = OKC) {
  pg.drawLine({ start: { x, y: y + s * 0.5 }, end: { x: x + s * 0.38, y: y + s * 0.12 }, thickness: 1.6, color })
  pg.drawLine({ start: { x: x + s * 0.38, y: y + s * 0.12 }, end: { x: x + s, y: y + s * 0.95 }, thickness: 1.6, color })
}
function drawCross(pg: PDFPage, x: number, y: number, s: number) {
  pg.drawLine({ start: { x, y }, end: { x: x + s, y: y + s }, thickness: 1.6, color: BADC })
  pg.drawLine({ start: { x, y: y + s }, end: { x: x + s, y }, thickness: 1.6, color: BADC })
}

export async function buildSheetPdf(mods: SheetModule[], owner: SheetOwner, opts: { cover?: boolean; assetBase?: string } = {}): Promise<Uint8Array> {
  const base = opts.assetBase ?? '/sheet'
  const doc = await PDFDocument.create()
  doc.setTitle('Pre-Immersion Answer Sheets')
  const f = await doc.embedFont(StandardFonts.Helvetica)
  const b = await doc.embedFont(StandardFonts.HelveticaBold)
  const it = await doc.embedFont(StandardFonts.HelveticaOblique)
  let coverImg: PDFImage | null = null, pyrImg: PDFImage | null = null
  const blocks = blocksFor(mods, owner, opts.cover ?? true)
  if (blocks.some(x => x.t === 'cover')) coverImg = await doc.embedPng(await fetchBytes(`${base}/cover.png`))
  if (blocks.some(x => x.t === 'pyramid')) pyrImg = await doc.embedPng(await fetchBytes(`${base}/pyramid.png`))

  let pg!: PDFPage
  let y = 0
  let pageNo = 0
  const newPage = () => {
    pg = doc.addPage([W, H])
    pageNo++
    const hdr = 'Work Immersion • Pre-Immersion Answer Sheets'
    pg.drawText(pdfSafe(hdr), { x: W - M - f.widthOfTextAtSize(pdfSafe(hdr), 8), y: H - 32, size: 8, font: f, color: GREY })
    const ft = pdfSafe(`${owner.schoolName} • School Year ${owner.schoolYear} • Page ${pageNo}`)
    pg.drawText(ft, { x: (W - f.widthOfTextAtSize(ft, 8)) / 2, y: 28, size: 8, font: f, color: GREY })
    y = H - M
  }
  const ensure = (h: number) => { if (y - h < 60) newPage() }
  const text = (t: string, x: number, yy: number, size: number, font: PDFFont, color = INK) => pg.drawText(pdfSafe(t), { x, y: yy, size, font, color })
  const center = (t: string, yy: number, size: number, font: PDFFont, color = INK) => { const s = pdfSafe(t); pg.drawText(s, { x: (W - font.widthOfTextAtSize(s, size)) / 2, y: yy, size, font, color }) }

  newPage()
  let first = true
  for (const bl of blocks) {
    switch (bl.t) {
      case 'break':
        if (!first) newPage()
        break
      case 'cover': {
        y = H - M - 10
        center('Republic of the Philippines • Department of Education', y, 10, f, GREY); y -= 14
        center(`${owner.schoolName.toUpperCase()} • SENIOR HIGH SCHOOL`, y, 11, b, GREY); y -= 46
        center('WORK IMMERSION • PORTFOLIO', y, 13, b, AMBER); y -= 38
        center('ANSWER SHEETS', y, 32, b, TEAL); y -= 26
        center('Pre-Immersion Modules 1 to 6', y, 14, f, INK); y -= 30
        if (coverImg) { const w = 380, h = w * coverImg.height / coverImg.width; pg.drawImage(coverImg, { x: (W - w) / 2, y: y - h, width: w, height: h }); y -= h + 40 }
        for (const [k, val] of bl.fields) {
          text(`${k}:`, M, y, 11, f)
          const lx = M + f.widthOfTextAtSize(`${k}: `, 11)
          pg.drawLine({ start: { x: lx, y: y - 2 }, end: { x: W - M, y: y - 2 }, thickness: 0.7, color: INK })
          if (val) text(val, lx + 6, y + 1, 12, b, PEN)
          y -= 30
        }
        center(`School Year ${owner.schoolYear}`, y - 10, 11, b, GREY)
        break
      }
      case 'modhead': {
        const boxH = 112, rightW = 140, leftW = CWp - rightW
        ensure(boxH + 10)
        pg.drawRectangle({ x: M, y: y - boxH, width: leftW, height: boxH, color: TEAL })
        text(`MODULE ${bl.no}`, M + 8, y - 22, 14, b, rgb(1, 1, 1))
        let ty = y - 38
        for (const ln of wrapText(bl.title, b, 12, leftW - 16)) { text(ln, M + 8, ty, 12, b, rgb(1, 1, 1)); ty -= 14 }
        for (const ln of wrapText(bl.objectives, f, 9, leftW - 16)) { text(ln, M + 8, ty - 2, 9, f, rgb(0.9, 0.95, 0.94)); ty -= 11 }
        const rx = M + leftW
        pg.drawRectangle({ x: rx, y: y - boxH, width: rightW, height: boxH, color: TEAL_L, borderColor: CELLB, borderWidth: 0.6 })
        text('Answer the following:', rx + 6, y - 12, 8, b)
        let cy = y - 22
        const lineStep = Math.min(9.5, (boxH - 38) / bl.items.length)
        for (const item of bl.items) {
          pg.drawRectangle({ x: rx + 6, y: cy - 1, width: 6, height: 6, borderColor: INK, borderWidth: 0.6 })
          text(item, rx + 15, cy, 7.5, f)
          cy -= lineStep
        }
        text('Score:', rx + 6, y - boxH + 8, 9, b)
        pg.drawLine({ start: { x: rx + 36, y: y - boxH + 7 }, end: { x: rx + rightW - 8, y: y - boxH + 7 }, thickness: 0.6, color: INK })
        if (bl.score) text(bl.score, rx + 40, y - boxH + 9, 10, b, BADC)
        y -= boxH + 16
        break
      }
      case 'head': {
        ensure(78)
        y -= 8
        text(bl.text, M, y, 10.5, b, TEAL)
        if (bl.score) { const s = pdfSafe(bl.score); pg.drawText(s, { x: W - M - b.widthOfTextAtSize(s, 10), y, size: 10, font: b, color: BADC }) }
        y -= 12
        break
      }
      case 'label': {
        const ls = wrapText(bl.text, f, 9.5, CWp)
        ensure(ls.length * 12 + 24)
        for (const ln of ls) { y -= 11; text(ln, M, y, 9.5, f) }
        y -= 2
        break
      }
      case 'grid': {
        const cw = CWp / bl.cols
        const rows = Math.ceil(bl.cells.length / bl.cols)
        ensure(rows * 18 + 4)
        bl.cells.forEach((c, i) => {
          const r = Math.floor(i / bl.cols), col = i % bl.cols
          const x = M + col * cw + 4, yy = y - 14 - r * 18
          const lab = `${c.n}.`
          text(lab, x, yy, 10, f)
          const lx = x + f.widthOfTextAtSize(lab + ' ', 10)
          const lw = bl.cols === 1 ? 200 : Math.min(60, cw - 30)
          pg.drawLine({ start: { x: lx, y: yy - 2 }, end: { x: lx + lw, y: yy - 2 }, thickness: 0.6, color: INK })
          if (c.text) text(c.text, lx + 3, yy, 10.5, b, PEN)
          if (c.ok === true) drawCheck(pg, lx + lw + 3, yy - 1, 9)
          if (c.ok === false) drawCross(pg, lx + lw + 3, yy - 1, 8)
        })
        y -= rows * 18 + 10
        break
      }
      case 'table': {
        const nc = bl.columns.length || bl.rows[0].length
        const ws = bl.columns[0] === '#' ? [36, 72, CWp - 108] : Array(nc).fill(CWp / nc)
        const xs = ws.map((_, i) => M + ws.slice(0, i).reduce((t, v) => t + v, 0))
        const pad = 4, lh = 11
        const drawHead = () => {
          pg.drawRectangle({ x: M, y: y - 16, width: CWp, height: 16, color: TEAL })
          bl.columns.forEach((c, i) => { const s = pdfSafe(c); pg.drawText(s, { x: xs[i] + (ws[i] - b.widthOfTextAtSize(s, 8.5)) / 2, y: y - 11.5, size: 8.5, font: b, color: rgb(1, 1, 1) }) })
          y -= 16
        }
        if (bl.columns.length) { ensure(16 + bl.minLines * lh + 2 * pad + 8); drawHead() }
        for (const row of bl.rows) {
          const wrapped = row.map((c, i) => wrapText(c, f, 9, ws[i] - 2 * pad))
          const nl = Math.max(bl.minLines, ...wrapped.map(w => w.length))
          const rh = nl * lh + 2 * pad + 4
          if (y - rh < 60) { newPage(); if (bl.columns.length) drawHead() }
          wrapped.forEach((lines, i) => {
            pg.drawRectangle({ x: xs[i], y: y - rh, width: ws[i], height: rh, borderColor: CELLB, borderWidth: 0.6 })
            lines.forEach((ln, li) => {
              const yy = y - pad - (li + 1) * lh + 2
              const x0 = xs[i] + pad
              let t = ln
              let mk: boolean | undefined
              if (/[✓✗]\s*$/.test(row[i]) && li === lines.length - 1) { mk = row[i].trim().endsWith('✓'); t = t.replace(/\s*[✓✗]?\s*$/, '') }
              const m = li === 0 ? /^(\d+\.)\s*(.*)$/.exec(t) : null
              if (bl.columns[0] === '#' && i === 0) text(t, x0, yy, 9, f)
              else if (m) {
                text(m[1], x0, yy, 9, f)
                if (m[2]) text(m[2], x0 + f.widthOfTextAtSize(m[1] + ' ', 9), yy, 9, f, PEN)
              } else text(t, x0, yy, 9, f, PEN)
              if (mk !== undefined) {
                const ex = x0 + f.widthOfTextAtSize(pdfSafe(t) + '  ', 9)
                mk ? drawCheck(pg, ex, yy - 1, 8) : drawCross(pg, ex, yy - 1, 7)
              }
            })
          })
          y -= rh
        }
        y -= 8
        break
      }
      case 'lines': {
        const step = 21.5
        const ls = bl.text ? wrapText(bl.text, f, 10, CWp - 4) : []
        const n = Math.max(bl.n, ls.length)
        for (let i = 0; i < n; i++) {
          ensure(step + 2)
          y -= step
          pg.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: LINEC })
          if (ls[i]) text(ls[i], M + 2, y + 4, 10, f, PEN)
        }
        y -= 6
        break
      }
      case 'checks': {
        ensure(bl.items.length * 16 + 4)
        for (const c of bl.items) {
          y -= 15
          pg.drawRectangle({ x: M, y: y - 1, width: 9, height: 9, borderColor: INK, borderWidth: 0.7 })
          if (c.checked) drawCheck(pg, M + 1, y, 8, PEN)
          text(c.label, M + 15, y, 10, f)
        }
        y -= 6
        break
      }
      case 'field': {
        ensure(22)
        y -= 16
        const lab = `${bl.label}:`
        text(lab, M, y, 10, f)
        const lx = M + f.widthOfTextAtSize(lab + ' ', 10)
        pg.drawLine({ start: { x: lx, y: y - 2 }, end: { x: lx + 220, y: y - 2 }, thickness: 0.6, color: INK })
        if (bl.value) text(bl.value, lx + 3, y, 10.5, b, PEN)
        y -= 6
        break
      }
      case 'pyramid': {
        const w = 300, h = pyrImg ? w * pyrImg.height / pyrImg.width : 200
        ensure(h + 10)
        const x0 = (W - w) / 2
        if (pyrImg) pg.drawImage(pyrImg, { x: x0, y: y - h, width: w, height: h })
        // gitna ng bawat bloke (proporsiyon ng pyramid.png: tuktok 20, base 440 sa 460 taas; lapad ±300 sa 700)
        const sx = w / 700, sy = h / 460
        const rows = [[1], [2, 3], [4, 5, 6], [7, 8, 9, 10]]
        rows.forEach((nums, r) => {
          const yTop = 20 + 420 * r / 4, yBot = 20 + 420 * (r + 1) / 4
          const ym = (yTop + yBot) / 2 + 6
          const hw = 300 * (r + 0.5) / 4
          nums.forEach((nmb, k) => {
            const cx = 350 - hw + (2 * hw) * (k + 0.5) / nums.length
            const val = bl.values[nmb - 1]
            if (!val) return
            const maxW = (2 * hw / nums.length) * sx - 6
            let sz = 8
            const s = pdfSafe(val)
            while (sz > 5 && f.widthOfTextAtSize(s, sz) > maxW) sz -= 0.5
            pg.drawText(s, { x: x0 + cx * sx - f.widthOfTextAtSize(s, sz) / 2, y: y - ym * sy - 2, size: sz, font: b, color: PEN })
          })
        })
        y -= h + 10
        break
      }
    }
    first = false
  }
  return doc.save()
}

// =====================================================================
// WORD
// =====================================================================
const CW = 12240 - 2 * 1300
const thin = { style: BorderStyle.SINGLE, size: 4, color: 'BFC5CC' }
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const PENHEX = '0D2673'

const run = (t: string, o: { size?: number; bold?: boolean; color?: string; italics?: boolean } = {}) => new TextRun({ text: t, size: o.size ?? 21, bold: o.bold, color: o.color, italics: o.italics })

function dCell(children: Paragraph[] | (Paragraph | Table)[], width: number, o: { fill?: string; borders?: any; valign?: any } = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA }, children: children as any,
    borders: o.borders ?? { top: thin, bottom: thin, left: thin, right: thin },
    shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined,
    verticalAlign: o.valign ?? VerticalAlign.CENTER, margins: { top: 70, bottom: 70, left: 110, right: 110 },
  })
}
const mark = (ok?: boolean) => ok === undefined ? [] : [run(ok ? '  ✓' : '  ✗', { bold: true, color: ok ? '0E8C4D' : 'CC2626' })]

export async function buildSheetDocx(mods: SheetModule[], owner: SheetOwner, opts: { cover?: boolean; assetBase?: string; fetchImpl?: (u: string) => Promise<Uint8Array> } = {}): Promise<Blob | Uint8Array> {
  const base = opts.assetBase ?? '/sheet'
  const get = opts.fetchImpl ?? fetchBytes
  const blocks = blocksFor(mods, owner, opts.cover ?? true)
  const needCover = blocks.some(x => x.t === 'cover'), needPyr = blocks.some(x => x.t === 'pyramid')
  const coverPng = needCover ? await get(`${base}/cover.png`) : null
  const pyrPng = needPyr ? await get(`${base}/pyramid.png`) : null
  const pngSize = (buf: Uint8Array) => { const dv = new DataView(buf.buffer, buf.byteOffset); return { w: dv.getUint32(16), h: dv.getUint32(20) } }

  const ch: (Paragraph | Table)[] = []
  let first = true
  for (const bl of blocks) {
    switch (bl.t) {
      case 'break':
        if (!first) ch.push(new Paragraph({ children: [new PageBreak()] }))
        break
      case 'cover': {
        const C = (t: string, o: any, after = 120) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after }, children: [run(t, o)] })
        ch.push(C('Republic of the Philippines • Department of Education', { size: 20, color: '5F6B76' }, 40))
        ch.push(C(`${owner.schoolName.toUpperCase()} • SENIOR HIGH SCHOOL`, { size: 22, bold: true, color: '5F6B76' }, 600))
        ch.push(C('WORK IMMERSION • PORTFOLIO', { size: 26, bold: true, color: 'D98A0B' }, 80))
        ch.push(C('ANSWER SHEETS', { size: 64, bold: true, color: '0F5E54' }, 120))
        ch.push(C('Pre-Immersion Modules 1 to 6', { size: 28 }, 400))
        if (coverPng) { const s = pngSize(coverPng); ch.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 500 }, children: [new ImageRun({ type: 'png', data: coverPng, transformation: { width: 560, height: Math.round(560 * s.h / s.w) } })] })) }
        for (const [k, val] of bl.fields) ch.push(new Paragraph({ spacing: { after: 220 }, tabStops: [{ type: TabStopType.RIGHT, position: CW }], children: [run(`${k}: `, { size: 22 }), new TextRun({ text: val ? ` ${val}\t` : '\t', underline: {}, size: 24, bold: !!val, color: PENHEX })] }))
        ch.push(C(`School Year ${owner.schoolYear}`, { size: 22, bold: true, color: '5F6B76' }, 0))
        break
      }
      case 'modhead': {
        const left = CW - 2800
        ch.push(new Table({
          width: { size: CW, type: WidthType.DXA }, columnWidths: [left, 2800],
          rows: [new TableRow({ children: [
            dCell([
              new Paragraph({ children: [run(`MODULE ${bl.no}`, { size: 28, bold: true, color: 'FFFFFF' })] }),
              new Paragraph({ children: [run(bl.title, { size: 24, bold: true, color: 'FFFFFF' })] }),
              new Paragraph({ spacing: { before: 80 }, children: [run(bl.objectives, { size: 18, color: 'E6F2EF' })] }),
            ], left, { fill: '0F5E54' }),
            dCell([
              new Paragraph({ spacing: { after: 60 }, children: [run('Answer the following:', { size: 19, bold: true })] }),
              ...bl.items.map(t => new Paragraph({ spacing: { after: 20 }, children: [run(`☐ ${t}`, { size: 19 })] })),
              new Paragraph({ spacing: { before: 120 }, children: [run('Score: ', { size: 20, bold: true }), run(bl.score ?? '______', { size: 20, bold: true, color: bl.score ? 'CC2626' : undefined })] }),
            ], 2800, { fill: 'E6F2EF' }),
          ] })],
        }))
        ch.push(new Paragraph({ spacing: { after: 120 }, children: [] }))
        break
      }
      case 'head':
        ch.push(new Paragraph({ spacing: { before: 160, after: 60 }, keepNext: true, tabStops: [{ type: TabStopType.RIGHT, position: CW }], children: [run(bl.text, { bold: true, color: '0F5E54', size: 22 }), ...(bl.score ? [run(`\t${bl.score}`, { bold: true, color: 'CC2626', size: 20 })] : [])] }))
        break
      case 'label':
        ch.push(new Paragraph({ spacing: { after: 0 }, keepNext: true, children: [run(bl.text, { size: 20 })] }))
        break
      case 'grid': {
        const cols = bl.cols, w = Math.round(CW / cols)
        const rows: TableRow[] = []
        for (let r = 0; r < Math.ceil(bl.cells.length / cols); r++) {
          rows.push(new TableRow({ children: Array.from({ length: cols }, (_, k) => {
            const c = bl.cells[r * cols + k]
            return dCell([new Paragraph({ children: c ? [run(`${c.n}. `), new TextRun({ text: c.text ? ` ${c.text} ` : '________', underline: c.text ? {} : undefined, bold: !!c.text, color: PENHEX, size: 21 }), ...mark(c.ok)] : [] })], w, { borders: { top: none, bottom: none, left: none, right: none } })
          }) }))
        }
        ch.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: Array(cols).fill(w), rows }))
        break
      }
      case 'table': {
        const nc = bl.columns.length || bl.rows[0].length
        const w = Math.round(CW / nc)
        const widths = bl.columns[0] === '#' ? [700, 1400, CW - 2100] : Array(nc).fill(w)
        const rows: TableRow[] = []
        if (bl.columns.length) rows.push(new TableRow({ tableHeader: true, children: bl.columns.map((c, i) => dCell([new Paragraph({ alignment: AlignmentType.CENTER, children: [run(c, { size: 20, bold: true, color: 'FFFFFF' })] })], widths[i], { fill: '0F5E54' })) }))
        for (const r of bl.rows) {
          rows.push(new TableRow({
            cantSplit: true,
            height: { value: bl.minLines > 1 ? bl.minLines * 440 : 460, rule: HeightRule.ATLEAST },
            children: r.map((c, i) => {
              const m = /^(\d+\.)\s*(.*)$/s.exec(c)
              const kids = bl.columns[0] === '#' && i === 0 ? [run(c)] : m ? [run(m[1] + ' '), run(m[2], { color: PENHEX })] : [run(c, { color: PENHEX })]
              return dCell([new Paragraph({ children: kids })], widths[i], { valign: VerticalAlign.TOP })
            }),
          }))
        }
        ch.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: widths, rows }))
        ch.push(new Paragraph({ spacing: { after: 60 }, children: [] }))
        break
      }
      case 'lines': {
        // hinahati ang sagot sa mga linya (~95 letra bawat linya)
        const chunks: string[] = []
        for (const para of (bl.text || '').split(/\n/)) {
          let line = ''
          for (const word of para.split(/\s+/)) {
            if ((line + ' ' + word).trim().length > 95) { chunks.push(line); line = word } else line = (line + ' ' + word).trim()
          }
          if (line || para === '') chunks.push(line)
        }
        const texts = bl.text ? chunks : []
        const n = Math.max(bl.n, texts.length)
        ch.push(new Table({
          width: { size: CW, type: WidthType.DXA }, columnWidths: [CW],
          rows: Array.from({ length: n }, (_, i) => new TableRow({
            height: { value: 430, rule: HeightRule.EXACT },
            children: [new TableCell({ width: { size: CW, type: WidthType.DXA }, verticalAlign: VerticalAlign.BOTTOM, borders: { top: none, left: none, right: none, bottom: { style: BorderStyle.SINGLE, size: 4, color: '9AA3AD' } }, children: [new Paragraph({ children: texts[i] ? [run(texts[i], { color: PENHEX })] : [] })] })],
          })),
        }))
        break
      }
      case 'checks':
        for (const c of bl.items) ch.push(new Paragraph({ spacing: { after: 40 }, children: [run(c.checked ? '☑ ' : '☐ ', { color: c.checked ? PENHEX : undefined }), run(c.label)] }))
        break
      case 'field':
        ch.push(new Paragraph({ spacing: { before: 60, after: 60 }, children: [run(`${bl.label}: `, { size: 20 }), new TextRun({ text: bl.value ? ` ${bl.value} ` : '____________________________', underline: bl.value ? {} : undefined, bold: !!bl.value, color: PENHEX, size: 21 })] }))
        break
      case 'pyramid': {
        if (pyrPng) { const s = pngSize(pyrPng); ch.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 60 }, children: [new ImageRun({ type: 'png', data: pyrPng, transformation: { width: 330, height: Math.round(330 * s.h / s.w) } })] })) }
        if (bl.values.some(Boolean)) {
          const tiers = [[1], [2, 3], [4, 5, 6], [7, 8, 9, 10]]
          tiers.forEach((t, i) => ch.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 20 }, children: [run(`Tier ${i + 1}: `, { size: 19 }), run(t.map(n => bl.values[n - 1] || '—').join('  •  '), { size: 19, color: PENHEX, bold: true })] })))
        }
        break
      }
    }
    first = false
  }

  const doc = new Document({
    creator: 'Work Immersion App',
    title: 'Pre-Immersion Answer Sheets',
    styles: { default: { document: { run: { font: 'Arial', size: 22, color: '1A1F29' } } } },
    sections: [{
      properties: { page: { size: { width: 12240, height: 18720 }, margin: { top: 1300, bottom: 1100, left: 1300, right: 1300, header: 600, footer: 500 } }, titlePage: blocks[0]?.t === 'cover' },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Work Immersion • Pre-Immersion Answer Sheets', size: 16, color: '5F6B76' })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `${owner.schoolName} • School Year ${owner.schoolYear} • Page `, size: 16, color: '5F6B76' }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '5F6B76' })] })] }) },
      children: ch,
    }],
  })
  return typeof window === 'undefined' ? Packer.toBuffer(doc) as unknown as Uint8Array : Packer.toBlob(doc)
}

/** Para sa blangkong template (lahat ng 6 na module) */
export const blankModules = (): SheetModule[] => MODULES.map(def => ({ def, answers: {} }))

export { sectionMax, isAutoPart }
