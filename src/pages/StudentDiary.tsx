import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { Save, ImagePlus, Lock, Star, Download, X, RefreshCw, ChevronDown, CheckCircle2, BookOpen } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { TOTAL_DAYS, MAX_DIARY_PHOTOS, manilaDate } from '../lib/constants'
import { compressImage, getFileUrl, safeFilePart } from '../lib/files'
import { DIARY_SECTIONS, DiaryEntry, CriterionScores } from '../lib/diary'
import { cachedSettings, loadSettings } from '../lib/settings'
import { loadMyStudentRow, fullName, StudentRow } from '../lib/student'
import { Banner, Card, Loading, Screen, Spinner } from '../components/ui'
import RubricCard from '../components/RubricCard'
import DiaryDownloadSheet from '../components/DiaryDownloadSheet'

interface Row extends DiaryEntry { id: string; is_locked: boolean | null }
interface PhotoSlot { path: string | null; file: File | null; preview: string | null; caption: string }

const emptySlots = (): PhotoSlot[] => Array.from({ length: MAX_DIARY_PHOTOS }, () => ({ path: null, file: null, preview: null, caption: '' }))

export default function StudentDiary() {
  const { user } = useAuth()
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [day, setDay] = useState(1)
  const [form, setForm] = useState<Record<string, string>>({})
  const [slots, setSlots] = useState<PhotoSlot[]>(emptySlots())
  const [removedPaths, setRemovedPaths] = useState<string[]>([])
  const [message, setMessage] = useState({ type: '', text: '' })
  const [scores, setScores] = useState<CriterionScores>({})
  const [showDownload, setShowDownload] = useState(false)
  const [me, setMe] = useState<StudentRow | null>(null)
  const [settings, setSettings] = useState(cachedSettings())
  const [showRubric, setShowRubric] = useState(false)

  const entry = rows.find(r => r.day_number === day) || null
  const isLocked = !!entry?.is_locked

  const loadAll = async (keepDay = false) => {
    if (!user) return
    setLoading(true)
    const { data, error } = await supabase.from('diary').select('*').eq('lrn', user.id).order('day_number')
    if (error) setMessage({ type: 'error', text: navigator.onLine ? 'Hindi ma-load ang diary: ' + error.message : 'Offline ka. Kailangan ng internet para sa diary.' })
    const list = (data ?? []) as Row[]
    setRows(list)
    if (!keepDay && list.length) {
      // Unang araw na wala pang laman (o ang huli kung puno na)
      const written = new Set(list.map(r => r.day_number))
      let d = 1
      while (written.has(d) && d < TOTAL_DAYS) d++
      setDay(d)
    }
    const ids = list.map(r => r.id)
    if (ids.length) {
      const { data: sc } = await supabase.from('diary_scores').select('diary_id, criteria, score').in('diary_id', ids)
      const map: CriterionScores = {}
      for (const s of sc ?? []) { (map[s.diary_id] ||= {})[s.criteria] = Number(s.score) }
      setScores(map)
    }
    setLoading(false)
  }

  useEffect(() => { loadAll(); loadSettings().then(setSettings); if (user) loadMyStudentRow(user.id).then(setMe) }, [user?.id])

  // Ilagay sa form ang laman ng napiling araw
  useEffect(() => {
    setMessage({ type: '', text: '' })
    setRemovedPaths([])
    const f: Record<string, string> = {}
    for (const s of DIARY_SECTIONS) f[s.key] = ((entry?.[s.key] as string) || '')
    if (entry && !DIARY_SECTIONS.some(s => f[s.key].trim()) && entry.entry_text) f.activities = entry.entry_text  // lumang format
    setForm(f)
    const next = emptySlots()
    const paths = (entry?.image_urls || []).slice(0, MAX_DIARY_PHOTOS)
    paths.forEach((p, i) => { next[i] = { path: p, file: null, preview: null, caption: entry?.image_captions?.[i] || '' } })
    setSlots(next)
    let alive = true
    Promise.all(paths.map(p => getFileUrl('diary_images', p))).then(urls => {
      if (!alive) return
      setSlots(cur => cur.map((s, i) => (s.path && urls[i] && !s.file ? { ...s, preview: urls[i] } : s)))
    })
    return () => { alive = false }
  }, [day, entry?.id, entry?.updated_at])

  const pickPhoto = (i: number, file: File | undefined) => {
    if (!file) return
    setSlots(cur => cur.map((s, j) => {
      if (j !== i) return s
      if (s.path) setRemovedPaths(r => [...r, s.path!])
      return { path: null, file, preview: URL.createObjectURL(file), caption: s.caption }
    }))
  }
  const removePhoto = (i: number) => {
    setSlots(cur => cur.map((s, j) => {
      if (j !== i) return s
      if (s.path) setRemovedPaths(r => [...r, s.path!])
      return { path: null, file: null, preview: null, caption: '' }
    }))
  }

  const handleSave = async () => {
    if (isLocked || !user) return
    if (!(form.activities || '').trim()) { setMessage({ type: 'error', text: 'Isulat muna ang mga gawain (Tasks and Activities).' }); return }
    if (!navigator.onLine) { setMessage({ type: 'error', text: 'Offline ka. Kailangan ng internet para ma-save ang diary.' }); return }
    setSaving(true)
    setMessage({ type: '', text: '' })
    try {
      const urls: string[] = []
      const captions: string[] = []
      for (const s of slots) {
        if (s.file) {
          const compressed = await compressImage(s.file)
          const path = `${user.id}/day_${day}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`
          const { error } = await supabase.storage.from('diary_images').upload(path, compressed, { contentType: 'image/jpeg' })
          if (error) throw new Error('Hindi na-upload ang larawan: ' + error.message)
          urls.push(path)
          captions.push(s.caption.trim())
        } else if (s.path) {
          urls.push(s.path)
          captions.push(s.caption.trim())
        }
      }
      const fields: Record<string, string> = {}
      for (const sct of DIARY_SECTIONS) fields[sct.key] = (form[sct.key] || '').trim()
      const { error } = await supabase.from('diary').upsert({
        lrn: user.id,
        day_number: day,
        date: entry?.date || manilaDate(),
        ...fields,
        entry_text: DIARY_SECTIONS.map(sct => fields[sct.key]).join('\n\n').trim(),
        image_urls: urls,
        image_captions: captions,
      }, { onConflict: 'lrn,day_number' })
      if (error) {
        if (/row-level security/i.test(error.message)) throw new Error('Naka-lock na ang diary na ito (na-grade na). Hilingin sa teacher na i-unlock.')
        if (/column .* does not exist|schema cache/i.test(error.message)) throw new Error('Kailangan munang i-update ng teacher ang database (SQL update). Ipaalam sa teacher.')
        throw error
      }
      if (removedPaths.length) supabase.storage.from('diary_images').remove(removedPaths).catch(() => {})
      setMessage({ type: 'success', text: `Na-save ang Day ${day}.` })
      await loadAll(true)
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || String(err) })
    } finally {
      setSaving(false)
    }
  }

  const status = useMemo(() => {
    const m = new Map<number, 'graded' | 'written'>()
    rows.forEach(r => m.set(r.day_number, r.rubric_score !== null && r.rubric_score !== undefined ? 'graded' : 'written'))
    return m
  }, [rows])

  const graded = rows.filter(r => r.rubric_score !== null && r.rubric_score !== undefined)
  const avg = graded.length ? graded.reduce((t, r) => t + Number(r.rubric_score), 0) / graded.length : null
  const per = entry ? scores[entry.id] || {} : {}

  const owner = {
    name: me ? fullName(me) : (user?.name || ''),
    lrn: user?.id || '',
    section: me?.section || user?.section,
    venue: me?.deployment_area || '',
    schoolName: settings.school_name,
    schoolYear: settings.school_year,
  }

  return (
    <Screen title="My Diary" subtitle={`${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}${avg !== null ? ` • average ${avg.toFixed(0)}/100` : ''}`}
      right={<button onClick={() => setShowDownload(true)} disabled={!rows.length} className="btn-soft btn-sm"><Download size={15} /> Download</button>}>

      {/* Mga araw */}
      <div className="-mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {Array.from({ length: TOTAL_DAYS }, (_, i) => i + 1).map(d => {
          const st = status.get(d)
          const on = d === day
          return (
            <button key={d} onClick={() => setDay(d)} className={`shrink-0 w-[54px] rounded-2xl border py-2 flex flex-col items-center ${on ? 'bg-ink border-ink text-white' : 'bg-white border-line text-ink'}`}>
              <span className={`text-[10px] font-semibold ${on ? 'text-white/70' : 'text-ink-mute'}`}>DAY</span>
              <span className="text-lg font-extrabold leading-none">{d}</span>
              <span className={`mt-1 w-1.5 h-1.5 rounded-full ${st === 'graded' ? 'bg-emerald-500' : st === 'written' ? 'bg-amber-500' : on ? 'bg-white/30' : 'bg-line'}`} />
            </button>
          )
        })}
      </div>
      <div className="flex gap-4 text-[11px] text-ink-mute px-1">
        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> May sulat</span>
        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Na-grade</span>
      </div>

      {message.text && <Banner tone={message.type === 'success' ? 'success' : 'error'}>{message.text}</Banner>}
      {isLocked && <Banner tone="warn"><span className="inline-flex items-center gap-1.5"><Lock size={14} /> Na-grade at naka-lock. Hilingin sa teacher na i-unlock kung may babaguhin.</span></Banner>}

      {loading ? <Loading /> : (
        <>
          <Card className="space-y-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-extrabold text-ink">Day {day}</h2>
              <span className="text-xs text-ink-mute">{entry?.date ? new Date(entry.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' }) : 'Bagong entry (petsa ngayon)'}</span>
            </div>

            {DIARY_SECTIONS.map((s, i) => (
              <div key={s.key}>
                <label className="block">
                  <span className="flex items-center gap-2 mb-1">
                    <span className="w-6 h-6 rounded-lg bg-primary-50 text-primary-700 text-xs font-bold flex items-center justify-center">{i + 1}</span>
                    <span className="font-bold text-ink text-[15px]">{s.title}</span>
                  </span>
                  <span className="block text-xs text-ink-mute mb-2 ml-8">{s.prompt}</span>
                  <textarea value={form[s.key] || ''} readOnly={isLocked} onChange={e => setForm({ ...form, [s.key]: e.target.value })}
                    rows={s.key === 'activities' || s.key === 'learnings' ? 5 : 3} className="input resize-y leading-relaxed" />
                </label>
              </div>
            ))}

            {/* Mga litrato */}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-6 h-6 rounded-lg bg-primary-50 text-primary-700 text-xs font-bold flex items-center justify-center">5</span>
                <span className="font-bold text-ink text-[15px]">Photo Documentation</span>
              </div>
              <p className="text-xs text-ink-mute mb-3 ml-8">Hanggang {MAX_DIARY_PHOTOS} litrato ng gawain mo ngayong araw. Lagyan ng maikling caption.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {slots.map((s, i) => (
                  <div key={i} className="rounded-2xl border border-line overflow-hidden bg-paper/50">
                    {s.preview ? (
                      <div className="relative aspect-[4/3] bg-black/5">
                        <img src={s.preview} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                        {!isLocked && <button onClick={() => removePhoto(i)} aria-label="Alisin" className="absolute top-2 right-2 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center"><X size={18} /></button>}
                        {!isLocked && (
                          <label className="absolute bottom-2 right-2 chip bg-white/90 text-ink cursor-pointer min-h-[30px] px-3"><RefreshCw size={12} /> Palitan
                            <input type="file" accept="image/*" className="hidden" onChange={e => { pickPhoto(i, e.target.files?.[0]); e.target.value = '' }} />
                          </label>
                        )}
                      </div>
                    ) : (
                      <label className={`aspect-[4/3] flex flex-col items-center justify-center gap-2 text-ink-mute ${isLocked ? '' : 'cursor-pointer hover:bg-primary-50 hover:text-primary-700'}`}>
                        <ImagePlus size={28} />
                        <span className="text-sm font-semibold">{isLocked ? 'Walang litrato' : `Photo ${i + 1}`}</span>
                        {!isLocked && <input type="file" accept="image/*" className="hidden" onChange={e => { pickPhoto(i, e.target.files?.[0]); e.target.value = '' }} />}
                      </label>
                    )}
                    <input value={s.caption} readOnly={isLocked} onChange={e => setSlots(cur => cur.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))}
                      placeholder="Caption (hal. Nag-encode ng records sa RHU)" className="w-full border-0 border-t border-line px-3 py-2.5 text-sm outline-none bg-white" />
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {entry && entry.rubric_score !== null && entry.rubric_score !== undefined && (
            <Card className="border-l-4 border-l-emerald-500 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-bold text-ink inline-flex items-center gap-2"><Star size={18} className="text-amber-500" /> Grade ng teacher</p>
                <p className="text-3xl font-extrabold text-emerald-600 tabular-nums">{entry.rubric_score}<span className="text-base text-ink-mute">/100</span></p>
              </div>
              {Object.keys(per).length > 0 && (
                <div className="divide-y divide-line rounded-xl border border-line">
                  {Object.entries(per).map(([k, v]) => <div key={k} className="flex justify-between px-3 py-2 text-sm"><span className="text-ink-soft">{k}</span><span className="font-bold tabular-nums">{v}</span></div>)}
                </div>
              )}
              {entry.teacher_feedback && <p className="text-sm text-ink-soft italic bg-paper rounded-xl p-3 whitespace-pre-wrap">"{entry.teacher_feedback}"</p>}
            </Card>
          )}

          <Card padded={false}>
            <button onClick={() => setShowRubric(!showRubric)} className="w-full flex items-center gap-3 px-4 py-3.5 text-left">
              <BookOpen size={20} className="text-primary" />
              <span className="flex-1"><span className="block font-bold text-ink">Rubric ng diary</span><span className="block text-xs text-ink-mute">Paano ka gina-grade (100 puntos)</span></span>
              <ChevronDown size={20} className={`text-ink-mute transition-transform ${showRubric ? 'rotate-180' : ''}`} />
            </button>
            {showRubric && <div className="px-4 pb-4"><RubricCard /></div>}
          </Card>

          {!isLocked && (
            <div className="sticky bottom-[72px] md:bottom-4 z-10">
              <button onClick={handleSave} disabled={saving} className="btn-primary w-full min-h-[54px] text-base shadow-lift">
                {saving ? <Spinner /> : entry ? <CheckCircle2 size={20} /> : <Save size={20} />}
                {saving ? 'Nagse-save...' : entry ? `I-update ang Day ${day}` : `I-save ang Day ${day}`}
              </button>
            </div>
          )}
        </>
      )}

      <DiaryDownloadSheet open={showDownload} onClose={() => setShowDownload(false)} entries={rows} currentDay={entry ? day : null}
        owner={owner} scores={scores} fileBase={safeFilePart(me?.last_name || user?.name) + '_' + safeFilePart(me?.first_name || '')} />
    </Screen>
  )
}
