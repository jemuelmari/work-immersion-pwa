import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from 'pdf-lib'
import {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType,
  AlignmentType, BorderStyle, PageBreak, HeadingLevel, ShadingType,
} from 'docx'
import { RUBRIC_CATEGORIES } from './constants'
import { getFileUrls } from './files'
import { pdfSafe, wrapText, imageForDoc } from './pdfUtil'

import { DiaryEntry, DiaryOwner, CriterionScores, DIARY_SECTIONS } from './diary'
export type { DiaryEntry, DiaryOwner, CriterionScores }

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '________________'

async function loadImages(entry: DiaryEntry) {
  const urls = await getFileUrls('diary_images', (entry.image_urls || []).slice(0, 2))
  const imgs = await Promise.all(urls.map(imageForDoc))
  return imgs.map((img, i) => ({ img, caption: entry.image_captions?.[i] || '' }))
}

// =====================================================================
// PDF
// =====================================================================
const A4 = { w: 595.28, h: 841.89 }
const M = 50
const INK = rgb(0.1, 0.12, 0.16)
const MUTED = rgb(0.38, 0.42, 0.48)
const ACCENT = rgb(0.06, 0.37, 0.33)

class Cursor {
  page!: PDFPage
  y = 0
  constructor(public doc: PDFDocument, public font: PDFFont, public bold: PDFFont, public italic: PDFFont, private header: (p: PDFPage) => number) { this.newPage() }
  newPage() { this.page = this.doc.addPage([A4.w, A4.h]); this.y = this.header(this.page) }
  ensure(h: number) { if (this.y - h < M + 20) this.newPage() }
  text(t: string, opts: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; indent?: number; gap?: number } = {}) {
    const size = opts.size ?? 10.5
    const f = opts.font ?? this.font
    const lines = wrapText(t, f, size, A4.w - 2 * M - (opts.indent ?? 0))
    for (const line of lines) {
      this.ensure(size + 4)
      this.y -= size + 3.5
      if (line) this.page.drawText(line, { x: M + (opts.indent ?? 0), y: this.y, size, font: f, color: opts.color ?? INK })
    }
    this.y -= opts.gap ?? 4
  }
  rule(color = rgb(0.85, 0.87, 0.9)) {
    this.page.drawLine({ start: { x: M, y: this.y }, end: { x: A4.w - M, y: this.y }, thickness: 0.7, color })
    this.y -= 8
  }
}

export async function buildDiaryPdf(entries: DiaryEntry[], owner: DiaryOwner, scores: CriterionScores = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.setTitle(`Work Immersion Diary - ${owner.name}`)
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const italic = await doc.embedFont(StandardFonts.HelveticaOblique)

  const header = (p: PDFPage) => {
    let y = A4.h - 40
    p.drawText(pdfSafe(owner.schoolName.toUpperCase()), { x: M, y, size: 8.5, font: bold, color: MUTED })
    const sy = pdfSafe(`SY ${owner.schoolYear}`)
    p.drawText(sy, { x: A4.w - M - font.widthOfTextAtSize(sy, 8.5), y, size: 8.5, font, color: MUTED })
    y -= 14
    p.drawText('WORK IMMERSION DAILY DIARY', { x: M, y, size: 13, font: bold, color: ACCENT })
    y -= 15
    const meta = pdfSafe(`${owner.name}  |  LRN ${owner.lrn}${owner.section ? '  |  ' + owner.section : ''}${owner.venue ? '  |  ' + owner.venue : ''}`)
    p.drawText(meta, { x: M, y, size: 8.5, font, color: MUTED, maxWidth: A4.w - 2 * M })
    y -= 8
    p.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 1.2, color: ACCENT })
    return y - 10
  }

  const c = new Cursor(doc, font, bold, italic, header)
  let first = true
  for (const e of [...entries].sort((a, b) => a.day_number - b.day_number)) {
    if (!first) c.newPage()
    first = false
    c.text(`Day ${e.day_number}`, { size: 16, font: bold, gap: 0 })
    c.text(fmtDate(e.date), { size: 10, color: MUTED, gap: 10 })

    const structured = DIARY_SECTIONS.some(s => (e[s.key] as string | null)?.trim())
    if (structured) {
      for (const s of DIARY_SECTIONS) {
        c.ensure(40)
        c.text(s.title.toUpperCase(), { size: 9, font: bold, color: ACCENT, gap: 1 })
        c.text(((e[s.key] as string) || '').trim() || '—', { size: 10.5, gap: 9 })
      }
    }
    if (e.entry_text?.trim() && (!structured || e.entry_text.trim() !== DIARY_SECTIONS.map(s => e[s.key]).join('\n\n').trim())) {
      c.text(structured ? 'ADDITIONAL NOTES' : 'NARRATIVE', { size: 9, font: bold, color: ACCENT, gap: 1 })
      c.text(e.entry_text.trim(), { gap: 9 })
    }

    // Mga larawan (hanggang 2, magkatabi)
    const imgs = (await loadImages(e)).filter(x => x.img)
    if (imgs.length) {
      const boxW = (A4.w - 2 * M - 14) / 2
      const boxH = 170
      c.ensure(boxH + 50)
      c.text('PHOTO DOCUMENTATION', { size: 9, font: bold, color: ACCENT, gap: 4 })
      const top = c.y
      let lowest = top
      for (let i = 0; i < imgs.length; i++) {
        const { img, caption } = imgs[i]
        const emb = await doc.embedJpg(img!.bytes)
        const sc = Math.min(boxW / emb.width, boxH / emb.height)
        const w = emb.width * sc, h = emb.height * sc
        const x0 = M + i * (boxW + 14)
        c.page.drawRectangle({ x: x0, y: top - boxH, width: boxW, height: boxH, color: rgb(0.96, 0.97, 0.97) })
        c.page.drawImage(emb, { x: x0 + (boxW - w) / 2, y: top - boxH + (boxH - h) / 2, width: w, height: h })
        let cy = top - boxH - 4
        for (const line of wrapText(caption ? `Photo ${i + 1}: ${caption}` : `Photo ${i + 1}`, italic, 8.5, boxW)) {
          cy -= 11
          c.page.drawText(line, { x: x0, y: cy, size: 8.5, font: italic, color: MUTED })
        }
        lowest = Math.min(lowest, cy)
      }
      c.y = lowest - 12
    }

    // Grade
    if (e.rubric_score !== null && e.rubric_score !== undefined) {
      const per = (e.id && scores[e.id]) || {}
      c.ensure(30 + RUBRIC_CATEGORIES.length * 15)
      c.text('TEACHER\'S EVALUATION', { size: 9, font: bold, color: ACCENT, gap: 3 })
      for (const cat of RUBRIC_CATEGORIES) {
        c.ensure(16)
        c.y -= 13
        c.page.drawText(pdfSafe(cat.name), { x: M, y: c.y, size: 9.5, font, color: INK })
        const sc = per[cat.name]
        const v = sc !== undefined ? `${sc} / ${cat.max}` : `— / ${cat.max}`
        c.page.drawText(v, { x: A4.w - M - font.widthOfTextAtSize(v, 9.5), y: c.y, size: 9.5, font, color: INK })
      }
      c.y -= 4
      c.rule()
      const total = `TOTAL: ${e.rubric_score} / 100`
      c.page.drawText(total, { x: A4.w - M - bold.widthOfTextAtSize(total, 11), y: c.y - 4, size: 11, font: bold, color: ACCENT })
      c.y -= 18
      if (e.teacher_feedback?.trim()) c.text(`Feedback: ${e.teacher_feedback.trim()}`, { size: 9.5, font: italic, gap: 8 })
    }

    // Pirma
    c.ensure(60)
    c.y -= 34
    const lineW = (A4.w - 2 * M - 40) / 2
    for (const [i, label] of ['Signature of Student / Date Submitted', 'Signature of Supervisor (Partner Institution)'].entries()) {
      const x0 = M + i * (lineW + 40)
      c.page.drawLine({ start: { x: x0, y: c.y }, end: { x: x0 + lineW, y: c.y }, thickness: 0.7, color: INK })
      c.page.drawText(label, { x: x0, y: c.y - 11, size: 8, font, color: MUTED })
    }
    c.y -= 20
  }
  if (entries.length === 0) c.text('Wala pang diary entry.', { color: MUTED })
  return doc.save()
}

// =====================================================================
// WORD (.docx)
// =====================================================================
const thin = { style: BorderStyle.SINGLE, size: 4, color: 'BFC5CC' }
const cellBorders = { top: thin, bottom: thin, left: thin, right: thin }

export async function buildDiaryDocx(entries: DiaryEntry[], owner: DiaryOwner, scores: CriterionScores = {}): Promise<Blob> {
  const children: (Paragraph | Table)[] = []
  const sorted = [...entries].sort((a, b) => a.day_number - b.day_number)

  children.push(
    new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: owner.schoolName.toUpperCase(), bold: true, size: 20, color: '5F6B76' })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: 'WORK IMMERSION DAILY DIARY', bold: true, size: 30, color: '0F5E54' })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: `${owner.name}  •  LRN ${owner.lrn}${owner.section ? '  •  ' + owner.section : ''}${owner.venue ? '  •  ' + owner.venue : ''}  •  SY ${owner.schoolYear}`, size: 18, color: '5F6B76' })] }),
  )

  for (let idx = 0; idx < sorted.length; idx++) {
    const e = sorted[idx]
    if (idx > 0) children.push(new Paragraph({ children: [new PageBreak()] }))
    children.push(
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: `Day ${e.day_number}`, bold: true, size: 32 })] }),
      new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: fmtDate(e.date), size: 20, color: '5F6B76' })] }),
    )
    const structured = DIARY_SECTIONS.some(s => (e[s.key] as string | null)?.trim())
    const sections = structured
      ? DIARY_SECTIONS.map(s => ({ title: s.title, body: ((e[s.key] as string) || '').trim() || '—' }))
      : [{ title: 'Narrative', body: (e.entry_text || '').trim() || '—' }]
    for (const s of sections) {
      children.push(new Paragraph({ spacing: { before: 120, after: 40 }, children: [new TextRun({ text: s.title.toUpperCase(), bold: true, size: 18, color: '0F5E54' })] }))
      for (const para of s.body.split(/\n+/)) children.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: para, size: 22 })] }))
    }

    const imgs = (await loadImages(e)).filter(x => x.img)
    if (imgs.length) {
      children.push(new Paragraph({ spacing: { before: 160, after: 60 }, children: [new TextRun({ text: 'PHOTO DOCUMENTATION', bold: true, size: 18, color: '0F5E54' })] }))
      const maxW = 290, maxH = 210  // px sa Word
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [new TableRow({
          children: [0, 1].map(i => {
            const it = imgs[i]
            if (!it) return new TableCell({ borders: cellBorders, width: { size: 50, type: WidthType.PERCENTAGE }, children: [new Paragraph('')] })
            const sc = Math.min(maxW / it.img!.width, maxH / it.img!.height)
            return new TableCell({
              borders: cellBorders,
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'jpg', data: it.img!.bytes, transformation: { width: Math.round(it.img!.width * sc), height: Math.round(it.img!.height * sc) } })] }),
                new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: it.caption ? `Photo ${i + 1}: ${it.caption}` : `Photo ${i + 1}`, italics: true, size: 18 })] }),
              ],
            })
          }),
        })],
      }))
    }

    if (e.rubric_score !== null && e.rubric_score !== undefined) {
      const per = (e.id && scores[e.id]) || {}
      children.push(new Paragraph({ spacing: { before: 200, after: 60 }, children: [new TextRun({ text: "TEACHER'S EVALUATION", bold: true, size: 18, color: '0F5E54' })] }))
      const head = (t: string) => new TableCell({ borders: cellBorders, shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'E6F2EF' }, children: [new Paragraph({ children: [new TextRun({ text: t, bold: true, size: 18 })] })] })
      const cell = (t: string, b = false) => new TableCell({ borders: cellBorders, children: [new Paragraph({ children: [new TextRun({ text: t, bold: b, size: 20 })] })] })
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ children: [head('Criterion'), head('Score')] }),
          ...RUBRIC_CATEGORIES.map(cat => new TableRow({ children: [cell(cat.name), cell(per[cat.name] !== undefined ? `${per[cat.name]} / ${cat.max}` : `— / ${cat.max}`)] })),
          new TableRow({ children: [cell('TOTAL', true), cell(`${e.rubric_score} / 100`, true)] }),
        ],
      }))
      if (e.teacher_feedback?.trim()) children.push(new Paragraph({ spacing: { before: 80 }, children: [new TextRun({ text: `Feedback: ${e.teacher_feedback.trim()}`, italics: true, size: 20 })] }))
    }

    const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
    const sig = (label: string) => new TableCell({
      width: { size: 45, type: WidthType.PERCENTAGE },
      borders: { top: { style: BorderStyle.SINGLE, size: 6, color: '1A1F29' }, bottom: none, left: none, right: none },
      children: [new Paragraph({ children: [new TextRun({ text: label, size: 16, color: '5F6B76' })] })],
    })
    const gapCell = new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, borders: { top: none, bottom: none, left: none, right: none }, children: [new Paragraph('')] })
    children.push(
      new Paragraph({ spacing: { before: 600 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
        rows: [new TableRow({ children: [sig('Signature of Student / Date Submitted'), gapCell, sig('Signature of Supervisor (Partner Institution)')] })],
      }),
    )
  }
  if (!sorted.length) children.push(new Paragraph('Wala pang diary entry.'))

  const doc = new Document({
    creator: 'Work Immersion App',
    title: `Work Immersion Diary - ${owner.name}`,
    styles: { default: { document: { run: { font: 'Arial', size: 22 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } }, children }],
  })
  return Packer.toBlob(doc)
}
