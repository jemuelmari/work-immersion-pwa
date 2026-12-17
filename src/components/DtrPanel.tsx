import { ReactNode, useEffect, useMemo, useState } from 'react'
import { Download, FileDown, AlertTriangle, CalendarClock } from 'lucide-react'
import { AttendanceRow, DtrDay, formTime, groupByMonth, minutesToHM } from '../lib/dtr'
import { AppSettings, officialHoursShort } from '../lib/settings'
import { downloadBlob, pdfBlob } from '../lib/pdfUtil'
import { safeFilePart } from '../lib/files'
import { Banner, Card, Empty, Field, ProgressBar, Spinner, Stat } from './ui'

const IN_CHARGE_KEY = 'wi_dtr_incharge'

/** Buod ng DTR bawat buwan + download sa CS Form 48. Ginagamit ng estudyante at ng teacher. */
export default function DtrPanel({ records, settings, name, fileBase, dayActions, defaultInCharge = '' }: {
  records: (AttendanceRow & { id?: string; time_in_photo?: string | null; time_out_photo?: string | null })[]
  settings: AppSettings
  name: string
  fileBase: string
  dayActions?: (rec: AttendanceRow & { id?: string; time_in_photo?: string | null; time_out_photo?: string | null }) => ReactNode
  defaultInCharge?: string
}) {
  const months = useMemo(() => groupByMonth(records, settings), [records, settings])
  const [monthIdx, setMonthIdx] = useState(Math.max(0, months.length - 1))
  const [inCharge, setInCharge] = useState(() => { try { return localStorage.getItem(IN_CHARGE_KEY) || defaultInCharge } catch { return defaultInCharge } })
  const [withBack, setWithBack] = useState(false)
  const [busy, setBusy] = useState<'one' | 'all' | null>(null)

  useEffect(() => { setMonthIdx(Math.max(0, months.length - 1)) }, [months.length])
  useEffect(() => { try { localStorage.setItem(IN_CHARGE_KEY, inCharge) } catch { /* ok */ } }, [inCharge])

  const totalMin = months.reduce((t, m) => t + m.totalWorkedMin, 0)
  const totalHrs = totalMin / 60
  const month = months[monthIdx]

  const download = async (which: 'one' | 'all') => {
    if (!months.length) return
    setBusy(which)
    try {
      const list = which === 'one' ? [month] : months
      const { buildDtrPdf } = await import('../lib/dtrPdf')
      const bytes = await buildDtrPdf(list, { name, inCharge: inCharge.trim() }, settings, withBack)
      const tag = which === 'one' ? `${month.year}-${String(month.month).padStart(2, '0')}` : 'All_Months'
      downloadBlob(pdfBlob(bytes), `DTR_CSForm48_${fileBase}_${tag}.pdf`)
    } catch (err: any) {
      alert('Hindi nagawa ang DTR: ' + (err?.message || err))
    } finally {
      setBusy(null)
    }
  }

  if (!records.length) {
    return <Card><Empty icon={<CalendarClock size={22} />} title="Wala pang attendance">Lalabas dito ang DTR kapag nakapag-time in na.</Empty></Card>
  }

  const recById = new Map(records.map(r => [r.date, r]))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Stat tone="primary" label="Kabuuang oras" value={`${totalHrs.toFixed(1)} hrs`} sub={`sa ${settings.required_hours} na kailangan`} />
        <Stat label="Araw na pumasok" value={months.reduce((t, m) => t + m.daysPresent, 0)} sub={`${months.length} buwan`} />
      </div>
      <ProgressBar value={(totalHrs / settings.required_hours) * 100} tone={totalHrs >= settings.required_hours ? 'done' : 'primary'} />

      {/* Pagpili ng buwan */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
        {months.map((m, i) => (
          <button key={m.label} onClick={() => setMonthIdx(i)} className={`shrink-0 rounded-full px-4 min-h-[38px] text-sm font-semibold border ${i === monthIdx ? 'bg-ink text-white border-ink' : 'bg-white text-ink-soft border-line'}`}>{m.label}</button>
        ))}
      </div>

      {month && (
        <Card padded={false}>
          <div className="px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-ink">{month.label}</p>
              <p className="text-xs text-ink-mute">{month.daysPresent} araw • {minutesToHM(month.totalWorkedMin)} rendered • undertime {minutesToHM(month.totalUndertimeMin)}</p>
            </div>
          </div>
          <div className="table-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wide text-ink-mute bg-paper/60">
                  <th className="text-left font-semibold px-3 py-2">Day</th>
                  <th className="font-semibold px-1.5 py-2">A.M.<span className="block normal-case font-normal">in / out</span></th>
                  <th className="font-semibold px-1.5 py-2">P.M.<span className="block normal-case font-normal">in / out</span></th>
                  <th className="text-right font-semibold px-3 py-2">Hrs</th>
                  {dayActions && <th className="px-2 py-2" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {month.days.map((d: DtrDay) => {
                  const wd = new Date(d.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' })
                  return (
                    <tr key={d.date} className="align-top">
                      <td className="pl-3 pr-1 py-2.5 whitespace-nowrap">
                        <span className="font-bold text-ink">{d.day}</span> <span className="text-xs text-ink-mute">{wd}</span>
                        {d.incomplete && <span className="flex text-[10px] font-semibold text-amber-700 items-center gap-0.5"><AlertTriangle size={10} /> kulang</span>}
                      </td>
                      {[[d.amIn, d.amOut], [d.pmIn, d.pmOut]].map(([i, o], k) => (
                        <td key={k} className="px-1.5 py-2.5 text-center tabular-nums text-ink-soft leading-tight">
                          <span className="block">{formTime(i) || '—'}</span>
                          <span className="block text-ink-mute">{formTime(o) || '—'}</span>
                        </td>
                      ))}
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <span className="font-bold text-ink tabular-nums">{(d.workedMin / 60).toFixed(1)}</span>
                        {d.undertimeMin > 0 && <span className="block text-[10px] text-red-600 font-semibold">UT {d.undertimeMin}m</span>}
                      </td>
                      {dayActions && <td className="px-2 py-2 text-right">{dayActions(recById.get(d.date)!)}</td>}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <FileDown size={20} className="text-primary" />
          <p className="font-bold text-ink">I-download ang DTR (CS Form 48)</p>
        </div>
        <p className="text-sm text-ink-soft">Nakalagay na sa opisyal na form ang bawat time in/out ayon sa petsa. Official hours: <b>{officialHoursShort(settings)}</b>. Ang undertime ay binibilang mula sa mga oras na ito.</p>
        <Field label="Pangalan ng In-Charge (supervisor sa venue)" hint="Optional. Kapag blangko, isusulat na lang ng supervisor.">
          <input value={inCharge} onChange={e => setInCharge(e.target.value)} className="input" placeholder="Hal. MARIA L. SANTOS" />
        </Field>
        <label className="flex items-center gap-3 text-sm text-ink-soft">
          <input type="checkbox" checked={withBack} onChange={e => setWithBack(e.target.checked)} className="w-5 h-5 accent-[#0F5E54]" />
          Isama ang Instructions sa likod (para sa back-to-back na print)
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button onClick={() => download('one')} disabled={!!busy} className="btn-primary min-h-[50px]">{busy === 'one' ? <Spinner /> : <Download size={18} />} {month ? month.label : 'Buwang ito'}</button>
          <button onClick={() => download('all')} disabled={!!busy} className="btn-secondary min-h-[50px]">{busy === 'all' ? <Spinner /> : <Download size={18} />} Lahat ng buwan ({months.length})</button>
        </div>
        <Banner tone="info">I-print sa <b>long bond paper (8.5 × 13)</b>, "Actual size". Dalawang kopya bawat pahina gaya ng orihinal na form.</Banner>
      </Card>
    </div>
  )
}

export const dtrFileBase = (last?: string | null, first?: string | null) => `${safeFilePart(last)}_${safeFilePart(first)}`
