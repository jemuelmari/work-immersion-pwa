import { useEffect, useMemo, useState } from 'react'
import { Search, Download, Pencil, Trash2, AlertTriangle, ChevronRight, Users, SlidersHorizontal } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { SECTIONS, normalizeName } from '../lib/constants'
import { downloadCsv } from '../lib/csv'
import { Banner, Card, Empty, Field, Loading, Screen, Sheet, Spinner, Stat } from '../components/ui'
import DeleteStudentSheet from '../components/DeleteStudentSheet'

export interface StudentSummary {
  lrn: string; first_name: string; last_name: string; middle_name: string; section: string; status: string
  field: string; course: string; deployment_area: string; sex: string
}

export default function TeacherDashboard({ onOpenRecord }: { onOpenRecord: (s: StudentSummary) => void }) {
  const [students, setStudents] = useState<StudentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [section, setSection] = useState('All')
  const [sex, setSex] = useState('All')
  const [dupOnly, setDupOnly] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [editing, setEditing] = useState<StudentSummary | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [toDelete, setToDelete] = useState<StudentSummary | null>(null)

  const fetchStudents = async () => {
    setLoading(true)
    const { data, error } = await supabase.from('students')
      .select('lrn, first_name, last_name, middle_name, section, status, field, course, deployment_area, sex')
      .order('last_name', { ascending: true })
    if (error) setError('Hindi ma-load ang mga estudyante: ' + error.message)
    else setStudents(data ?? [])
    setLoading(false)
  }
  useEffect(() => { fetchStudents() }, [])

  const approved = students.filter(s => s.status === 'Approved')
  const nameKey = (s: StudentSummary) => `${normalizeName(s.last_name)}|${normalizeName(s.first_name)}`
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    students.filter(s => s.status !== 'Rejected').forEach(s => m.set(nameKey(s), (m.get(nameKey(s)) ?? 0) + 1))
    return m
  }, [students])
  const isDup = (s: StudentSummary) => (counts.get(nameKey(s)) ?? 0) > 1
  const dupCount = approved.filter(isDup).length

  const filtered = approved.filter(s => {
    const q = search.toLowerCase()
    return ((s.last_name || '').toLowerCase().includes(q) || (s.first_name || '').toLowerCase().includes(q) || (s.lrn || '').includes(search))
      && (section === 'All' || s.section === section)
      && (sex === 'All' || s.sex === sex)
      && (!dupOnly || isDup(s))
  }).sort((a, b) => (a.sex || '').localeCompare(b.sex || '') || (a.last_name || '').localeCompare(b.last_name || '') || (a.first_name || '').localeCompare(b.first_name || ''))

  const bySection = SECTIONS.map(sec => ({ sec, n: approved.filter(s => s.section === sec).length }))

  const exportList = () => {
    const rows: unknown[][] = [['LRN', 'Last Name', 'First Name', 'Middle Name', 'Sex', 'Section', 'Field', 'Course', 'Deployment Area']]
    filtered.forEach(s => rows.push([s.lrn, s.last_name, s.first_name, s.middle_name, s.sex, s.section, s.field, s.course, s.deployment_area]))
    downloadCsv(`StudentList_${section}_${sex}.csv`, rows)
  }

  const saveEdit = async () => {
    if (!editing) return
    setSavingEdit(true)
    try {
      const { data, error } = await supabase.from('students').update({
        first_name: normalizeName(editing.first_name) || 'Unknown',
        last_name: normalizeName(editing.last_name) || 'Unknown',
        middle_name: normalizeName(editing.middle_name),
        sex: editing.sex || 'Male',
        section: editing.section || SECTIONS[0],
        deployment_area: editing.deployment_area || '',
      }).eq('lrn', editing.lrn).select('lrn')
      if (error) throw error
      if (!data || data.length === 0) throw new Error('Walang nabago. Baka wala kang pahintulot.')
      setEditing(null)
      fetchStudents()
    } catch (err: any) {
      alert('Hindi na-save: ' + err.message)
    } finally {
      setSavingEdit(false)
    }
  }

  const DupBadge = ({ s }: { s: StudentSummary }) => isDup(s) ? <span className="chip bg-amber-100 text-amber-700 ml-1.5"><AlertTriangle size={10} /> Duplicate?</span> : null

  return (
    <Screen title="Students" subtitle={`${approved.length} approved`} wide
      right={<button onClick={exportList} className="btn-soft btn-sm"><Download size={15} /> <span className="hidden sm:inline">Export</span> CSV</button>}>
      {error && <Banner tone="error">{error}</Banner>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat tone="primary" label="Approved" value={approved.length} sub="students" />
        {bySection.map(b => <Stat key={b.sec} label={b.sec} value={b.n} />)}
      </div>

      {/* Search + filters */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" size={18} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hanapin: pangalan o LRN" className="input pl-10" />
          </div>
          <button onClick={() => setShowFilters(!showFilters)} className={`btn-secondary w-12 px-0 ${showFilters || section !== 'All' || sex !== 'All' ? 'border-primary text-primary' : ''}`} aria-label="Filters"><SlidersHorizontal size={18} /></button>
        </div>
        {showFilters && (
          <div className="grid grid-cols-2 gap-2">
            <select value={section} onChange={e => setSection(e.target.value)} className="input"><option value="All">Lahat ng section</option>{SECTIONS.map(s => <option key={s}>{s}</option>)}</select>
            <select value={sex} onChange={e => setSex(e.target.value)} className="input"><option value="All">Male at Female</option><option>Male</option><option>Female</option></select>
          </div>
        )}
        {dupCount > 0 && (
          <button onClick={() => setDupOnly(!dupOnly)} className={`chip min-h-[32px] px-3 ${dupOnly ? 'bg-amber-500 text-white' : 'bg-amber-100 text-amber-700'}`}>
            <AlertTriangle size={12} /> {dupOnly ? 'Ipakita lahat' : `${dupCount} posibleng duplicate`}
          </button>
        )}
      </div>

      {loading ? <Loading /> : filtered.length === 0 ? (
        <Card><Empty icon={<Users size={22} />} title="Walang estudyante">Subukan ang ibang search o filter.</Empty></Card>
      ) : (
        <>
          {/* Cellphone: cards */}
          <Card padded={false} className="md:hidden divide-y divide-line overflow-hidden">
            {filtered.map(s => (
              <div key={s.lrn} className="flex items-center">
                <button onClick={() => onOpenRecord(s)} className="flex-1 min-w-0 text-left px-4 py-3 flex items-center gap-3 active:bg-paper">
                  <span className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-sm font-bold ${s.sex === 'Female' ? 'bg-rose-50 text-rose-700' : 'bg-primary-50 text-primary-700'}`}>{(s.first_name || '?').charAt(0)}{(s.last_name || '').charAt(0)}</span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink truncate">{s.last_name}, {s.first_name}<DupBadge s={s} /></span>
                    <span className="block text-xs text-ink-mute truncate">{s.section} • {s.deployment_area || s.course}</span>
                  </span>
                  <ChevronRight size={18} className="ml-auto text-ink-mute shrink-0" />
                </button>
                <button onClick={() => setEditing({ ...s })} aria-label="Edit" className="w-11 h-11 flex items-center justify-center text-ink-mute"><Pencil size={16} /></button>
              </div>
            ))}
          </Card>

          {/* Laptop: table */}
          <Card padded={false} className="hidden md:block overflow-hidden">
            <div className="table-scroll">
              <table className="w-full text-sm">
                <thead className="bg-paper/70 text-ink-mute text-xs uppercase tracking-wide">
                  <tr>
                    <th className="text-left font-semibold px-4 py-3">Name</th>
                    <th className="text-left font-semibold px-4 py-3">LRN</th>
                    <th className="text-left font-semibold px-4 py-3">Sex</th>
                    <th className="text-left font-semibold px-4 py-3">Section</th>
                    <th className="text-left font-semibold px-4 py-3">Course / Venue</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map(s => (
                    <tr key={s.lrn} className="hover:bg-paper/60">
                      <td className="px-4 py-3 font-semibold text-ink">{s.last_name}, {s.first_name} {s.middle_name ? s.middle_name.charAt(0) + '.' : ''}<DupBadge s={s} /></td>
                      <td className="px-4 py-3 font-mono text-ink-soft">{s.lrn}</td>
                      <td className="px-4 py-3 text-ink-soft">{s.sex}</td>
                      <td className="px-4 py-3"><span className="chip bg-primary-50 text-primary-700">{s.section}</span></td>
                      <td className="px-4 py-3 text-ink-soft text-xs">{s.course}<br />{s.deployment_area}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button onClick={() => setEditing({ ...s })} className="btn-ghost btn-sm" aria-label="Edit"><Pencil size={15} /></button>
                          <button onClick={() => setToDelete(s)} className="btn-ghost btn-sm text-red-600" aria-label="Burahin"><Trash2 size={15} /></button>
                          <button onClick={() => onOpenRecord(s)} className="btn-soft btn-sm">Records <ChevronRight size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title="I-edit ang estudyante" subtitle={editing ? `LRN ${editing.lrn}` : ''} size="sm"
        footer={<>
          <button onClick={() => { const s = editing; setEditing(null); setToDelete(s) }} className="btn-ghost text-red-600 mr-auto"><Trash2 size={16} /> Burahin</button>
          <button onClick={() => setEditing(null)} className="btn-ghost">Cancel</button>
          <button onClick={saveEdit} disabled={savingEdit} className="btn-primary">{savingEdit ? <Spinner /> : 'I-save'}</button>
        </>}>
        {editing && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="First name"><input className="input" value={editing.first_name || ''} onChange={e => setEditing({ ...editing, first_name: e.target.value })} /></Field>
              <Field label="Last name"><input className="input" value={editing.last_name || ''} onChange={e => setEditing({ ...editing, last_name: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Middle name"><input className="input" value={editing.middle_name || ''} onChange={e => setEditing({ ...editing, middle_name: e.target.value })} /></Field>
              <Field label="Sex"><select className="input" value={editing.sex || 'Male'} onChange={e => setEditing({ ...editing, sex: e.target.value })}><option>Male</option><option>Female</option></select></Field>
            </div>
            <Field label="Section"><select className="input" value={editing.section || SECTIONS[0]} onChange={e => setEditing({ ...editing, section: e.target.value })}>{SECTIONS.map(s => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Venue (deployment area)"><input className="input" value={editing.deployment_area || ''} onChange={e => setEditing({ ...editing, deployment_area: e.target.value })} /></Field>
          </div>
        )}
      </Sheet>

      <DeleteStudentSheet student={toDelete} onClose={() => setToDelete(null)} onDeleted={() => fetchStudents()} />
    </Screen>
  )
}
