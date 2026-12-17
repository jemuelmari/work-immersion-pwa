import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { db } from '../lib/db'
import { REQUIREMENTS, RequirementDef } from '../lib/constants'
import { openFile, getFileUrlMap } from '../lib/files'
import { uploadRequirement, syncRequirementFiles, SYNC_EVENT } from '../lib/sync'
import { cachedSettings, loadSettings } from '../lib/settings'
import { loadMyStudentRow } from '../lib/student'
import { Upload, FileText, CheckCircle2, Circle, Clock, Files, BookCopy } from 'lucide-react'
import { Banner, Card, Loading, ProgressBar, Screen, SectionHeader, Spinner } from '../components/ui'

interface RequirementRow extends RequirementDef {
  status: 'Uploaded' | 'Queued' | 'Missing'
  file_url: string | null
  file_name: string | null
}

export default function StudentRequirements() {
  const { user } = useAuth()
  const [requirements, setRequirements] = useState<RequirementRow[]>([])
  const [loading, setLoading] = useState(true)
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [links, setLinks] = useState<Record<string, string>>({})
  const [merging, setMerging] = useState<string | null>(null)

  const fetchRequirements = useCallback(async () => {
    if (!user?.id) return
    const queued = await db.fileQueue.where('lrn').equals(user.id).toArray()
    let data: any[] | null = null
    if (navigator.onLine) {
      const res = await supabase.from('requirements').select('requirement_name, status, file_url, file_name').eq('lrn', user.id)
      data = res.data
    }
    setRequirements(REQUIREMENTS.map(def => {
      const existing = data?.find(d => d.requirement_name === def.name)
      const inQueue = queued.find(q => q.requirementName === def.name && q.status !== 'failed')
      return {
        ...def,
        status: existing?.status === 'Uploaded' ? 'Uploaded' : inQueue ? 'Queued' : 'Missing',
        file_url: existing?.file_url || null,
        file_name: existing?.file_name || inQueue?.fileName || null,
      }
    }))
    setLoading(false)
    if (data) getFileUrlMap('requirements_files', data, (d: any) => d.requirement_name, (d: any) => d.file_url).then(setLinks)
  }, [user?.id])

  useEffect(() => { fetchRequirements() }, [fetchRequirements])
  useEffect(() => {
    const on = () => { setIsOnline(true); fetchRequirements() }
    const off = () => setIsOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    window.addEventListener(SYNC_EVENT, fetchRequirements)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      window.removeEventListener(SYNC_EVENT, fetchRequirements)
    }
  }, [fetchRequirements])

  const queueFile = async (reqName: string, file: File) => {
    await db.fileQueue.add({ lrn: user!.id, requirementName: reqName, fileBlob: file, fileName: file.name, status: 'pending', createdAt: new Date().toISOString() })
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, reqName: string) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !user?.id) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) { alert('PDF lang ang puwedeng i-upload.'); return }
    if (file.size > 5 * 1024 * 1024) { alert('Hanggang 5 MB lang ang file. Paliitin muna ang PDF.'); return }
    setUploadingId(reqName)
    try {
      if (navigator.onLine) await uploadRequirement(user.id, reqName, file, file.name)
      else {
        await queueFile(reqName, file)
        alert('Offline ka. Naka-save muna ang file sa device at kusang ipapadala kapag may internet na.')
      }
    } catch (err: any) {
      if (!navigator.onLine || /fetch|network/i.test(err?.message || '')) {
        await queueFile(reqName, file)
        alert('Naputol ang internet. Naka-save ang file sa device at ipapadala mamaya.')
        syncRequirementFiles().catch(console.error)
      } else {
        alert('Upload error: ' + (err?.message || err))
      }
    } finally {
      setUploadingId(null)
      fetchRequirements()
    }
  }

  const handleMerge = async (withRecords: boolean) => {
    if (!user) return
    const me = await loadMyStudentRow(user.id)
    if (!me) { alert('Hindi ma-load ang profile. I-check ang internet.'); return }
    try {
      const { downloadMergedRequirements } = await import('../lib/portfolio')
      const failed = await downloadMergedRequirements(me, await loadSettings().catch(() => cachedSettings()), withRecords, setMerging)
      if (failed.length) alert('Hindi naisama (buksan nang hiwalay):\n' + failed.join('\n'))
    } catch (err: any) {
      alert(err?.message || String(err))
    } finally {
      setMerging(null)
    }
  }

  const uploadedCount = requirements.filter(r => r.status === 'Uploaded').length
  const pct = Math.round((uploadedCount / REQUIREMENTS.length) * 100)

  const renderRow = (req: RequirementRow) => (
    <div key={req.name} className="px-4 py-3.5 flex items-center gap-3">
      {req.status === 'Uploaded' ? <CheckCircle2 className="text-emerald-500 shrink-0" size={22} />
        : req.status === 'Queued' ? <Clock className="text-amber-500 shrink-0" size={22} />
        : <Circle className="text-line shrink-0" size={22} />}
      <div className="flex-1 min-w-0">
        <p className={`text-[15px] font-semibold leading-snug ${req.status === 'Missing' ? 'text-ink-soft' : 'text-ink'}`}>{req.label}</p>
        {req.status === 'Uploaded' ? (
          links[req.name]
            ? <a href={links[req.name]} target="_blank" rel="noopener noreferrer" className="text-xs text-primary font-semibold inline-flex items-center gap-1 mt-0.5"><FileText size={12} /> Tingnan ang PDF</a>
            : <button onClick={() => openFile('requirements_files', req.file_url)} className="text-xs text-primary font-semibold inline-flex items-center gap-1 mt-0.5"><FileText size={12} /> Tingnan ang PDF</button>
        ) : req.status === 'Queued' ? <p className="text-xs text-amber-700 mt-0.5">Nasa device pa; ipapadala kapag may internet</p>
          : <p className="text-xs text-ink-mute mt-0.5">{req.hint}</p>}
      </div>
      <label className={`shrink-0 ${req.status === 'Missing' ? 'btn-primary' : 'btn-secondary'} btn-sm ${uploadingId ? 'pointer-events-none opacity-60' : 'cursor-pointer'}`}>
        {uploadingId === req.name ? <Spinner size={14} /> : <Upload size={14} />}
        {req.status === 'Missing' ? 'Upload' : 'Palitan'}
        <input type="file" accept="application/pdf" className="hidden" onChange={(e) => handleUpload(e, req.name)} disabled={!!uploadingId} />
      </label>
    </div>
  )

  return (
    <Screen title="Requirements" subtitle={`${uploadedCount} sa ${REQUIREMENTS.length} ang naka-upload`}>
      {!isOnline && <Banner tone="warn">Offline ka. Ang upload ay ipapadala kapag may internet na.</Banner>}

      <Card>
        <div className="flex items-end justify-between mb-2">
          <p className="section-title">Progress</p>
          <p className={`text-2xl font-extrabold tabular-nums ${pct === 100 ? 'text-emerald-600' : 'text-primary'}`}>{pct}%</p>
        </div>
        <ProgressBar value={pct} tone={pct === 100 ? 'done' : 'primary'} />
        <p className="text-xs text-ink-mute mt-2">PDF lang, hanggang 5 MB bawat file. Ang DTR at Diary ay galing na mismo sa app, hindi na kailangang i-upload.</p>
      </Card>

      {loading ? <Loading /> : (
        <>
          <SectionHeader title="Pre-immersion credentials" />
          <Card padded={false} className="divide-y divide-line">{requirements.filter(r => r.group === 'pre').map(renderRow)}</Card>
          <SectionHeader title="Portfolio outputs" />
          <Card padded={false} className="divide-y divide-line">{requirements.filter(r => r.group === 'portfolio').map(renderRow)}</Card>
        </>
      )}

      <Card className="space-y-3">
        <p className="font-bold text-ink">I-download bilang iisang PDF</p>
        <p className="text-sm text-ink-soft">May cover page at listahan ng laman, sunod-sunod ayon sa checklist.</p>
        {merging && <Banner tone="info"><span className="inline-flex items-center gap-2"><Spinner size={14} /> {merging}</span></Banner>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button onClick={() => handleMerge(false)} disabled={!!merging || !isOnline || uploadedCount === 0} className="btn-secondary min-h-[50px]"><Files size={18} /> Requirements lang</button>
          <button onClick={() => handleMerge(true)} disabled={!!merging || !isOnline} className="btn-primary min-h-[50px]"><BookCopy size={18} /> Buong portfolio</button>
        </div>
        <p className="text-xs text-ink-mute">Ang "Buong portfolio" ay may kasamang DTR at Diary.</p>
      </Card>
    </Screen>
  )
}
