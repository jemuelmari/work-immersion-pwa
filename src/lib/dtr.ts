import { AppSettings } from './settings'

/**
 * DTR gamit ang opisyal na Civil Service Form No. 48 (public/templates/CS_Form_48.pdf).
 * Ang bawat buwan ay isang pahina, may dalawang kopya (kaliwa at kanan) gaya ng orihinal na form.
 */

export interface AttendanceRow {
  date: string                 // YYYY-MM-DD
  morning_in?: string | null   // HH:MM:SS
  morning_out?: string | null
  afternoon_in?: string | null
  afternoon_out?: string | null
}

export interface DtrDay {
  day: number
  date: string
  amIn: string | null
  amOut: string | null
  pmIn: string | null
  pmOut: string | null
  workedMin: number
  undertimeMin: number
  incomplete: boolean
}

export interface DtrMonth {
  year: number
  month: number                // 1-12
  label: string                // "December 2026"
  days: DtrDay[]               // mga araw na may record lang
  totalWorkedMin: number
  totalUndertimeMin: number
  daysPresent: number
}

const toMin = (t: string | null | undefined) => {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null
}

/** "13:05:22" → "1:05" (walang AM/PM; nasa column header na ng form) */
export const formTime = (t: string | null | undefined) => {
  const v = toMin(t)
  if (v === null) return ''
  const h = Math.floor(v / 60), m = v % 60
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`
}

export const monthKey = (date: string) => date.slice(0, 7) // "2026-12"
export const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export const minutesToHM = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`

/** Kinukuwenta ang oras at undertime ng isang araw batay sa official hours. */
export function computeDay(rec: AttendanceRow, s: AppSettings): DtrDay {
  const amIn = toMin(rec.morning_in), amOut = toMin(rec.morning_out)
  const pmIn = toMin(rec.afternoon_in), pmOut = toMin(rec.afternoon_out)
  const oAmIn = toMin(s.am_in)!, oAmOut = toMin(s.am_out)!, oPmIn = toMin(s.pm_in)!, oPmOut = toMin(s.pm_out)!

  let worked = 0
  let under = 0
  let incomplete = false
  const block = (i: number | null, o: number | null, oi: number, oo: number) => {
    if (i !== null && o !== null && o > i) {
      worked += o - i
      under += Math.max(0, i - oi) + Math.max(0, oo - o)  // late + umalis nang maaga
    } else {
      if (i !== null || o !== null) incomplete = true
      under += Math.max(0, oo - oi)                       // walang buong record sa bahaging ito
    }
  }
  block(amIn, amOut, oAmIn, oAmOut)
  block(pmIn, pmOut, oPmIn, oPmOut)

  return {
    day: Number(rec.date.slice(8, 10)),
    date: rec.date,
    amIn: rec.morning_in ?? null,
    amOut: rec.morning_out ?? null,
    pmIn: rec.afternoon_in ?? null,
    pmOut: rec.afternoon_out ?? null,
    workedMin: worked,
    undertimeMin: under,
    incomplete,
  }
}

/** Pinagpapangkat ang attendance ayon sa buwan (pinakaluma muna). */
export function groupByMonth(records: AttendanceRow[], s: AppSettings): DtrMonth[] {
  const map = new Map<string, DtrDay[]>()
  for (const r of records) {
    if (!r.date) continue
    const k = monthKey(r.date)
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(computeDay(r, s))
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, days]) => {
      days.sort((a, b) => a.day - b.day)
      const [y, m] = k.split('-').map(Number)
      return {
        year: y, month: m, label: monthLabel(k), days,
        totalWorkedMin: days.reduce((t, d) => t + d.workedMin, 0),
        totalUndertimeMin: days.reduce((t, d) => t + d.undertimeMin, 0),
        daysPresent: days.filter(d => d.workedMin > 0).length,
      }
    })
}

/** "Dela Cruz", "Juan", "Santos" → "JUAN S. DELA CRUZ" */
export const dtrName = (first?: string | null, middle?: string | null, last?: string | null) =>
  [first, middle ? `${middle.trim().charAt(0)}.` : '', last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
