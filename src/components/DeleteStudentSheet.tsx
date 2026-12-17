import { useState, useEffect } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteStudent } from '../lib/teacher'
import { Banner, Field, Sheet, Spinner } from './ui'

export interface DeletableStudent { lrn: string; first_name: string; last_name: string; middle_name?: string | null; section?: string; status?: string }

export default function DeleteStudentSheet({ student, onClose, onDeleted }: { student: DeletableStudent | null; onClose: () => void; onDeleted: (lrn: string) => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => setText(''), [student?.lrn])
  if (!student) return null

  const run = async () => {
    if (text.trim() !== student.lrn) return
    setBusy(true)
    try {
      await deleteStudent(student.lrn)
      alert(`Nabura na si ${student.last_name}, ${student.first_name} (${student.lrn}).`)
      onDeleted(student.lrn)
      onClose()
    } catch (err: any) {
      alert('Error: ' + err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} title="Burahin ang estudyante" size="sm" z={90}
      footer={<>
        <button onClick={onClose} disabled={busy} className="btn-ghost">Cancel</button>
        <button onClick={run} disabled={busy || text.trim() !== student.lrn} className="btn-danger">{busy ? <Spinner /> : <Trash2 size={16} />} Burahin</button>
      </>}>
      <div className="space-y-4">
        <div className="rounded-xl bg-paper p-3 text-sm">
          <p className="font-bold text-ink">{student.last_name}, {student.first_name} {student.middle_name ? student.middle_name.charAt(0) + '.' : ''}</p>
          <p className="text-ink-soft">LRN <span className="font-mono font-semibold">{student.lrn}</span>{student.section ? ` • ${student.section}` : ''}{student.status ? ` • ${student.status}` : ''}</p>
        </div>
        <Banner tone="error"><b>Hindi na ito maibabalik.</b> Mabubura ang account at lahat ng attendance, litrato, diary, grades at requirements ng LRN na ito.</Banner>
        <Field label="I-type ang LRN para kumpirmahin">
          <input inputMode="numeric" value={text} onChange={e => setText(e.target.value)} className="input font-mono" placeholder={student.lrn} />
        </Field>
      </div>
    </Sheet>
  )
}
