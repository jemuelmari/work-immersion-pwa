import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { Search, Save, User, ChevronRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { TOTAL_DAYS } from '../lib/constants'
import { Card, Empty, Loading, Screen, Sheet, Spinner } from '../components/ui'

interface Student { lrn: string; first_name: string; last_name: string; section: string }

/** Daily performance score (0–100) bawat araw, hiwalay sa grade ng diary. */
export default function TeacherScores() {
  const { user } = useAuth()
  const [students, setStudents] = useState<Student[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Student | null>(null)
  const [scores, setScores] = useState<Record<number, string>>({})
  const [savedDays, setSavedDays] = useState<number[]>([])
  const [saving, setSaving] = useState(false)
  const [loadingScores, setLoadingScores] = useState(false)

  useEffect(() => {
    supabase.from('students').select('lrn, first_name, last_name, section').eq('status', 'Approved').order('last_name')
      .then(({ data }) => { setStudents(data ?? []); setLoading(false) })
  }, [])

  const select = async (s: Student) => {
    setSelected(s)
    setScores({})
    setSavedDays([])
    setLoadingScores(true)
    const { data, error } = await supabase.from('scores').select('day_number, score').eq('lrn', s.lrn)
    setLoadingScores(false)
    if (error) { alert('Hindi ma-load ang scores: ' + error.message); return }
    const m: Record<number, string> = {}
    data?.forEach(x => { if (x.score !== null) m[x.day_number] = String(x.score) })
    setScores(m)
    setSavedDays(data?.map(x => x.day_number) ?? [])
  }

  const save = async () => {
    if (!selected) return
    const rows: { lrn: string; day_number: number; score: number; criteria: object }[] = []
    const toDelete: number[] = []
    for (let day = 1; day <= TOTAL_DAYS; day++) {
      const raw = (scores[day] ?? '').trim()
      if (raw === '') { if (savedDays.includes(day)) toDelete.push(day); continue }
      const n = Number(raw)
      if (!Number.isFinite(n) || n < 0 || n > 100) { alert(`Day ${day}: 0 hanggang 100 lang.`); return }
      rows.push({ lrn: selected.lrn, day_number: day, score: n, criteria: { submittedBy: user?.name } })
    }
    setSaving(true)
    try {
      if (rows.length) { const { error } = await supabase.from('scores').upsert(rows, { onConflict: 'lrn,day_number' }); if (error) throw error }
      if (toDelete.length) { const { error } = await supabase.from('scores').delete().eq('lrn', selected.lrn).in('day_number', toDelete); if (error) throw error }
      setSavedDays(rows.map(r => r.day_number))
      setSelected(null)
    } catch (err: any) { alert('Hindi na-save: ' + err.message) } finally { setSaving(false) }
  }

  const filtered = students.filter(s => `${s.last_name} ${s.first_name} ${s.lrn}`.toLowerCase().includes(search.toLowerCase()))
  const filledCount = Object.values(scores).filter(v => v.trim() !== '').length
  const avg = filledCount ? Object.values(scores).filter(v => v.trim() !== '').reduce((t, v) => t + Number(v), 0) / filledCount : null

  return (
    <Screen title="Daily Scores" subtitle="Performance score bawat araw (0–100)" wide>
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" size={18} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hanapin ang estudyante" className="input pl-10" />
      </div>
      {loading ? <Loading /> : filtered.length === 0 ? <Card><Empty icon={<User size={22} />} title="Walang estudyante" /></Card> : (
        <Card padded={false} className="divide-y divide-line overflow-hidden md:grid md:grid-cols-2 md:divide-y-0 md:gap-px md:bg-line">
          {filtered.map(s => (
            <button key={s.lrn} onClick={() => select(s)} className="w-full bg-white text-left px-4 py-3 flex items-center gap-3 hover:bg-paper">
              <span className="w-9 h-9 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center text-xs font-bold">{s.first_name.charAt(0)}{s.last_name.charAt(0)}</span>
              <span className="flex-1 min-w-0"><span className="block font-semibold text-ink truncate">{s.last_name}, {s.first_name}</span><span className="block text-xs text-ink-mute">{s.section} • {s.lrn}</span></span>
              <ChevronRight size={18} className="text-ink-mute" />
            </button>
          ))}
        </Card>
      )}

      <Sheet open={!!selected} onClose={() => setSelected(null)} title={selected ? `${selected.last_name}, ${selected.first_name}` : ''}
        subtitle={avg !== null ? `${filledCount} araw • average ${avg.toFixed(1)}` : selected?.section} size="lg"
        footer={<><button onClick={() => setSelected(null)} className="btn-ghost">Cancel</button><button onClick={save} disabled={saving || loadingScores} className="btn-primary">{saving ? <Spinner /> : <Save size={16} />} I-save</button></>}>
        {loadingScores ? <Loading /> : (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {Array.from({ length: TOTAL_DAYS }, (_, i) => i + 1).map(day => (
              <label key={day} className="rounded-xl border border-line p-2 focus-within:border-primary">
                <span className="block text-[11px] font-semibold text-ink-mute mb-1">Day {day}</span>
                <input type="number" inputMode="numeric" min={0} max={100} value={scores[day] ?? ''} onChange={e => setScores({ ...scores, [day]: e.target.value })} className="w-full text-lg font-bold text-primary outline-none bg-transparent" placeholder="—" />
              </label>
            ))}
          </div>
        )}
      </Sheet>
    </Screen>
  )
}
