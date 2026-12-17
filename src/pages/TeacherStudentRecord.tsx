import { useEffect, useState } from 'react'
import { CalendarClock, BookOpen, FolderCheck, Camera, RotateCcw, Star, Unlock, Download, Printer, ExternalLink, Image as ImageIcon, Lock, Files, BookCopy, CheckCircle2, Circle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { RUBRIC_CATEGORIES, RUBRIC_LEVELS, REQUIREMENTS, levelRange, requirementLabel, orderByChecklist } from '../lib/constants'
import { getFileUrl, getFileUrls, getFileUrlMap, openFile, downloadFile, downloadMany, printFile, safeFilePart } from '../lib/files'
import { AttendanceRow } from '../lib/dtr'
import { cachedSettings, loadSettings } from '../lib/settings'
import { fullName } from '../lib/student'
import { CriterionScores, DIARY_SECTIONS, DiaryEntry } from '../lib/diary'
import DtrPanel, { dtrFileBase } from '../components/DtrPanel'
import DiaryDownloadSheet from '../components/DiaryDownloadSheet'
import { Banner, Card, Empty, Loading, Screen, Segmented, Sheet, Spinner } from '../components/ui'
import type { StudentSummary } from './TeacherDashboard'

type Att = AttendanceRow & { id: string; time_in_photo?: string | null; time_out_photo?: string | null }
interface Diary extends DiaryEntry { id: string; is_locked: boolean | null }
interface Req { id: string; requirement_name: string; file_name: string; file_url: string; uploaded_at: string }

export default function TeacherStudentRecord({ student, onBack }: { student: StudentSummary; onBack: () => void }) {
  const [tab, setTab] = useState<'dtr' | 'diary' | 'files'>('dtr')
  const [loading, setLoading] = useState(true)
  const [att, setAtt] = useState<Att[]>([])
  const [diary, setDiary] = useState<Diary[]>([])
  const [reqs, setReqs] = useState<Req[]>([])
  const [scores, setScores] = useState<CriterionScores>({})
  const [settings, setSettings] = useState(cachedSettings())
  const [photo, setPhoto] = useState<string | null>(null)
  const [viewing, setViewing] = useState<Diary | null>(null)
  const [viewUrls, setViewUrls] = useState<string[]>([])
  const [grading, setGrading] = useState<Diary | null>(null)
  const [grades, setGrades] = useState<Record<string, string>>({})
  const [feedback, setFeedback] = useState('')
  const [savingGrades, setSavingGrades] = useState(false)
  const [reqLinks, setReqLinks] = useState<Record<string, string>>({})
  const [busyReq, setBusyReq] = useState<string | null>(null)
  const [merging, setMerging] = useState<string | null>(null)
  const [downloadingAll, setDownloadingAll] = useState(false)
  const [showDiaryDl, setShowDiaryDl] = useState(false)

  const name = fullName(student)
  const fileBase = dtrFileBase(student.last_name, student.first_name)

  const loadDiary = async () => {
    const { data } = await supabase.from('diary').select('*').eq('lrn', student.lrn).order('day_number')
    const list = (data ?? []) as Diary[]
    setDiary(list)
    if (list.length) {
      const { data: sc } = await supabase.from('diary_scores').select('diary_id, criteria, score').in('diary_id', list.map(d => d.id))
      const m: CriterionScores = {}
      for (const s of sc ?? []) (m[s.diary_id] ||= {})[s.criteria] = Number(s.score)
      setScores(m)
    }
  }

  useEffect(() => {
    (async () => {
      setLoading(true)
      const [s, a, r] = await Promise.all([
        loadSettings(),
        supabase.from('attendance').select('*').eq('lrn', student.lrn).order('date'),
        supabase.from('requirements').select('*').eq('lrn', student.lrn),
        loadDiary(),
      ])
      setSettings(s)
      setAtt(a.data ?? [])
      const rq = orderByChecklist((r.data ?? []) as Req[])
      setReqs(rq)
      setLoading(false)
      getFileUrlMap('requirements_files', rq, x => x.id, x => x.file_url).then(setReqLinks)
    })()
  }, [student.lrn])

  // ---------- Attendance ----------
  const viewPhoto = async (v: string) => {
    const url = await getFileUrl('attendance_photos', v)
    if (url) setPhoto(url); else alert('Hindi mabuksan ang litrato.')
  }
  const resetDay = async (id: string) => {
    if (!confirm('I-reset (burahin) ang attendance ng araw na ito?')) return
    const { data, error } = await supabase.from('attendance').delete().eq('id', id).select('id')
    if (error) { alert('Error: ' + error.message); return }
    if (!data?.length) { alert('Walang nabura. Baka wala kang pahintulot.'); return }
    setAtt(att.filter(a => a.id !== id))
  }

  // ---------- Diary ----------
  const openView = (d: Diary) => {
    setViewing(d)
    setViewUrls([])
    getFileUrls('diary_images', (d.image_urls || []).slice(0, 4)).then(setViewUrls)
  }
  const openGrade = (d: Diary) => {
    setViewing(null)
    setGrading(d)
    setFeedback(d.teacher_feedback || '')
    const per = scores[d.id] || {}
    const g: Record<string, string> = {}
    RUBRIC_CATEGORIES.forEach(c => { if (per[c.name] !== undefined) g[c.id] = String(per[c.name]) })
    setGrades(g)
  }
  const saveGrades = async () => {
    if (!grading) return
    for (const c of RUBRIC_CATEGORIES) {
      const raw = (grades[c.id] ?? '').trim()
      const n = Number(raw)
      if (raw === '' || !Number.isFinite(n) || n < 0 || n > c.max) { alert(`${c.name}: maglagay ng score mula 0 hanggang ${c.max}.`); return }
    }
    setSavingGrades(true)
    try {
      const rows = RUBRIC_CATEGORIES.map(c => ({ diary_id: grading.id, criteria: c.name, score: Number(grades[c.id]) }))
      const total = rows.reduce((t, r) => t + r.score, 0)
      const { error: e1 } = await supabase.from('diary_scores').upsert(rows, { onConflict: 'diary_id,criteria' })
      if (e1) throw e1
      const { error: e2 } = await supabase.from('diary').update({ rubric_score: total, teacher_feedback: feedback, is_locked: true }).eq('id', grading.id)
      if (e2) throw e2
      await loadDiary()
      setGrading(null)
    } catch (err: any) { alert('Error: ' + err.message) } finally { setSavingGrades(false) }
  }
  const unlock = async (d: Diary) => {
    if (!confirm(`I-unlock ang Day ${d.day_number} para ma-edit ulit ng estudyante?`)) return
    const { data, error } = await supabase.from('diary').update({ is_locked: false }).eq('id', d.id).select('id')
    if (error) { alert('Error: ' + error.message); return }
    if (!data?.length) { alert('Walang nabago. Baka wala kang pahintulot.'); return }
    await loadDiary()
    setViewing(null)
  }
  const gradeTotal = RUBRIC_CATEGORIES.reduce((t, c) => t + (Number(grades[c.id]) || 0), 0)
  const graded = diary.filter(d => d.rubric_score !== null && d.rubric_score !== undefined)
  const avg = graded.length ? graded.reduce((t, d) => t + Number(d.rubric_score), 0) / graded.length : null

  // ---------- Files ----------
  const reqFileName = (r: Req) => `${student.lrn}_${safeFilePart(student.last_name)}_${safeFilePart(student.first_name)}_${safeFilePart(requirementLabel(r.requirement_name))}.pdf`
  const reqAction = async (r: Req, kind: 'download' | 'print') => {
    setBusyReq(r.id)
    try {
      if (kind === 'download') await downloadFile('requirements_files', r.file_url, reqFileName(r))
      else await printFile('requirements_files', r.file_url, r.requirement_name)
    } catch (err: any) { alert(err.message) } finally { setBusyReq(null) }
  }
  const merge = async (withRecords: boolean) => {
    try {
      const { downloadMergedRequirements } = await import('../lib/portfolio')
      const failed = await downloadMergedRequirements({ ...student }, settings, withRecords, setMerging)
      if (failed.length) alert('Hindi naisama (buksan nang hiwalay):\n' + failed.join('\n'))
    } catch (err: any) { alert(err?.message || String(err)) } finally { setMerging(null) }
  }
  const uploadedNames = new Set(reqs.map(r => r.requirement_name))

  return (
    <Screen title={`${student.last_name}, ${student.first_name}`} subtitle={`${student.lrn} • ${student.section} • ${student.deployment_area || student.course}`} onBack={onBack} wide>
      <Segmented value={tab} onChange={setTab} options={[
        { value: 'dtr', label: <><CalendarClock size={16} /> DTR</> },
        { value: 'diary', label: <><BookOpen size={16} /> Diary <span className="text-ink-mute font-normal">{diary.length}</span></> },
        { value: 'files', label: <><FolderCheck size={16} /> Files <span className="text-ink-mute font-normal">{reqs.length}</span></> },
      ]} />

      {loading ? <Loading /> : tab === 'dtr' ? (
        <DtrPanel records={att} settings={settings} name={name} fileBase={fileBase}
          dayActions={rec => (
            <div className="flex justify-end gap-1">
              {rec.time_in_photo && <button onClick={() => viewPhoto(rec.time_in_photo!)} className="btn-ghost btn-sm px-2" aria-label="Litrato (In)"><Camera size={15} /></button>}
              {rec.time_out_photo && <button onClick={() => viewPhoto(rec.time_out_photo!)} className="btn-ghost btn-sm px-2 text-amber-700" aria-label="Litrato (Out)"><Camera size={15} /></button>}
              <button onClick={() => resetDay(rec.id!)} className="btn-ghost btn-sm px-2 text-red-600" aria-label="I-reset"><RotateCcw size={15} /></button>
            </div>
          )} />
      ) : tab === 'diary' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-ink-soft">{graded.length}/{diary.length} na-grade{avg !== null && <> • average <b>{avg.toFixed(1)}</b></>}</p>
            <button onClick={() => setShowDiaryDl(true)} disabled={!diary.length} className="btn-soft btn-sm"><Download size={15} /> PDF / Word</button>
          </div>
          {diary.length === 0 ? <Card><Empty icon={<BookOpen size={22} />} title="Wala pang diary entry" /></Card> : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {diary.map(d => {
                const isGraded = d.rubric_score !== null && d.rubric_score !== undefined
                const preview = (d.activities || d.entry_text || '').trim()
                return (
                  <Card key={d.id} padded={false} className={`flex flex-col ${isGraded ? 'border-emerald-200' : ''}`}>
                    <button onClick={() => openView(d)} className="text-left p-4 flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <span className="chip bg-ink text-white">Day {d.day_number}</span>
                        <span className="text-xs text-ink-mute">{d.date}</span>
                      </div>
                      <p className="text-sm text-ink-soft line-clamp-3">{preview || '—'}</p>
                      <p className="text-xs text-ink-mute mt-2 inline-flex items-center gap-1"><ImageIcon size={12} /> {(d.image_urls || []).length} litrato {d.is_locked && <><Lock size={11} className="ml-2" /> locked</>}</p>
                    </button>
                    <div className="px-4 py-3 border-t border-line flex items-center justify-between">
                      {isGraded ? <span className="font-extrabold text-emerald-600 inline-flex items-center gap-1"><Star size={15} /> {d.rubric_score}/100</span> : <span className="text-xs text-ink-mute italic">Hindi pa na-grade</span>}
                      <button onClick={() => openGrade(d)} className={isGraded ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}>{isGraded ? 'Re-grade' : 'Grade'}</button>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Card className="space-y-3">
            <p className="font-bold text-ink">Iisang PDF</p>
            {merging && <Banner tone="info"><span className="inline-flex items-center gap-2"><Spinner size={14} /> {merging}</span></Banner>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button onClick={() => merge(false)} disabled={!!merging || !reqs.length} className="btn-secondary"><Files size={16} /> Requirements (merged)</button>
              <button onClick={() => merge(true)} disabled={!!merging} className="btn-primary"><BookCopy size={16} /> Buong portfolio</button>
              <button onClick={async () => { setDownloadingAll(true); await downloadMany(reqs.map(r => ({ bucket: 'requirements_files' as const, value: r.file_url, fileName: reqFileName(r) }))); setDownloadingAll(false) }} disabled={downloadingAll || !reqs.length} className="btn-ghost">{downloadingAll ? <Spinner /> : <Download size={16} />} Hiwa-hiwalay</button>
            </div>
            <p className="text-xs text-ink-mute">Ang "Buong portfolio" ay requirements + DTR (CS Form 48) + Diary, may cover page at contents.</p>
          </Card>

          <Card padded={false} className="divide-y divide-line overflow-hidden">
            {REQUIREMENTS.map(def => {
              const r = reqs.find(x => x.requirement_name === def.name)
              return (
                <div key={def.name} className="px-4 py-3 flex flex-wrap items-center gap-3">
                  {r ? <CheckCircle2 size={20} className="text-emerald-500 shrink-0" /> : <Circle size={20} className="text-line shrink-0" />}
                  <div className="flex-1 min-w-[160px]">
                    <p className={`text-sm font-semibold ${r ? 'text-ink' : 'text-ink-mute'}`}>{def.label}</p>
                    {r && <p className="text-xs text-ink-mute truncate">{r.file_name} • {new Date(r.uploaded_at).toLocaleDateString('en-PH')}</p>}
                  </div>
                  {r && (
                    <div className="flex gap-1.5">
                      {reqLinks[r.id]
                        ? <a href={reqLinks[r.id]} target="_blank" rel="noopener noreferrer" className="btn-soft btn-sm"><ExternalLink size={14} /> View</a>
                        : <button onClick={() => openFile('requirements_files', r.file_url)} className="btn-soft btn-sm">View</button>}
                      <button onClick={() => reqAction(r, 'download')} disabled={busyReq === r.id} className="btn-secondary btn-sm px-2.5" aria-label="Download"><Download size={15} /></button>
                      <button onClick={() => reqAction(r, 'print')} disabled={busyReq === r.id} className="btn-secondary btn-sm px-2.5" aria-label="Print"><Printer size={15} /></button>
                    </div>
                  )}
                </div>
              )
            })}
            {reqs.filter(r => !REQUIREMENTS.some(d => d.name === r.requirement_name)).map(r => (
              <div key={r.id} className="px-4 py-3 flex items-center gap-3">
                <CheckCircle2 size={20} className="text-emerald-500" />
                <p className="flex-1 text-sm font-semibold">{r.requirement_name}</p>
                <button onClick={() => openFile('requirements_files', r.file_url)} className="btn-soft btn-sm">View</button>
              </div>
            ))}
          </Card>
          <p className="text-xs text-ink-mute px-1">{uploadedNames.size} sa {REQUIREMENTS.length} ang naka-upload.</p>
        </div>
      )}

      {/* Litrato ng attendance */}
      {photo && (
        <div className="fixed inset-0 z-[95] bg-black/85 flex items-center justify-center p-4 anim-fade" onClick={() => setPhoto(null)}>
          <img src={photo} alt="Attendance" className="max-w-full max-h-[88vh] rounded-2xl object-contain" />
        </div>
      )}

      {/* Pagtingin ng diary */}
      <Sheet open={!!viewing} onClose={() => setViewing(null)} title={viewing ? `Day ${viewing.day_number}` : ''} subtitle={viewing?.date} size="lg"
        footer={viewing && <>
          {viewing.is_locked && <button onClick={() => unlock(viewing)} className="btn-ghost text-amber-700 mr-auto"><Unlock size={16} /> I-unlock</button>}
          <button onClick={() => setViewing(null)} className="btn-ghost">Isara</button>
          <button onClick={() => openGrade(viewing)} className="btn-primary"><Star size={16} /> {viewing.rubric_score !== null && viewing.rubric_score !== undefined ? 'Re-grade' : 'Grade'}</button>
        </>}>
        {viewing && (
          <div className="space-y-4">
            {DIARY_SECTIONS.some(s => (viewing[s.key] as string)?.trim()) ? DIARY_SECTIONS.map(s => (
              <div key={s.key}>
                <p className="section-title text-primary-700">{s.title}</p>
                <p className="text-ink whitespace-pre-wrap mt-1 leading-relaxed">{(viewing[s.key] as string)?.trim() || '—'}</p>
              </div>
            )) : <p className="text-ink whitespace-pre-wrap leading-relaxed">{viewing.entry_text}</p>}
            {viewUrls.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {viewUrls.map((u, i) => (
                  <figure key={i} className="rounded-xl overflow-hidden border border-line">
                    <a href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt={`Photo ${i + 1}`} className="w-full aspect-[4/3] object-cover" /></a>
                    <figcaption className="px-3 py-2 text-xs text-ink-soft italic">{viewing.image_captions?.[i] || `Photo ${i + 1}`}</figcaption>
                  </figure>
                ))}
              </div>
            )}
            {viewing.teacher_feedback && <Banner tone="success">Feedback: {viewing.teacher_feedback}</Banner>}
          </div>
        )}
      </Sheet>

      {/* Pag-grade gamit ang rubric */}
      <Sheet open={!!grading} onClose={() => setGrading(null)} title={grading ? `Grade: Day ${grading.day_number}` : ''} subtitle="I-tap ang antas o i-type ang score" size="lg" z={60}
        footer={<>
          <span className="mr-auto text-lg font-extrabold text-primary tabular-nums self-center">{gradeTotal}/100</span>
          <button onClick={() => setGrading(null)} className="btn-ghost">Cancel</button>
          <button onClick={saveGrades} disabled={savingGrades} className="btn-primary">{savingGrades ? <Spinner /> : 'I-save at i-lock'}</button>
        </>}>
        {grading && (
          <div className="space-y-4">
            {RUBRIC_CATEGORIES.map(c => {
              const val = Number(grades[c.id])
              return (
                <div key={c.id} className="rounded-2xl border border-line p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-ink text-sm">{c.name}</p>
                    <div className="flex items-center gap-1.5">
                      <input type="number" inputMode="numeric" min={0} max={c.max} value={grades[c.id] ?? ''} onChange={e => setGrades({ ...grades, [c.id]: e.target.value })} className="input w-20 text-center font-bold py-1.5" placeholder="0" />
                      <span className="text-sm text-ink-mute">/ {c.max}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {c.levels.map((lv, i) => {
                      const [lo, hi] = levelRange(c.max, i).split('–').map(Number)
                      const on = grades[c.id] !== undefined && grades[c.id] !== '' && val >= lo && val <= hi
                      return (
                        <button key={i} type="button" title={lv} onClick={() => setGrades({ ...grades, [c.id]: String(hi) })}
                          className={`rounded-xl border px-2 py-2 text-left ${on ? 'border-primary bg-primary-50' : 'border-line hover:bg-paper'}`}>
                          <span className="block text-xs font-bold text-ink">{RUBRIC_LEVELS[i].name} <span className="font-normal text-ink-mute">{levelRange(c.max, i)}</span></span>
                          <span className="block text-[11px] text-ink-soft leading-snug mt-0.5 line-clamp-3">{lv}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
            <label className="block">
              <span className="label">Feedback sa estudyante</span>
              <textarea rows={3} value={feedback} onChange={e => setFeedback(e.target.value)} className="input resize-none" placeholder="Hal. Mas idetalye ang mga natutunan mo." />
            </label>
          </div>
        )}
      </Sheet>

      <DiaryDownloadSheet open={showDiaryDl} onClose={() => setShowDiaryDl(false)} entries={diary} currentDay={null}
        owner={{ name, lrn: student.lrn, section: student.section, venue: student.deployment_area, schoolName: settings.school_name, schoolYear: settings.school_year }}
        scores={scores} fileBase={fileBase} />
    </Screen>
  )
}
