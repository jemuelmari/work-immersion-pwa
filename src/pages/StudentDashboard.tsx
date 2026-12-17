import { useState, useEffect, useRef, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import { Menu, BookOpenCheck, Wifi, WifiOff, RefreshCw, BookOpen, FolderCheck, Sun, Moon, AlertTriangle, Trash2, CalendarClock, CheckCircle2, Camera, Megaphone, ChevronRight, Clock } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { AttendanceAction, ACTION_FIELD, AttendanceQueueItem, FileQueueItem } from '../lib/db'
import { manilaDate } from '../lib/constants'
import { cachedSettings, loadSettings, to12h } from '../lib/settings'
import { groupByMonth } from '../lib/dtr'
import {
  queueAttendance, getQueuedForDate, getQueueCounts, syncAll, retryFailed,
  discardAttendanceItem, discardFileItem, SYNC_EVENT,
} from '../lib/sync'
import { Banner, Card, ProgressBar, Screen, Spinner } from '../components/ui'

type DayRecord = Partial<Record<'morning_in' | 'morning_out' | 'afternoon_in' | 'afternoon_out', string | null>>
type FailedItem = AttendanceQueueItem | FileQueueItem

const ACTION_LABEL: Record<AttendanceAction, string> = {
  MORNING_IN: 'Morning Time In',
  MORNING_OUT: 'Morning Time Out',
  AFTERNOON_IN: 'Afternoon Time In',
  AFTERNOON_OUT: 'Afternoon Time Out',
}

const toTimeString = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(iso))

const formatTime = (t?: string | null) => {
  if (!t) return '—'
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`
}

export default function StudentDashboard({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { user, logout } = useAuth()
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [time, setTime] = useState(new Date())
  const [pendingCount, setPendingCount] = useState(0)
  const [failedItems, setFailedItems] = useState<FailedItem[]>([])
  const [isSyncing, setIsSyncing] = useState(false)
  const [renderedHours, setRenderedHours] = useState<number | null>(null)
  const [settings, setSettings] = useState(cachedSettings())
  const [announcement, setAnnouncement] = useState<{ title: string; body: string } | null>(null)

  // Ang record ngayong araw = galing server + mga naka-queue pa sa device
  const [serverRecord, setServerRecord] = useState<DayRecord | null>(null)
  const [queuedRecord, setQueuedRecord] = useState<DayRecord>({})
  const [cameraMode, setCameraMode] = useState<AttendanceAction>('MORNING_IN')

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const today = manilaDate(time)
  useEffect(() => { loadSettings().then(setSettings) }, [])

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000)
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      streamRef.current?.getTracks().forEach(t => t.stop())
    }
  }, [])

  const refreshLocal = useCallback(async () => {
    if (!user?.id) return
    const date = manilaDate()
    const queued = await getQueuedForDate(user.id, date)
    const rec: DayRecord = {}
    for (const item of queued) {
      if (item.status === 'pending') rec[ACTION_FIELD[item.action]] = toTimeString(item.capturedAt)
    }
    setQueuedRecord(rec)
    const counts = await getQueueCounts(user.id)
    setPendingCount(counts.pending)
    setFailedItems(counts.failed)
  }, [user?.id])

  const refreshServer = useCallback(async () => {
    if (!user?.id || !navigator.onLine) return
    const date = manilaDate()
    const { data } = await supabase
      .from('attendance')
      .select('morning_in, morning_out, afternoon_in, afternoon_out')
      .eq('lrn', user.id)
      .eq('date', date)
      .maybeSingle()
    setServerRecord(data ?? null)

    const { data: all } = await supabase.from('attendance').select('date, morning_in, morning_out, afternoon_in, afternoon_out').eq('lrn', user.id)
    const st = await loadSettings()
    setRenderedHours(groupByMonth(all ?? [], st).reduce((t, m) => t + m.totalWorkedMin, 0) / 60)

    const { data: annData } = await supabase.from('announcements').select('title, body').order('created_at', { ascending: false }).limit(1)
    setAnnouncement(annData && annData.length > 0 ? annData[0] : null)
  }, [user?.id])

  // Unang load, pagbalik ng internet, pagpalit ng araw
  useEffect(() => { refreshLocal(); refreshServer() }, [isOnline, today, refreshLocal, refreshServer])

  // Tuwing matapos ang background sync
  useEffect(() => {
    const onSync = () => { refreshLocal(); refreshServer() }
    window.addEventListener(SYNC_EVENT, onSync)
    return () => window.removeEventListener(SYNC_EVENT, onSync)
  }, [refreshLocal, refreshServer])

  const record: DayRecord = {
    morning_in: serverRecord?.morning_in || queuedRecord.morning_in,
    morning_out: serverRecord?.morning_out || queuedRecord.morning_out,
    afternoon_in: serverRecord?.afternoon_in || queuedRecord.afternoon_in,
    afternoon_out: serverRecord?.afternoon_out || queuedRecord.afternoon_out,
  }

  const getButtonState = (): AttendanceAction | 'COMPLETED' => {
    if (!record.morning_in) return 'MORNING_IN'
    if (!record.morning_out) return 'MORNING_OUT'
    if (!record.afternoon_in) return 'AFTERNOON_IN'
    if (!record.afternoon_out) return 'AFTERNOON_OUT'
    return 'COMPLETED'
  }
  const currentState = getButtonState()

  const handleSyncNow = async () => {
    setIsSyncing(true)
    const result = await retryFailed(user!.id)
    setIsSyncing(false)
    if (result.offline) alert('Walang internet o hindi maabot ang server. Kusang magsi-sync kapag bumalik ang internet.')
  }

  const handleDiscard = async (item: FailedItem) => {
    if (!confirm('Burahin ang item na ito sa device? Hindi na ito maipapadala.')) return
    if ('action' in item) await discardAttendanceItem(item.id!)
    else await discardFileItem(item.id!)
  }

  const startCamera = async (mode: AttendanceAction) => {
    setCameraMode(mode)
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } } })
      streamRef.current = mediaStream
      setIsCameraOpen(true)
      setTimeout(() => { if (videoRef.current) videoRef.current.srcObject = mediaStream }, 100)
    } catch {
      alert('Hindi ma-access ang camera. Payagan ang camera permission sa browser settings.')
    }
  }

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    setIsCameraOpen(false)
  }

  const captureImage = async () => {
    if (!videoRef.current || !canvasRef.current || !user?.id || isSaving) return
    setIsSaving(true)
    const video = videoRef.current
    const canvas = canvasRef.current
    const maxSize = 640
    const scale = Math.min(1, maxSize / Math.max(video.videoWidth || maxSize, video.videoHeight || maxSize))
    canvas.width = Math.round((video.videoWidth || maxSize) * scale)
    canvas.height = Math.round((video.videoHeight || maxSize) * scale)
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.6))
    stopCamera()

    // Litrato lang sa Morning In at Afternoon Out (gaya ng dati)
    const needsPhoto = cameraMode === 'MORNING_IN' || cameraMode === 'AFTERNOON_OUT'
    try {
      await queueAttendance(user.id, cameraMode, needsPhoto ? blob : null)
      await refreshLocal()
      syncAll().catch(console.error) // ipadala agad kung online
    } catch (err: any) {
      alert('Hindi na-save ang attendance: ' + (err?.message || err))
    } finally {
      setIsSaving(false)
    }
  }

  const isQueued = (field: keyof DayRecord) => !serverRecord?.[field] && !!queuedRecord[field]

  const firstName = user?.name.split(' ')[0] || ''
  const nextLabel = currentState === 'COMPLETED' ? '' : ACTION_LABEL[currentState]
  const NEXT_STYLE: Record<AttendanceAction, { icon: JSX.Element; cls: string }> = {
    MORNING_IN: { icon: <Sun size={26} />, cls: 'bg-primary hover:bg-primary-700' },
    MORNING_OUT: { icon: <Sun size={26} />, cls: 'bg-amber-500 hover:bg-amber-700' },
    AFTERNOON_IN: { icon: <Moon size={26} />, cls: 'bg-primary hover:bg-primary-700' },
    AFTERNOON_OUT: { icon: <Moon size={26} />, cls: 'bg-ink hover:bg-black' },
  }
  const hoursPct = renderedHours === null ? 0 : (renderedHours / settings.required_hours) * 100

  return (
    <Screen
      title={`Hi, ${firstName}!`}
      subtitle={user?.section}
      right={<div className="flex items-center gap-1"><span className={`chip ${isOnline ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}{isOnline ? 'Online' : 'Offline'}</span><button onClick={() => onNavigate('more')} aria-label="More" className="md:hidden w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-ink-soft hover:bg-black/5"><Menu size={20} /></button></div>}
    >
      {!isOnline && <Banner tone="warn">Offline ka. Puwede ka pa ring mag-time in/out; kusang ipapadala kapag may internet na.</Banner>}
      {isSyncing && <Banner tone="info"><span className="inline-flex items-center gap-2"><Spinner size={14} /> Nagsi-sync...</span></Banner>}

      {/* ORAS AT TIME IN/OUT */}
      <Card padded={false} className="overflow-hidden">
        <div className="bg-primary text-white px-5 pt-5 pb-6">
          <p className="text-white/70 text-sm font-medium">{time.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'Asia/Manila' })}</p>
          <p className="text-5xl font-extrabold tracking-tight mt-1 tabular-nums">
            {time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' })}
          </p>
          <p className="text-white/70 text-xs mt-2">Official hours: {to12h(settings.am_in)}–{to12h(settings.am_out)}, {to12h(settings.pm_in)}–{to12h(settings.pm_out)}</p>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {isCameraOpen ? (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-square w-full max-w-[320px] mx-auto">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover -scale-x-100" />
                <span className="absolute top-2 left-2 chip bg-black/60 text-white">{ACTION_LABEL[cameraMode]}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={stopCamera} className="btn-secondary min-h-[52px]">Cancel</button>
                <button onClick={captureImage} disabled={isSaving} className="btn-primary min-h-[52px]"><Camera size={18} /> Capture</button>
              </div>
            </div>
          ) : currentState === 'COMPLETED' ? (
            <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 text-emerald-800 px-4 py-4">
              <CheckCircle2 size={28} className="shrink-0" />
              <div><p className="font-bold">Kumpleto na ngayong araw</p><p className="text-sm text-emerald-700">Huwag kalimutang isulat ang diary mo.</p></div>
            </div>
          ) : (
            <button onClick={() => startCamera(currentState)} className={`w-full rounded-2xl text-white min-h-[72px] px-5 flex items-center gap-4 transition-colors ${NEXT_STYLE[currentState].cls}`}>
              <span className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center">{NEXT_STYLE[currentState].icon}</span>
              <span className="text-left flex-1">
                <span className="block text-lg font-bold">{nextLabel}</span>
                <span className="block text-xs text-white/75">{currentState === 'MORNING_IN' || currentState === 'AFTERNOON_OUT' ? 'May kasamang selfie' : 'I-tap para mag-record'}</span>
              </span>
              <ChevronRight size={22} />
            </button>
          )}

          <div className="grid grid-cols-4 gap-2">
            {([['morning_in', 'AM In'], ['morning_out', 'AM Out'], ['afternoon_in', 'PM In'], ['afternoon_out', 'PM Out']] as const).map(([f, label]) => (
              <div key={f} className={`rounded-xl px-2 py-2.5 text-center ${record[f] ? 'bg-primary-50' : 'bg-paper'}`}>
                <p className="text-[11px] font-semibold text-ink-mute">{label}</p>
                <p className={`text-sm font-bold tabular-nums ${record[f] ? 'text-primary-700' : 'text-ink-mute'}`}>{formatTime(record[f])}</p>
                {isQueued(f) && <p className="text-[10px] text-amber-700 font-semibold">hindi pa sync</p>}
              </div>
            ))}
          </div>
        </div>
      </Card>

      {announcement && (
        <Card className="border-l-4 border-l-amber-500">
          <div className="flex gap-3">
            <Megaphone size={20} className="text-amber-500 shrink-0 mt-0.5" />
            <div className="min-w-0"><p className="font-bold text-ink">{announcement.title}</p><p className="text-sm text-ink-soft whitespace-pre-wrap mt-0.5">{announcement.body}</p></div>
          </div>
        </Card>
      )}

      {/* PROGRESS */}
      <button onClick={() => onNavigate('dtr')} className="card p-4 sm:p-5 w-full text-left">
        <div className="flex items-end justify-between mb-2">
          <div>
            <p className="section-title">Rendered hours</p>
            <p className="text-2xl font-extrabold text-ink mt-1 tabular-nums">{renderedHours === null ? '—' : renderedHours.toFixed(1)} <span className="text-sm font-semibold text-ink-mute">/ {settings.required_hours} hrs</span></p>
          </div>
          <span className="text-sm font-semibold text-primary inline-flex items-center">DTR <ChevronRight size={16} /></span>
        </div>
        <ProgressBar value={hoursPct} tone={hoursPct >= 100 ? 'done' : 'primary'} />
      </button>

      <div className="grid grid-cols-3 gap-3">
        {[
          { id: 'modules', label: 'Modules', icon: <BookOpenCheck size={22} /> },
          { id: 'diary', label: 'Diary', icon: <BookOpen size={22} /> },
          { id: 'files', label: 'Requirements', icon: <FolderCheck size={22} /> },
        ].map(b => (
          <button key={b.id} onClick={() => onNavigate(b.id)} className="card p-3 flex flex-col items-center gap-2 min-h-[92px] justify-center hover:border-primary-200">
            <span className="w-10 h-10 rounded-xl bg-primary-50 text-primary-700 flex items-center justify-center">{b.icon}</span>
            <span className="text-xs font-bold text-ink">{b.label}</span>
          </button>
        ))}
      </div>

      {(pendingCount > 0 || failedItems.length > 0) && (
        <Card className="space-y-3">
          <div className="flex items-center gap-3">
            <Clock size={20} className="shrink-0 text-amber-500" />
            <p className="flex-1 text-sm text-ink-soft">
              {pendingCount > 0 && <>May <strong>{pendingCount}</strong> na hindi pa na-sync. </>}
              {failedItems.length > 0 && <>May <strong>{failedItems.length}</strong> na pumalpak.</>}
            </p>
            <button onClick={handleSyncNow} disabled={!isOnline || isSyncing} className="btn-soft btn-sm"><RefreshCw size={14} /> Sync</button>
          </div>
          {failedItems.map(item => (
            <div key={('action' in item ? 'a' : 'f') + item.id} className="rounded-xl bg-red-50 border border-red-100 p-3 flex items-start gap-2 text-red-800">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <div className="flex-1 text-xs min-w-0">
                <p className="font-bold">
                  {'action' in item
                    ? `${ACTION_LABEL[item.action]} — ${new Date(item.capturedAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}`
                    : `${item.requirementName} (${item.fileName})`}
                </p>
                <p className="break-words">{item.error}</p>
              </div>
              <button onClick={() => handleDiscard(item)} aria-label="Burahin" className="w-9 h-9 -m-1 flex items-center justify-center text-red-500"><Trash2 size={16} /></button>
            </div>
          ))}
        </Card>
      )}

      <canvas ref={canvasRef} className="hidden" />
    </Screen>
  )
}
