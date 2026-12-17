import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { AttendanceRow } from '../lib/dtr'
import { cachedSettings, loadSettings } from '../lib/settings'
import { loadMyStudentRow, fullName, StudentRow } from '../lib/student'
import { SYNC_EVENT } from '../lib/sync'
import DtrPanel, { dtrFileBase } from '../components/DtrPanel'
import { Banner, Loading, Screen } from '../components/ui'

export default function StudentDTR() {
  const { user } = useAuth()
  const [records, setRecords] = useState<AttendanceRow[]>([])
  const [me, setMe] = useState<StudentRow | null>(null)
  const [settings, setSettings] = useState(cachedSettings())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    if (!user) return
    setLoading(true)
    setError('')
    const [s, row] = await Promise.all([loadSettings(), loadMyStudentRow(user.id)])
    setSettings(s)
    setMe(row)
    const { data, error } = await supabase.from('attendance')
      .select('date, morning_in, morning_out, afternoon_in, afternoon_out')
      .eq('lrn', user.id).order('date', { ascending: true })
    if (error) setError(navigator.onLine ? 'Hindi ma-load ang attendance: ' + error.message : 'Offline ka. Kailangan ng internet para makita ang DTR.')
    else setRecords(data ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [user?.id])
  useEffect(() => {
    window.addEventListener(SYNC_EVENT, load)
    return () => window.removeEventListener(SYNC_EVENT, load)
  }, [user?.id])

  const name = me ? fullName(me) : (user?.name || '')

  return (
    <Screen title="Daily Time Record" subtitle="CS Form No. 48" right={<button onClick={load} aria-label="I-refresh" className="w-10 h-10 rounded-full flex items-center justify-center text-ink-soft hover:bg-black/5"><RefreshCw size={18} /></button>}>
      {error && <Banner tone="warn">{error}</Banner>}
      {loading ? <Loading /> : (
        <DtrPanel records={records} settings={settings} name={name} fileBase={dtrFileBase(me?.last_name, me?.first_name) || user!.id} />
      )}
      <p className="text-xs text-ink-mute text-center px-6">Ang mga time in/out na hindi pa na-sync ay lalabas dito pagkatapos maipadala.</p>
    </Screen>
  )
}
