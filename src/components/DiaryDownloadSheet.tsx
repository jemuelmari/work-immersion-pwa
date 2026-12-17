import { useState } from 'react'
import { FileText, FileType2, Download } from 'lucide-react'
import type { CriterionScores, DiaryEntry, DiaryOwner } from '../lib/diary'
import { downloadBlob, pdfBlob } from '../lib/pdfUtil'
import { Segmented, Sheet, Spinner } from './ui'

export default function DiaryDownloadSheet({ open, onClose, entries, currentDay, owner, scores, fileBase }: {
  open: boolean; onClose: () => void; entries: DiaryEntry[]; currentDay: number | null; owner: DiaryOwner; scores: CriterionScores; fileBase: string
}) {
  const [scope, setScope] = useState<'all' | 'day'>('all')
  const [busy, setBusy] = useState<'pdf' | 'docx' | null>(null)
  const list = scope === 'day' && currentDay ? entries.filter(e => e.day_number === currentDay) : entries
  const tag = scope === 'day' && currentDay ? `Day${currentDay}` : 'All_Days'

  const run = async (kind: 'pdf' | 'docx') => {
    setBusy(kind)
    try {
      const { buildDiaryPdf, buildDiaryDocx } = await import('../lib/diaryExport')
      if (kind === 'pdf') downloadBlob(pdfBlob(await buildDiaryPdf(list, owner, scores)), `Diary_${fileBase}_${tag}.pdf`)
      else downloadBlob(await buildDiaryDocx(list, owner, scores), `Diary_${fileBase}_${tag}.docx`)
    } catch (err: any) {
      alert('Hindi nagawa ang file: ' + (err?.message || err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="I-download ang diary" subtitle="Kasama ang mga litrato, caption at grade (kung mayroon)." size="sm">
      <div className="space-y-4">
        <Segmented value={scope} onChange={setScope} options={[
          { value: 'all', label: `Lahat (${entries.length})` },
          { value: 'day', label: currentDay ? `Day ${currentDay} lang` : 'Isang araw' },
        ]} />
        {scope === 'day' && !currentDay && <p className="text-sm text-amber-700">Pumili muna ng araw na may laman.</p>}
        <div className="grid gap-2">
          <button onClick={() => run('pdf')} disabled={!!busy || !list.length} className="btn-primary min-h-[56px] justify-start px-4">
            {busy === 'pdf' ? <Spinner /> : <FileText size={20} />}
            <span className="flex-1 text-left"><span className="block">PDF</span><span className="block text-xs font-normal text-white/75">Para i-print o i-submit</span></span>
            <Download size={18} />
          </button>
          <button onClick={() => run('docx')} disabled={!!busy || !list.length} className="btn-secondary min-h-[56px] justify-start px-4">
            {busy === 'docx' ? <Spinner /> : <FileType2 size={20} className="text-primary" />}
            <span className="flex-1 text-left"><span className="block">Word (.docx)</span><span className="block text-xs font-normal text-ink-mute">Puwede pang i-edit</span></span>
            <Download size={18} />
          </button>
        </div>
        <p className="text-xs text-ink-mute">May linya sa dulo ng bawat araw para sa pirma mo at ng supervisor.</p>
      </div>
    </Sheet>
  )
}
