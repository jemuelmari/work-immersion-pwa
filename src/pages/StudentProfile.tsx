import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { Save } from 'lucide-react'
import { normalizeName } from '../lib/constants'
import StudentFields, { StudentInfo } from '../components/StudentFields'
import { Banner, Card, Loading, Screen, Spinner } from '../components/ui'

export default function StudentProfile({ onBack }: { onBack: () => void }) {
  const { user, updateUser } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [info, setInfo] = useState<StudentInfo>({
    firstName: '', lastName: '', middleName: '', sex: 'Male', section: '12 GAS',
    course: 'Nursing', field: 'Health', deploymentArea: '', schoolName: '',
  })

  useEffect(() => {
    (async () => {
      if (!user?.id) return
      const { data, error } = await supabase.from('students').select('*').eq('lrn', user.id).maybeSingle()
      if (error) setMessage({ type: 'error', text: 'Hindi ma-load ang profile. I-check ang internet.' })
      if (data) {
        const isEdu = data.field === 'Education'
        setInfo({
          firstName: data.first_name || '', lastName: data.last_name || '', middleName: data.middle_name || '',
          sex: data.sex || 'Male', section: data.section || '12 GAS', course: data.course || 'Nursing', field: data.field || 'Health',
          deploymentArea: isEdu ? '' : (data.deployment_area || ''),
          schoolName: isEdu ? (data.school_name || data.deployment_area || '') : '',
        })
      }
      setLoading(false)
    })()
  }, [user])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!info.firstName.trim() || !info.lastName.trim()) { setMessage({ type: 'error', text: 'Kailangan ang first name at last name.' }); return }
    setSaving(true)
    setMessage({ type: '', text: '' })
    try {
      const isEdu = info.field === 'Education'
      const { error } = await supabase.from('students').update({
        first_name: normalizeName(info.firstName),
        last_name: normalizeName(info.lastName),
        middle_name: normalizeName(info.middleName),
        sex: info.sex, section: info.section, course: info.course, field: info.field,
        deployment_area: isEdu ? info.schoolName : info.deploymentArea,
        school_name: isEdu ? info.schoolName : null,
      }).eq('lrn', user!.id)
      if (error) throw error
      updateUser({ name: `${normalizeName(info.firstName)} ${normalizeName(info.lastName)}`, section: info.section })
      setMessage({ type: 'success', text: 'Na-save ang profile.' })
    } catch (err: any) {
      setMessage({ type: 'error', text: 'Error: ' + err.message })
    } finally {
      setSaving(false)
      window.scrollTo(0, 0)
    }
  }

  return (
    <Screen title="My Profile" subtitle={`LRN ${user?.id}`} onBack={onBack}>
      {loading ? <Loading /> : (
        <form onSubmit={handleSave} className="space-y-4">
          {message.text && <Banner tone={message.type === 'success' ? 'success' : 'error'}>{message.text}</Banner>}
          <Card>
            <StudentFields value={info} onChange={setInfo} />
            <p className="text-xs text-ink-mute mt-4">Hindi na mababago ang LRN. Kausapin ang teacher kung mali ito.</p>
          </Card>
          <button type="submit" disabled={saving} className="btn-primary w-full min-h-[50px]">{saving ? <Spinner /> : <Save size={18} />} I-save ang profile</button>
        </form>
      )}
    </Screen>
  )
}
