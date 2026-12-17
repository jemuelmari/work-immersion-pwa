import { useEffect, useMemo, useState } from 'react'
import { Eye, EyeOff, RefreshCw, ChevronRight, ChevronLeft, Save, RotateCcw, Download, FileType2, CheckCircle2, Clock, Circle, Search } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { SECTIONS } from '../lib/constants'
import { MODULES, ModuleDef, manualMax, moduleMax } from '../lib/modules'
import { teacherFetchModule, teacherSaveManual, teacherSetReleased, teacherReopen, teacherRegrade, AnswerRow, ResultRow } from '../lib/moduleApi'
import { cachedSettings, loadSettings } from '../lib/settings'
import { downloadBlob, pdfBlob } from '../lib/pdfUtil'
import { safeFilePart } from '../lib/files'
import { fullName } from '../lib/student'
import ModuleForm from '../components/ModuleForm'
import { Banner, Card, Empty, Field, Loading, Screen, Spinner, Stat } from '../components/ui'

interface Stu { lrn: string; first_name: string; last_name: string; middle_name: string | null; section: string; sex: string }

export default function TeacherModules() {
  const [no, setNo] = useState(1)
  const [students, setStudents] = useState<Stu[]>([])
  const [answers, setAnswers] = useState<AnswerRow[]>([])
  const [results, setResults] = useState<ResultRow[]>([])
  const [key, setKey] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [section, setSection] = useState('All')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [openLrn, setOpenLrn] = useState<string | null>(null)
  const def = MODULES[no - 1]

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [st, m] = await Promise.all([
        supabase.from('students').select('lrn, first_name, last_name, middle_name, section, sex').eq('status', 'Approved').order('last_name'),
        teacherFetchModule(no),
      ])
      setStudents(st.data ?? [])
      setAnswers(m.answers)
      setResults(m.results)
      setKey(m.key)
      if (!Object.keys(m.key).length) setError('Wala pang answer key sa database. I-run ang SQL file na 20261218_modules_autocheck.sql sa Supabase.')
    } catch (e: any) { setError(e.message) }
    setLoading(false)
  }
  useEffect(() => { load() }, [no])

  const rowFor = (lrn: string) => ({ a: answers.find(x => x.lrn === lrn), r: results.find(x => x.lrn === lrn) })
  const filtered = students.filter(s => (section === 'All' || s.section === section) && `${s.last_name} ${s.first_name} ${s.lrn}`.toLowerCase().includes(search.toLowerCase()))
  const submitted = filtered.filter(s => rowFor(s.lrn).a?.status === 'submitted')
  const needsManual = (r?: ResultRow) => !!r && manualMax(def) > 0 && def.sections.some(s => s.points && r.manual_scores?.[s.id] === undefined)
  const toRelease = submitted.filter(s => !rowFor(s.lrn).r?.released)
  const releasedList = submitted.filter(s => rowFor(s.lrn).r?.released)
  const avg = useMemo(() => {
    const rs = submitted.map(s => rowFor(s.lrn).r).filter(Boolean) as ResultRow[]
    return rs.length ? rs.reduce((t, r) => t + r.total, 0) / rs.length : null
  }, [submitted, results])

  const release = async (on: boolean) => {
    const list = on ? toRelease : releasedList
    if (!list.length) return
    if (on) {
      const pending = list.filter(s => needsManual(rowFor(s.lrn).r)).length
      if (!confirm(`I-release ang scores ng ${list.length} estudyante sa Module ${no}?${pending ? `\n\nPaalala: ${pending} ang wala pang score sa essay/activities (bibilangin itong 0).` : ''}\n\nScores lang ang makikita nila, hindi ang tamang sagot.`)) return
    } else if (!confirm(`Itago ulit ang scores ng ${list.length} estudyante?`)) return
    setBusy(on ? 'release' : 'hide')
    try { await teacherSetReleased(no, list.map(s => s.lrn), on); await load() } catch (e: any) { alert('Error: ' + e.message) } finally { setBusy(null) }
  }

  const regrade = async () => {
    setBusy('regrade')
    try { const n = await teacherRegrade(no); await load(); alert(`Na-check ulit ang ${n} na sagutang papel.`) } catch (e: any) { alert('Error: ' + e.message) } finally { setBusy(null) }
  }

  if (openLrn) {
    const idx = submitted.findIndex(s => s.lrn === openLrn)
    const stu = students.find(s => s.lrn === openLrn)!
    return <ResultView def={def} stu={stu} answer={rowFor(openLrn).a} result={rowFor(openLrn).r} answerKey={key}
      onBack={() => { setOpenLrn(null); load() }}
      onPrev={idx > 0 ? () => setOpenLrn(submitted[idx - 1].lrn) : undefined}
      onNext={idx >= 0 && idx < submitted.length - 1 ? () => setOpenLrn(submitted[idx + 1].lrn) : undefined}
      onChanged={load} />
  }

  return (
    <Screen title="Modules" subtitle="Auto-check ng Pre-Immersion Modules" wide
      right={<button onClick={regrade} disabled={!!busy} className="btn-ghost btn-sm" title="I-check ulit lahat">{busy === 'regrade' ? <Spinner size={14} /> : <RefreshCw size={15} />}<span className="hidden sm:inline">I-check ulit</span></button>}>
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
        {MODULES.map(m => (
          <button key={m.no} onClick={() => setNo(m.no)} className={`shrink-0 rounded-full px-4 min-h-[40px] text-sm font-semibold border ${m.no === no ? 'bg-ink text-white border-ink' : 'bg-white text-ink-soft border-line'}`}>Module {m.no}</button>
        ))}
      </div>
      <p className="text-sm text-ink-soft px-1"><b>{def.title}</b> • {moduleMax(def)} puntos ({moduleMax(def) - manualMax(def)} auto-check, {manualMax(def)} ikaw ang magbibigay)</p>
      {error && <Banner tone="warn">{error}</Banner>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat tone="primary" label="Naipasa" value={`${submitted.length}/${filtered.length}`} />
        <Stat label="Na-release" value={releasedList.length} />
        <Stat label="Average" value={avg === null ? '—' : avg.toFixed(1)} sub={`sa ${moduleMax(def)}`} />
        <Stat label="Kulang ang score" value={submitted.filter(s => needsManual(rowFor(s.lrn).r)).length} sub="essay / activities" />
      </div>

      <Card className="space-y-3">
        <p className="text-sm text-ink-soft">Kapag na-release, makikita ng estudyante ang <b>score lang</b>. Hindi nila makikita ang tamang sagot o kung aling item ang mali.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button onClick={() => release(true)} disabled={!!busy || !toRelease.length} className="btn-primary">{busy === 'release' ? <Spinner /> : <Eye size={16} />} I-release ang scores ({toRelease.length})</button>
          <button onClick={() => release(false)} disabled={!!busy || !releasedList.length} className="btn-secondary">{busy === 'hide' ? <Spinner /> : <EyeOff size={16} />} Itago ulit ({releasedList.length})</button>
        </div>
      </Card>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" size={18} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hanapin ang estudyante" className="input pl-10" />
        </div>
        <select value={section} onChange={e => setSection(e.target.value)} className="input w-auto"><option value="All">Lahat</option>{SECTIONS.map(s => <option key={s}>{s}</option>)}</select>
      </div>

      {loading ? <Loading /> : filtered.length === 0 ? <Card><Empty title="Walang estudyante" /></Card> : (
        <Card padded={false} className="divide-y divide-line overflow-hidden">
          {filtered.map(s => {
            const { a, r } = rowFor(s.lrn)
            const sub = a?.status === 'submitted'
            return (
              <button key={s.lrn} disabled={!sub} onClick={() => setOpenLrn(s.lrn)} className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-paper disabled:hover:bg-white">
                {sub ? <CheckCircle2 size={20} className="text-emerald-500 shrink-0" /> : a ? <Clock size={20} className="text-amber-500 shrink-0" /> : <Circle size={20} className="text-line shrink-0" />}
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-ink truncate">{s.last_name}, {s.first_name}</span>
                  <span className="block text-xs text-ink-mute">{s.section} • {sub ? `naipasa ${a?.submitted_at ? new Date(a.submitted_at).toLocaleDateString('en-PH') : ''}` : a ? 'sinasagutan pa' : 'hindi pa nagsisimula'}</span>
                </span>
                {sub && r && (
                  <span className="text-right">
                    <span className="block font-extrabold text-ink tabular-nums">{r.total}<span className="text-xs text-ink-mute">/{moduleMax(def)}</span></span>
                    <span className="flex gap-1 justify-end">
                      {needsManual(r) && <span className="chip bg-amber-100 text-amber-700">i-score</span>}
                      {r.released ? <span className="chip bg-emerald-50 text-emerald-700">released</span> : <span className="chip bg-paper text-ink-mute">hidden</span>}
                    </span>
                  </span>
                )}
                {sub && <ChevronRight size={18} className="text-ink-mute" />}
              </button>
            )
          })}
        </Card>
      )}
    </Screen>
  )
}

// ---------------------------------------------------------------------
// Sagot ng isang estudyante: tama/mali, puntos sa open-ended, feedback
// ---------------------------------------------------------------------
function ResultView({ def, stu, answer, result, answerKey, onBack, onPrev, onNext, onChanged }: {
  def: ModuleDef; stu: Stu; answer?: AnswerRow; result?: ResultRow; answerKey: Record<string, string>
  onBack: () => void; onPrev?: () => void; onNext?: () => void; onChanged: () => void
}) {
  const [manual, setManual] = useState<Record<string, number | ''>>({})
  const [feedback, setFeedback] = useState('')
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    setManual({ ...(result?.manual_scores ?? {}) })
    setFeedback(result?.feedback ?? '')
    window.scrollTo(0, 0)
  }, [stu.lrn, result?.graded_at])

  const mMax = manualMax(def)
  const manualSum = Object.values(manual).reduce<number>((t, v) => t + (Number(v) || 0), 0)
  const total = (result?.auto_score ?? 0) + manualSum

  const save = async (andNext = false) => {
    if (!result) return
    setSaving(true)
    try {
      const clean: Record<string, number> = {}
      Object.entries(manual).forEach(([k, v]) => { if (v !== '') clean[k] = Number(v) })
      await teacherSaveManual(stu.lrn, def.no, clean, mMax, feedback, result.auto_score, result.auto_max)
      onChanged()
      if (andNext && onNext) onNext()
    } catch (e: any) { alert('Hindi na-save: ' + e.message) } finally { setSaving(false) }
  }

  const reopen = async () => {
    if (!confirm(`Ibalik kay ${stu.first_name} ang Module ${def.no} para ma-edit niya ulit? Itatago rin ang score hanggang ipasa niya ulit.`)) return
    try { await teacherReopen(stu.lrn, def.no); onBack() } catch (e: any) { alert('Error: ' + e.message) }
  }

  const dl = async (kind: 'pdf' | 'docx') => {
    if (!answer) return
    setBusy(kind)
    try {
      const { buildSheetPdf, buildSheetDocx } = await import('../lib/moduleSheet')
      const s = await loadSettings().catch(() => cachedSettings())
      const owner = { name: fullName(stu), section: stu.section, schoolName: s.school_name, schoolYear: s.school_year }
      const clean: Record<string, number> = {}
      Object.entries(manual).forEach(([k, v]) => { if (v !== '') clean[k] = Number(v) })
      const marks = result ? { items: result.item_results, manual: clean, sectionScores: result.section_scores, total, totalMax: moduleMax(def) } : undefined
      const mods = [{ def, answers: answer.answers, marks }]
      const name = `Module${def.no}_${stu.lrn}_${safeFilePart(stu.last_name)}_${safeFilePart(stu.first_name)}_checked`
      if (kind === 'pdf') downloadBlob(pdfBlob(await buildSheetPdf(mods, owner, { cover: false })), `${name}.pdf`)
      else downloadBlob(await buildSheetDocx(mods, owner, { cover: false }) as Blob, `${name}.docx`)
    } catch (e: any) { alert('Hindi nagawa ang file: ' + (e?.message || e)) } finally { setBusy(null) }
  }

  return (
    <Screen title={`${stu.last_name}, ${stu.first_name}`} subtitle={`Module ${def.no} • ${stu.section}`} onBack={onBack} wide
      right={<div className="flex gap-1">
        <button onClick={onPrev} disabled={!onPrev} className="btn-ghost btn-sm px-2" aria-label="Nakaraan"><ChevronLeft size={18} /></button>
        <button onClick={onNext} disabled={!onNext} className="btn-ghost btn-sm px-2" aria-label="Susunod"><ChevronRight size={18} /></button>
      </div>}>
      <div className="grid grid-cols-3 gap-3">
        <Stat tone="primary" label="Kabuuan" value={`${total}/${moduleMax(def)}`} />
        <Stat label="Auto-check" value={`${result?.auto_score ?? 0}/${result?.auto_max ?? 0}`} />
        <Stat label="Ikaw" value={`${manualSum}/${mMax}`} />
      </div>
      {result?.released ? <Banner tone="success">Na-release na. Nakikita ng estudyante ang score (hindi ang tamang sagot).</Banner> : <Banner tone="info">Hindi pa nakikita ng estudyante ang score.</Banner>}
      <p className="text-xs text-ink-mute px-1">Berde = tamang sagot ng estudyante. Pula = mali niyang sagot. Putol-putol na berde = tamang sagot (ikaw lang ang nakakakita).</p>

      {answer && <ModuleForm module={def} answers={answer.answers} marks={{ items: result?.item_results ?? {}, key: answerKey }}
        sectionScores={result?.section_scores} manual={{ scores: manual, onScore: (id, v) => setManual(m => ({ ...m, [id]: v })) }} />}

      <Card className="space-y-3">
        <Field label="Feedback (makikita ng estudyante kapag na-release)">
          <textarea rows={3} value={feedback} onChange={e => setFeedback(e.target.value)} className="input resize-y" />
        </Field>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => save(false)} disabled={saving || !result} className="btn-primary">{saving ? <Spinner /> : <Save size={16} />} I-save</button>
          {onNext && <button onClick={() => save(true)} disabled={saving || !result} className="btn-secondary">I-save at susunod <ChevronRight size={16} /></button>}
          <button onClick={() => dl('pdf')} disabled={!!busy} className="btn-ghost">{busy === 'pdf' ? <Spinner /> : <Download size={16} />} PDF</button>
          <button onClick={() => dl('docx')} disabled={!!busy} className="btn-ghost">{busy === 'docx' ? <Spinner /> : <FileType2 size={16} />} Word</button>
          <button onClick={reopen} className="btn-ghost text-amber-700 ml-auto"><RotateCcw size={16} /> Ibalik sa estudyante</button>
        </div>
      </Card>
    </Screen>
  )
}
