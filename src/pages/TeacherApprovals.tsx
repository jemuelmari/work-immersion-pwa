import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle, Trash2, KeyRound, UserCheck, AlertTriangle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { normalizeName } from '../lib/constants'
import { updateStatus } from '../lib/teacher'
import { Banner, Card, Empty, Field, Loading, Screen, Segmented, Sheet, Spinner } from '../components/ui'
import DeleteStudentSheet, { DeletableStudent } from '../components/DeleteStudentSheet'

interface Pending extends DeletableStudent { field: string; course: string; deployment_area: string; sex: string }
interface ResetRequest { id: string; lrn: string; reason: string; requested_at: string; student_name: string }

export default function TeacherApprovals({ onChanged }: { onChanged: () => void }) {
  const { user } = useAuth()
  const isAdmin = user?.role === 'Admin'
  const [tab, setTab] = useState<'students' | 'resets' | 'teachers'>('students')
  const [loading, setLoading] = useState(true)
  const [students, setStudents] = useState<Pending[]>([])
  const [allNames, setAllNames] = useState<Map<string, number>>(new Map())
  const [teachers, setTeachers] = useState<any[]>([])
  const [resets, setResets] = useState<ResetRequest[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<Pending | null>(null)
  const [resetFor, setResetFor] = useState<ResetRequest | null>(null)
  const [newPw, setNewPw] = useState('')
  const [resetting, setResetting] = useState(false)

  const load = async () => {
    setLoading(true)
    const [st, all, rr] = await Promise.all([
      supabase.from('students').select('lrn, first_name, last_name, middle_name, section, status, field, course, deployment_area, sex').eq('status', 'Pending').order('last_name'),
      supabase.from('students').select('first_name, last_name, status').neq('status', 'Rejected'),
      supabase.from('password_reset_requests').select('*, students(first_name, last_name)').eq('status', 'Pending').order('requested_at'),
    ])
    setStudents(st.data ?? [])
    const m = new Map<string, number>()
    for (const s of all.data ?? []) { const k = `${normalizeName(s.last_name)}|${normalizeName(s.first_name)}`; m.set(k, (m.get(k) ?? 0) + 1) }
    setAllNames(m)
    setResets((rr.data ?? []).map((r: any) => ({ id: r.id, lrn: r.lrn, reason: r.reason, requested_at: r.requested_at, student_name: r.students ? `${r.students.last_name}, ${r.students.first_name}` : r.lrn })))
    if (isAdmin) {
      const { data } = await supabase.from('teachers').select('email, role, status, created_at').eq('status', 'Pending')
      setTeachers(data ?? [])
    }
    setLoading(false)
    onChanged()
  }
  useEffect(() => { load() }, [])

  const act = async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    try { await fn(); await load() } catch (err: any) { alert('Error: ' + err.message) } finally { setBusy(null) }
  }

  const doReset = async () => {
    if (!resetFor) return
    if (newPw.length < 6) { alert('Dapat hindi bababa sa 6 characters ang password.'); return }
    setResetting(true)
    try {
      const { error } = await supabase.rpc('reset_student_password', { p_lrn: resetFor.lrn, p_new_password: newPw })
      if (error) throw error
      alert(`Na-reset ang password.\n\nLRN: ${resetFor.lrn}\nBagong password: ${newPw}\n\nSabihin ito sa estudyante. Papalitan niya ito pagka-login.`)
      setResetFor(null)
      setNewPw('')
      load()
    } catch (err: any) { alert('Error: ' + err.message) } finally { setResetting(false) }
  }

  const isDup = (s: Pending) => (allNames.get(`${normalizeName(s.last_name)}|${normalizeName(s.first_name)}`) ?? 0) > 1

  const options = [
    { value: 'students' as const, label: <>Students {students.length > 0 && <span className="chip bg-red-600 text-white">{students.length}</span>}</> },
    { value: 'resets' as const, label: <>Password {resets.length > 0 && <span className="chip bg-amber-500 text-white">{resets.length}</span>}</> },
    ...(isAdmin ? [{ value: 'teachers' as const, label: <>Teachers {teachers.length > 0 && <span className="chip bg-red-600 text-white">{teachers.length}</span>}</> }] : []),
  ]

  return (
    <Screen title="Approvals" subtitle="Bagong registration at password reset" wide>
      <Segmented value={tab} onChange={setTab} options={options} />

      {loading ? <Loading /> : tab === 'students' ? (
        students.length === 0 ? <Card><Empty icon={<UserCheck size={22} />} title="Walang naghihintay">Lalabas dito ang mga bagong nag-register.</Empty></Card> : (
          <div className="grid gap-3 md:grid-cols-2">
            {students.map(s => (
              <Card key={s.lrn} className="space-y-3">
                <div>
                  <p className="font-bold text-ink">{s.last_name}, {s.first_name} {s.middle_name ? s.middle_name.charAt(0) + '.' : ''}</p>
                  <p className="text-xs text-ink-mute font-mono">{s.lrn}</p>
                  <p className="text-xs text-ink-soft mt-1">{s.section} • {s.sex} • {s.course} • {s.deployment_area}</p>
                  {isDup(s) && <p className="mt-2 chip bg-amber-100 text-amber-700"><AlertTriangle size={11} /> May kaparehong pangalan na ibang LRN</p>}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => act(s.lrn, () => updateStatus('students', 'lrn', s.lrn, 'Approved'))} disabled={busy === s.lrn} className="btn-primary flex-1">{busy === s.lrn ? <Spinner /> : <CheckCircle2 size={16} />} Approve</button>
                  <button onClick={() => { if (confirm('I-reject ang registration na ito?')) act(s.lrn, () => updateStatus('students', 'lrn', s.lrn, 'Rejected')) }} disabled={busy === s.lrn} className="btn-secondary flex-1"><XCircle size={16} /> Reject</button>
                  <button onClick={() => setToDelete(s)} className="btn-ghost w-11 px-0 text-red-600" aria-label="Burahin"><Trash2 size={16} /></button>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : tab === 'resets' ? (
        resets.length === 0 ? <Card><Empty icon={<KeyRound size={22} />} title="Walang password reset request" /></Card> : (
          <div className="grid gap-3 md:grid-cols-2">
            {resets.map(r => (
              <Card key={r.id} className="space-y-3">
                <div>
                  <p className="font-bold text-ink">{r.student_name}</p>
                  <p className="text-xs text-ink-mute"><span className="font-mono">{r.lrn}</span> • {new Date(r.requested_at).toLocaleString('en-PH')}</p>
                  <p className="text-sm text-ink-soft mt-1.5">{r.reason || 'Walang dahilan'}</p>
                </div>
                <button onClick={() => { setResetFor(r); setNewPw('') }} className="btn-primary w-full"><KeyRound size={16} /> Mag-set ng bagong password</button>
              </Card>
            ))}
          </div>
        )
      ) : (
        teachers.length === 0 ? <Card><Empty icon={<UserCheck size={22} />} title="Walang teacher na naghihintay" /></Card> : (
          <div className="grid gap-3 md:grid-cols-2">
            {teachers.map(t => (
              <Card key={t.email} className="space-y-3">
                <div><p className="font-bold text-ink break-all">{t.email}</p><p className="text-xs text-ink-mute">{t.role} • {new Date(t.created_at).toLocaleDateString()}</p></div>
                <div className="flex gap-2">
                  <button onClick={() => act(t.email, () => updateStatus('teachers', 'email', t.email, 'Approved'))} disabled={busy === t.email} className="btn-primary flex-1"><CheckCircle2 size={16} /> Approve</button>
                  <button onClick={() => { if (confirm('I-reject ang teacher na ito?')) act(t.email, () => updateStatus('teachers', 'email', t.email, 'Rejected')) }} className="btn-secondary flex-1"><XCircle size={16} /> Reject</button>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      <Sheet open={!!resetFor} onClose={() => setResetFor(null)} title="Bagong password" subtitle={resetFor ? `${resetFor.student_name} • ${resetFor.lrn}` : ''} size="sm"
        footer={<><button onClick={() => setResetFor(null)} className="btn-ghost">Cancel</button><button onClick={doReset} disabled={resetting || newPw.length < 6} className="btn-primary">{resetting ? <Spinner /> : 'I-save'}</button></>}>
        <div className="space-y-3">
          <Field label="Bagong password" hint="Hindi bababa sa 6 characters. Papalitan ito ng estudyante pagka-login.">
            <input value={newPw} onChange={e => setNewPw(e.target.value)} className="input font-mono" placeholder="Hal. Juan123!" autoFocus />
          </Field>
          <Banner tone="info">Sabihin nang personal ang password sa estudyante.</Banner>
        </div>
      </Sheet>

      <DeleteStudentSheet student={toDelete} onClose={() => setToDelete(null)} onDeleted={() => load()} />
    </Screen>
  )
}
