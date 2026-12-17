import type { PDFFont } from 'pdf-lib'

/** Ang standard PDF fonts ay WinAnsi lang: palitan ang mga character na hindi kaya (emoji, atbp.). */
const WINANSI_EXTRA = new Set('–—‘’‚“”„•…€™‰ŠšŽžŒœŸƒˆ˜†‡'.split(''))
export function pdfSafe(text: string | null | undefined): string {
  if (!text) return ''
  return Array.from(text.replace(/\r\n?/g, '\n').replace(/\t/g, '    '))
    .map(ch => {
      const c = ch.codePointAt(0)!
      if (ch === '\n') return ch
      if (c >= 0x20 && c <= 0x7e) return ch
      if (c >= 0xa0 && c <= 0xff) return ch
      if (WINANSI_EXTRA.has(ch)) return ch
      if (c === 0x2010 || c === 0x2011) return '-'
      return ''
    })
    .join('')
}

/** Hinahati ang text sa mga linya na kasya sa lapad. */
export function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const out: string[] = []
  for (const para of pdfSafe(text).split('\n')) {
    if (!para.trim()) { out.push(''); continue }
    let line = ''
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(test, size) <= maxWidth) { line = test; continue }
      if (line) out.push(line)
      // napakahabang salita: hatiin
      let w = word
      while (font.widthOfTextAtSize(w, size) > maxWidth && w.length > 1) {
        let i = w.length
        while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > maxWidth) i--
        out.push(w.slice(0, i))
        w = w.slice(i)
      }
      line = w
    }
    out.push(line)
  }
  return out
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const pdfBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: 'application/pdf' })

/** Kinukuha ang bytes ng larawan at sinisiguradong JPEG/PNG (para sa PDF at Word). */
export async function imageForDoc(url: string): Promise<{ bytes: Uint8Array; type: 'jpg' | 'png'; width: number; height: number } | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const blob = await res.blob()
    const bitmap = await createImageBitmap(blob)
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const jpg = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.82))
    if (!jpg) return null
    return { bytes: new Uint8Array(await jpg.arrayBuffer()), type: 'jpg', width: canvas.width, height: canvas.height }
  } catch {
    return null
  }
}
