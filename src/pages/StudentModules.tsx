import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpenCheck, ChevronRight, Download, FileText, FileType2, Lock, Send, CheckCircle2, CloudOff, Cloud, Star, BookOpen } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { MODULES, ModuleDef, Answers, progressOf, unansweredAuto, moduleMax } from '../lib/modules'
import { fetchMyModules, fetchMyAnswers, saveAnswers, loadLocalDraft, saveLocalDraft, clearLocalDraft, MyModuleRow } from '../lib/moduleApi'
import { supabase } from '../lib/supabase'
import { cachedSettings, loadSettings } from '../lib/settings'
import { loadMyStudentRow, fullName, StudentRow } from '../lib/student'
import { downloadBlob, pdfBlob } from '../lib/pdfUtil'
import { safeFilePart } from '../lib/files'
import ModuleForm from '../components/ModuleForm'
import { Banner, Card, Loading, ProgressBar, Screen, Sheet, Spinner } from '../components/ui'

type Status = 'none' | 'draft' | 'submitted'

async function downloadSheets(kind: 'pdf' | 'docx', mods: { def: ModuleDef; answers: Answers }[], me: StudentRow | null, fallbackName: string, cover: boolean, tag: string) {
  const { buildSheetPdf, buildSheetDocx } = await import('../lib/moduleSheet')
  const s = await loadSettings().catch(() => cachedSettings())
  const owner = { name: me ? fullName(me) : fallbackName, section: me?.section, schoolName: s.school_name, schoolYear: s.school_year }
  const base = `AnswerSheets_${safeFilePart(me?.last_name || fallbackName)}_${safeFilePart(me?.first_name || '')}_${tag}`
  if (kind === 'pdf') downloadBlob(pdfBlob(await buildSheetPdf(mods, owner, { cover })), `${base}.pdf`)
  else downloadBlob(await buildSheetDocx(mods, owner, { cover }) as Blob, `${base}.docx`)
}

export default function StudentModules() {
  const { user } = useAuth()
  const [rows, setRows] = useState<MyModuleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<ModuleDef | null>(null)
  const [me, setMe] = useState<StudentRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError('')
    try { setRows(await fetchMyModules()) } catch (e: any) { setError(e.message) }
    setLoading(false)
  }, [user?.id])

  useEffect(() => { load(); if (user) loadMyStudentRow(user.id).then(setMe) }, [user?.id])

  const statusOf = (no: number): Status => {
    const r = rows.find(x => x.module_no === no)
    if (r) return r.status
    return user && loadLocalDraft(user.id, no) ? 'draft' : 'none'
  }

  const downloadAll = async (kind: 'pdf' | 'docx') => {
    if (!user) return
    setBusy(kind)
    try {
      const { data } = await supabase.from('module_answers').select('module_no, answers').eq('lrn', user.id)
      const mods = MODULES.map(def => {
        const server = (data ?? []).find((d: any) => d.module_no === def.no)?.answers ?? {}
        const local = loadLocalDraft(user.id, def.no)?.answers ?? {}
        return { def, answers: { ...server, ...local } }
      })
      await downloadSheets(kind, mods, me, user.name, true, 'Modules_1-6')
    } catch (e: any) { alert('Hindi nagawa ang file: ' + (e?.message || e)) } finally { setBusy(null) }
  }

  if (open) return <ModuleView def={open} me={me} onBack={() => { setOpen(null); load() }} myRow={rows.find(r => r.module_no === open.no) ?? null} />

  const released = rows.filter(r => r.released && r.total !== null)
  return (
    <Screen title="Modules" subtitle="Pre-Immersion Modules 1–6">
      {error && <Banner tone="warn">{error}</Banner>}
      <Card className="space-y-3">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-primary-50 text-primary-700 flex items-center justify-center"><BookOpenCheck size={22} /></span>
          <div className="flex-1">
            <p className="font-bold text-ink">Sagutan dito ang mga module</p>
            <p className="text-sm text-ink-soft">Basahin ang lesson sa PDF, sagutan dito, tapos i-submit. Makikita mo ang score kapag na-release na ng teacher.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/templates/03_PreImmersion_SLM_Modules_1-6.pdf" target="_blank" rel="noopener noreferrer" className="btn-soft btn-sm"><BookOpen size={14} /> Basahin ang Modules (PDF)</a>
          <button onClick={() => downloadAll('pdf')} disabled={!!busy} className="btn-secondary btn-sm">{busy === 'pdf' ? <Spinner size={14} /> : <FileText size={14} />} Answer Sheets PDF</button>
          <button onClick={() => downloadAll('docx')} disabled={!!busy} className="btn-secondary btn-sm">{busy === 'docx' ? <Spinner size={14} /> : <FileType2 size={14} />} Word</button>
        </div>
      </Card>

      {released.length > 0 && (
        <Card className="flex items-center gap-3">
          <Star className="text-amber-500" size={22} />
          <p className="flex-1 text-sm text-ink-soft">Kabuuang score sa {released.length} module</p>
          <p className="text-xl font-extrabold text-primary tabular-nums">{released.reduce((t, r) => t + (r.total ?? 0), 0)}<span className="text-sm text-ink-mute">/{released.reduce((t, r) => t + (r.total_max ?? 0), 0)}</span></p>
        </Card>
      )}

      {loading ? <Loading /> : (
        <Card padded={false} className="divide-y divide-line overflow-hidden">
          {MODULES.map(m => {
            const st = statusOf(m.no)
            const r = rows.find(x => x.module_no === m.no)
            const local = user ? loadLocalDraft(user.id, m.no)?.answers : undefined
            const pr = progressOf(m, local ?? {})
            return (
              <button key={m.no} onClick={() => setOpen(m)} className="w-full text-left px-4 py-3.5 flex items-center gap-3 hover:bg-paper">
                <span className={`w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center font-extrabold ${st === 'submitted' ? 'bg-emerald-50 text-emerald-700' : st === 'draft' ? 'bg-amber-50 text-amber-700' : 'bg-paper text-ink-mute'}`}>{m.no}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-ink truncate">{m.title}</span>
                  <span className="block text-xs mt-0.5">
                    {r?.released && r.total !== null
                      ? <span className="font-bold text-primary">Score: {r.total}/{r.total_max}</span>
                      : st === 'submitted' ? <span className="text-emerald-700 font-semibold">Naipasa • hinihintay ang score</span>
                      : st === 'draft' ? <span className="text-amber-700 font-semibold">Sinasagutan ({pr.done}/{pr.total} bahagi)</span>
                      : <span className="text-ink-mute">Hindi pa nasisimulan • {moduleMax(m)} puntos</span>}
                  </span>
                </span>
                <ChevronRight size={18} className="text-ink-mute" />
              </button>
            )
          })}
        </Card>
      )}
    </Screen>
  )
}

// ---------------------------------------------------------------------
// Pagsagot ng isang module
// ---------------------------------------------------------------------
function ModuleView({ def, me, onBack, myRow }: { def: ModuleDef; me: StudentRow | null; onBack: () => void; myRow: MyModuleRow | null }) {
  const { user } = useAuth()
  const [answers, setAnswers] = useState<Answers>({})
  const [status, setStatus] = useState<'draft' | 'submitted'>('draft')
  const [loading, setLoading] = useState(true)
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'local' | 'error'>('saved')
  const [confirm, setConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState({ type: '', text: '' })
  const [busy, setBusy] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  const latest = useRef<Answers>({})

  useEffect(() => {
    (async () => {
      if (!user) return
      const local = loadLocalDraft(user.id, def.no)
      let server: Awaited<ReturnType<typeof fetchMyAnswers>> = null
      try { server = await fetchMyAnswers(user.id, def.no) } catch (e: any) { setMsg({ type: 'warn', text: e.message }) }
      if (server?.status === 'submitted') {
        setAnswers(server.answers ?? {})
        setStatus('submitted')
        clearLocalDraft(user.id, def.no)
      } else {
        // mas bago ang nasa device kapag hindi pa naipapadala
        const serverTime = server?.updated_at ? new Date(server.updated_at).getTime() : 0
        const a = local && local.savedAt > serverTime ? local.answers : (server?.answers ?? local?.answers ?? {})
        setAnswers(a)
        if (local && local.savedAt > serverTime) setSaveState('local')
      }
      setLoading(false)
    })()
  }, [def.no, user?.id])

  useEffect(() => { latest.current = answers }, [answers])

  const pushServer = useCallback(async () => {
    if (!user || status === 'submitted') return
    if (!navigator.onLine) { setSaveState('local'); return }
    setSaveState('saving')
    try { await saveAnswers(user.id, def.no, latest.current); setSaveState('saved') } catch { setSaveState('error') }
  }, [user?.id, def.no, status])

  // I-save kapag aalis sa page
  useEffect(() => () => { if (timer.current) { window.clearTimeout(timer.current); pushServer() } }, [pushServer])

  const onChange = (k: string, v: string) => {
    if (!user) return
    setAnswers(prev => {
      const next = { ...prev, [k]: v }
      saveLocalDraft(user.id, def.no, next)
      return next
    })
    setSaveState('local')
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { timer.current = null; pushServer() }, 1500)
  }

  const submit = async () => {
    if (!user) return
    setSubmitting(true)
    try {
      await saveAnswers(user.id, def.no, answers, true)
      clearLocalDraft(user.id, def.no)
      setStatus('submitted')
      setConfirm(false)
      setMsg({ type: 'success', text: 'Naipasa na! Na-check na ito. Makikita mo ang score kapag na-release na ng teacher.' })
      window.scrollTo(0, 0)
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
      setConfirm(false)
    } finally { setSubmitting(false) }
  }

  const dl = async (kind: 'pdf' | 'docx') => {
    setBusy(kind)
    try { await downloadSheets(kind, [{ def, answers }], me, user?.name || '', false, `Module${def.no}`) }
    catch (e: any) { alert('Hindi nagawa ang file: ' + (e?.message || e)) } finally { setBusy(null) }
  }

  const missing = unansweredAuto(def, answers)
  const locked = status === 'submitted'
  const released = myRow?.released && myRow.total !== null

  return (
    <Screen title={`Module ${def.no}`} subtitle={def.title} onBack={onBack}
      right={!locked ? (
        <span className={`chip ${saveState === 'saved' ? 'bg-emerald-50 text-emerald-700' : saveState === 'error' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
          {saveState === 'saving' ? <Spinner size={11} /> : saveState === 'saved' ? <Cloud size={12} /> : <CloudOff size={12} />}
          {saveState === 'saved' ? 'Naka-save' : saveState === 'saving' ? 'Sine-save' : saveState === 'error' ? 'Hindi na-save' : 'Sa device'}
        </span>
      ) : <span className="chip bg-emerald-50 text-emerald-700"><Lock size={12} /> Naipasa</span>}>
      {msg.text && <Banner tone={msg.type === 'success' ? 'success' : msg.type === 'error' ? 'error' : 'warn'}>{msg.text}</Banner>}

      {released && (
        <Card className="border-l-4 border-l-emerald-500 space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-bold text-ink inline-flex items-center gap-2"><Star className="text-amber-500" size={18} /> Score mo</p>
            <p className="text-3xl font-extrabold text-emerald-600 tabular-nums">{myRow!.total}<span className="text-base text-ink-mute">/{myRow!.total_max}</span></p>
          </div>
          <p className="text-xs text-ink-mute">Auto-check: {myRow!.auto_score}/{myRow!.auto_max} • Essay at activities (teacher): {myRow!.manual_score}/{myRow!.manual_max}</p>
          {myRow!.feedback && <p className="text-sm italic text-ink-soft bg-paper rounded-xl p-3">"{myRow!.feedback}"</p>}
        </Card>
      )}
      {locked && !released && <Banner tone="info">Naipasa mo na ito. Hinihintay pa ang pag-release ng score ng teacher.</Banner>}
      {!locked && <Banner tone="info">Kusang nase-save ang sagot mo. Kapag kumpleto na, pindutin ang <b>I-submit</b>. Hindi na ito mababago pagkatapos.</Banner>}

      <div className="flex flex-wrap gap-2">
        <button onClick={() => dl('pdf')} disabled={!!busy} className="btn-secondary btn-sm">{busy === 'pdf' ? <Spinner size={14} /> : <Download size={14} />} PDF</button>
        <button onClick={() => dl('docx')} disabled={!!busy} className="btn-secondary btn-sm">{busy === 'docx' ? <Spinner size={14} /> : <FileType2 size={14} />} Word</button>
        <a href="/templates/03_PreImmersion_SLM_Modules_1-6.pdf" target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm"><BookOpen size={14} /> Basahin ang lesson</a>
      </div>

      {loading ? <Loading /> : (
        <ModuleForm module={def} answers={answers} onChange={locked ? undefined : onChange}
          sectionScores={released ? myRow!.section_scores : null} />
      )}

      {!locked && !loading && (
        <div className="sticky bottom-[72px] md:bottom-4 z-10">
          <button onClick={() => setConfirm(true)} className="btn-primary w-full min-h-[54px] text-base shadow-lift"><Send size={18} /> I-submit ang Module {def.no}</button>
        </div>
      )}

      <Sheet open={confirm} onClose={() => setConfirm(false)} title={`I-submit ang Module ${def.no}?`} size="sm"
        footer={<><button onClick={() => setConfirm(false)} className="btn-ghost">Babalikan ko pa</button><button onClick={submit} disabled={submitting || !navigator.onLine} className="btn-primary">{submitting ? <Spinner /> : <CheckCircle2 size={16} />} I-submit</button></>}>
        <div className="space-y-3 text-sm">
          {!navigator.onLine && <Banner tone="error">Offline ka. Kailangan ng internet para mag-submit.</Banner>}
          {missing.length > 0
            ? <Banner tone="warn">May <b>{missing.length}</b> tanong na wala pang sagot: {missing.slice(0, 6).join(', ')}{missing.length > 6 ? '…' : ''}</Banner>
            : <Banner tone="success">Nasagutan mo na lahat ng tanong na may pagpipilian.</Banner>}
          <p className="text-ink-soft">Pagka-submit, agad itong iche-check. Hindi mo na mababago ang mga sagot maliban kung ibalik ito ng teacher.</p>
        </div>
      </Sheet>
    </Screen>
  )
}
