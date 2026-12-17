import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { AppSettings, cachedSettings, loadSettings, saveSettings, officialHoursShort } from '../lib/settings'
import { Banner, Card, Field, Loading, Screen, SectionHeader, Spinner } from '../components/ui'

export default function TeacherSettings({ onBack }: { onBack: () => void }) {
  const [s, setS] = useState<AppSettings>(cachedSettings())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState({ type: '', text: '' })

  useEffect(() => { loadSettings().then(x => { setS(x); setLoading(false) }) }, [])
  const set = (patch: Partial<AppSettings>) => setS({ ...s, ...patch })

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (s.am_in >= s.am_out || s.pm_in >= s.pm_out || s.am_out > s.pm_in) { setMsg({ type: 'error', text: 'I-check ang official hours: dapat sunod-sunod ang AM In, AM Out, PM In, PM Out.' }); return }
    setSaving(true)
    setMsg({ type: '', text: '' })
    try { await saveSettings(s); setMsg({ type: 'success', text: 'Na-save. Gagamitin ito sa DTR at Diary ng lahat.' }) }
    catch (err: any) { setMsg({ type: 'error', text: err.message }) }
    finally { setSaving(false); window.scrollTo(0, 0) }
  }

  return (
    <Screen title="Settings" subtitle="Para sa DTR at headers ng mga file" onBack={onBack}>
      {loading ? <Loading /> : (
        <form onSubmit={save} className="space-y-4">
          {msg.text && <Banner tone={msg.type === 'success' ? 'success' : 'error'}>{msg.text}</Banner>}
          <SectionHeader title="Paaralan" />
          <Card className="space-y-4">
            <Field label="Pangalan ng paaralan"><input required className="input" value={s.school_name} onChange={e => set({ school_name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="School year"><input required className="input" value={s.school_year} onChange={e => set({ school_year: e.target.value })} placeholder="2026-2027" /></Field>
              <Field label="Kailangang oras" hint="Hal. 80"><input required type="number" min={1} className="input" value={s.required_hours} onChange={e => set({ required_hours: Number(e.target.value) })} /></Field>
            </div>
          </Card>
          <SectionHeader title="Official hours (CS Form 48)" />
          <Card className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="A.M. arrival"><input type="time" required className="input" value={s.am_in} onChange={e => set({ am_in: e.target.value })} /></Field>
              <Field label="A.M. departure"><input type="time" required className="input" value={s.am_out} onChange={e => set({ am_out: e.target.value })} /></Field>
              <Field label="P.M. arrival"><input type="time" required className="input" value={s.pm_in} onChange={e => set({ pm_in: e.target.value })} /></Field>
              <Field label="P.M. departure"><input type="time" required className="input" value={s.pm_out} onChange={e => set({ pm_out: e.target.value })} /></Field>
            </div>
            <Field label="Saturdays" hint='Isusulat sa "Saturdays" ng form. Hal. "8:00-12:00" o "—" kung walang pasok.'><input className="input" value={s.saturdays} onChange={e => set({ saturdays: e.target.value })} /></Field>
            <p className="text-sm text-ink-soft">Lalabas sa form: <b>Regular Days {officialHoursShort(s)}</b>. Dito rin binibilang ang undertime (late at maagang pag-alis).</p>
          </Card>
          <button type="submit" disabled={saving} className="btn-primary w-full min-h-[50px]">{saving ? <Spinner /> : <Save size={18} />} I-save</button>
        </form>
      )}
    </Screen>
  )
}
