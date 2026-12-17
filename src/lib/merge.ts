import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { orderByChecklist, requirementLabel } from './constants'
import { getFileUrl } from './files'
import { pdfSafe, wrapText } from './pdfUtil'

export interface MergeItem { title: string; bytes?: Uint8Array | ArrayBuffer | null; storagePath?: string | null }

export interface MergeOwner { name: string; lrn: string; section?: string; venue?: string; schoolName: string; schoolYear: string }

/** Inaayos ang mga requirement ayon sa pagkakasunod-sunod ng checklist. */
export const orderRequirements = orderByChecklist

export const requirementItems = (rows: { requirement_name: string; file_url: string | null }[]): MergeItem[] =>
  orderRequirements(rows).map(r => ({ title: requirementLabel(r.requirement_name), storagePath: r.file_url }))

/**
 * Pinagsasama ang lahat sa iisang PDF: cover page na may listahan, tapos bawat file.
 * Kapag may file na hindi mabuksan (sira o naka-password), may kapalit na pahina na nagsasabi nito.
 */
export async function mergeToPdf(items: MergeItem[], owner: MergeOwner, heading: string, onProgress?: (done: number, total: number) => void): Promise<{ bytes: Uint8Array; failed: string[] }> {
  const out = await PDFDocument.create()
  out.setTitle(`${heading} - ${owner.name}`)
  const font = await out.embedFont(StandardFonts.Helvetica)
  const bold = await out.embedFont(StandardFonts.HelveticaBold)
  const W = 595.28, H = 841.89, M = 56
  const ACCENT = rgb(0.06, 0.37, 0.33)

  const cover = out.addPage([W, H])
  const failed: string[] = []
  const startPages: number[] = []

  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    onProgress?.(i, items.length)
    startPages.push(out.getPageCount() + 1)
    try {
      let bytes = it.bytes ?? null
      if (!bytes && it.storagePath) {
        const url = await getFileUrl('requirements_files', it.storagePath)
        if (!url) throw new Error('walang link')
        const res = await fetch(url)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        bytes = await res.arrayBuffer()
      }
      if (!bytes) throw new Error('walang file')
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
      const pages = await out.copyPages(src, src.getPageIndices())
      pages.forEach(p => out.addPage(p))
    } catch (err: any) {
      failed.push(it.title)
      const p = out.addPage([W, H])
      p.drawText(pdfSafe(it.title), { x: M, y: H - 120, size: 16, font: bold })
      let y = H - 150
      for (const line of wrapText(`Hindi naisama ang file na ito sa merged PDF (${err?.message || 'error'}). Buksan o i-download ito nang hiwalay sa app.`, font, 11, W - 2 * M)) {
        p.drawText(line, { x: M, y, size: 11, font, color: rgb(0.6, 0.1, 0.1) })
        y -= 16
      }
    }
  }
  onProgress?.(items.length, items.length)

  // Cover page
  let y = H - 90
  cover.drawText(pdfSafe(owner.schoolName.toUpperCase()), { x: M, y, size: 10, font: bold, color: rgb(0.38, 0.42, 0.48) })
  y -= 34
  cover.drawText(pdfSafe(heading.toUpperCase()), { x: M, y, size: 22, font: bold, color: ACCENT })
  y -= 22
  cover.drawText(`Work Immersion  |  School Year ${pdfSafe(owner.schoolYear)}`, { x: M, y, size: 11, font, color: rgb(0.38, 0.42, 0.48) })
  y -= 46
  const info: [string, string][] = [['Name', owner.name], ['LRN', owner.lrn], ['Grade & Section', owner.section || ''], ['Work Immersion Venue', owner.venue || '']]
  for (const [k, v] of info) {
    cover.drawText(k, { x: M, y, size: 10, font, color: rgb(0.38, 0.42, 0.48) })
    cover.drawText(pdfSafe(v) || '—', { x: M + 150, y, size: 11.5, font: bold })
    y -= 22
  }
  y -= 20
  cover.drawText('CONTENTS', { x: M, y, size: 10, font: bold, color: ACCENT })
  y -= 8
  cover.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: ACCENT })
  y -= 20
  items.forEach((it, i) => {
    if (y < 80) return
    const label = pdfSafe(`${i + 1}. ${it.title}`) + (failed.includes(it.title) ? '  (hindi naisama)' : '')
    cover.drawText(label, { x: M, y, size: 11, font })
    const pg = `p. ${startPages[i]}`
    cover.drawText(pg, { x: W - M - font.widthOfTextAtSize(pg, 11), y, size: 11, font, color: rgb(0.38, 0.42, 0.48) })
    y -= 19
  })
  const gen = `Generated ${new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}`
  cover.drawText(gen, { x: M, y: 50, size: 8.5, font, color: rgb(0.55, 0.58, 0.62) })

  return { bytes: await out.save(), failed }
}
