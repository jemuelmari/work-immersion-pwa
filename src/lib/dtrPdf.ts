import { PDFDocument, StandardFonts, rgb, PDFPage, PDFFont } from 'pdf-lib'
import { AppSettings, officialHoursShort } from './settings'
import { pdfSafe } from './pdfUtil'
import { DtrMonth, formTime, minutesToHM } from './dtr'

// ---------------------------------------------------------------------
// Pagpuno ng CS Form 48 (mga sukat ay galing mismo sa template, sa points)
// ---------------------------------------------------------------------
const PAGE_H = 936
const COPY_OFFSET = 305.7
const COLS = {
  amIn: [50, 88], amOut: [88, 126], pmIn: [130, 167], pmOut: [167, 205], utH: [209, 245], utM: [245, 281],
} as const
const ROW1_BASELINE = 208.6   // mula sa itaas, araw 1
const ROW_PITCH = 14.4

function centerText(page: PDFPage, font: PDFFont, text: string, size: number, x0: number, x1: number, yTop: number) {
  const t = pdfSafe(text)
  if (!t) return
  let sz = size
  while (sz > 5 && font.widthOfTextAtSize(t, sz) > x1 - x0 - 2) sz -= 0.5
  const w = font.widthOfTextAtSize(t, sz)
  page.drawText(t, { x: x0 + (x1 - x0 - w) / 2, y: PAGE_H - yTop, size: sz, font, color: rgb(0, 0, 0.35) })
}

function leftText(page: PDFPage, font: PDFFont, text: string, size: number, x: number, maxW: number, yTop: number) {
  const t = pdfSafe(text)
  if (!t) return
  let sz = size
  while (sz > 5 && font.widthOfTextAtSize(t, sz) > maxW) sz -= 0.5
  page.drawText(t, { x, y: PAGE_H - yTop, size: sz, font, color: rgb(0, 0, 0.35) })
}

export interface DtrPerson {
  name: string        // hal. "JUAN D. DELA CRUZ"
  inCharge?: string   // pangalan ng supervisor / in-charge
}

function fillCopy(page: PDFPage, font: PDFFont, bold: PDFFont, dx: number, m: DtrMonth, person: DtrPerson, s: AppSettings) {
  const X = (x: number) => x + dx
  // Pangalan (nasa itaas ng "(Name)")
  centerText(page, bold, person.name.toUpperCase(), 10.5, X(30), X(281), 74)
  // Buwan at taon
  const monthName = new Date(m.year, m.month - 1, 1).toLocaleDateString('en-US', { month: 'long' })
  centerText(page, font, monthName, 9.5, X(103), X(212), 102.5)
  leftText(page, font, String(m.year).slice(2), 9.5, X(228), 30, 102.5)
  // Official hours
  leftText(page, font, officialHoursShort(s), 8, X(232), 48, 116.5)
  leftText(page, font, s.saturdays || '—', 8, X(217), 60, 131)

  for (const d of m.days) {
    const y = ROW1_BASELINE + (d.day - 1) * ROW_PITCH
    centerText(page, font, formTime(d.amIn), 8, X(COLS.amIn[0]), X(COLS.amIn[1]), y)
    centerText(page, font, formTime(d.amOut), 8, X(COLS.amOut[0]), X(COLS.amOut[1]), y)
    centerText(page, font, formTime(d.pmIn), 8, X(COLS.pmIn[0]), X(COLS.pmIn[1]), y)
    centerText(page, font, formTime(d.pmOut), 8, X(COLS.pmOut[0]), X(COLS.pmOut[1]), y)
    if (d.undertimeMin > 0) {
      const h = Math.floor(d.undertimeMin / 60), mm = d.undertimeMin % 60
      centerText(page, font, h ? String(h) : '', 8, X(COLS.utH[0]), X(COLS.utH[1]), y)
      centerText(page, font, mm ? String(mm) : '', 8, X(COLS.utM[0]), X(COLS.utM[1]), y)
    }
  }

  // TOTAL: oras na nai-render sa A.M./P.M. na bahagi, undertime sa dulo
  const tY = 658.5
  centerText(page, bold, `Rendered: ${minutesToHM(m.totalWorkedMin)} (${m.daysPresent} day${m.daysPresent === 1 ? '' : 's'})`, 7.5, X(88), X(205), tY)
  const uh = Math.floor(m.totalUndertimeMin / 60), um = m.totalUndertimeMin % 60
  centerText(page, bold, String(uh), 8, X(COLS.utH[0]), X(COLS.utH[1]), tY)
  centerText(page, bold, String(um), 8, X(COLS.utM[0]), X(COLS.utM[1]), tY)

  // Pirma ng estudyante (printed name sa itaas ng linya) at In-Charge
  centerText(page, font, person.name.toUpperCase(), 8.5, X(88), X(281), 716)
  if (person.inCharge) centerText(page, font, person.inCharge.toUpperCase(), 8.5, X(88), X(281), 757)
}

let templateCache: ArrayBuffer | null = null
async function loadTemplate() {
  if (templateCache) return templateCache
  const res = await fetch('/templates/CS_Form_48.pdf')
  if (!res.ok) throw new Error('Hindi ma-load ang CS Form 48 template. Kailangan ng internet sa unang beses.')
  templateCache = await res.arrayBuffer()
  return templateCache
}

/** Gumagawa ng PDF: isang pahina bawat buwan (dalawang kopya bawat pahina). May instructions sa likod kapag includeBack. */
export async function buildDtrPdf(months: DtrMonth[], person: DtrPerson, s: AppSettings, includeBack = false): Promise<Uint8Array> {
  const tpl = await PDFDocument.load(await loadTemplate())
  const out = await PDFDocument.create()
  const font = await out.embedFont(StandardFonts.Helvetica)
  const bold = await out.embedFont(StandardFonts.HelveticaBold)
  out.setTitle(`DTR - ${person.name}`)
  for (const m of months) {
    const [front] = await out.copyPages(tpl, [0])
    out.addPage(front)
    fillCopy(front, font, bold, 0, m, person, s)
    fillCopy(front, font, bold, COPY_OFFSET, m, person, s)
    if (includeBack && tpl.getPageCount() > 1) {
      const [back] = await out.copyPages(tpl, [1])
      out.addPage(back)
    }
  }
  return out.save()
}

