import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { UserPlus } from 'lucide-react'
import { normalizeName } from '../lib/constants'
import AuthLayout from '../components/AuthLayout'
import StudentFields, { StudentInfo } from '../components/StudentFields'
import { Banner, Field, Spinner } from '../components/ui'

export default function Register({ onBack }: { onBack: () => void }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [lrn, setLrn] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [info, setInfo] = useState<StudentInfo>({
    firstName: '', lastName: '', middleName: '', sex: 'Male', section: '12 GAS',
    course: 'Nursing', field: 'Health', deploymentArea: 'RHU San Jose', schoolName: '',
  })
  const isLrnValid = lrn.length === 12

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (!isLrnValid) { setError(`Ang LRN ay dapat eksaktong 12 digits. Ikaw ay may ${lrn.length}.`); return }
    if (password.length < 6) { setError('Dapat hindi bababa sa 6 characters ang password.'); return }
    if (password !== confirmPassword) { setError('Hindi magkatugma ang dalawang password.'); return }
    const isEducation = info.field === 'Education'
    if (isEducation && !info.schoolName) { setError('Pumili ng school.'); return }

    setLoading(true)
    try {
      // Ang database trigger ang gagawa ng students row (laging "Pending").
      const { error: authError } = await supabase.auth.signUp({
        email: `${lrn}@student.local`,
        password,
        options: {
          data: {
            account_type: 'student',
            first_name: normalizeName(info.firstName),
            last_name: normalizeName(info.lastName),
            middle_name: normalizeName(info.middleName),
            sex: info.sex,
            section: info.section,
            course: info.course,
            field: info.field,
            deployment_area: isEducation ? info.schoolName : info.deploymentArea,
            school_name: isEducation ? info.schoolName : null,
          }
        }
      })
      if (authError) {
        if (/already registered|already exists/i.test(authError.message)) throw new Error('Rehistrado na ang LRN na ito. Kung nakalimutan mo ang password, gamitin ang "Nakalimutan ang password?".')
        if (/database error/i.test(authError.message)) throw new Error('Hindi na-save ang registration. I-check ang LRN at subukan ulit.')
        throw new Error(authError.message)
      }
      await supabase.auth.signOut()
      setSuccess('Tapos na ang registration. Hintayin ang approval ng iyong teacher bago mag-login.')
      window.scrollTo(0, 0)
      setTimeout(() => onBack(), 3500)
    } catch (err: any) {
      setError(err.message)
      window.scrollTo(0, 0)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Student registration" subtitle="Punan nang tama. Ang teacher mo ang mag-a-approve." onBack={onBack} icon={<UserPlus size={24} />}>
      <form onSubmit={handleRegister} className="space-y-4">
        {error && <Banner tone="error">{error}</Banner>}
        {success && <Banner tone="success">{success}</Banner>}
        <Field label="LRN (12 digits)" hint={<span className={isLrnValid ? 'text-emerald-600 font-semibold' : ''}>{lrn.length}/12 digits</span>}>
          <input required inputMode="numeric" maxLength={12} value={lrn} onChange={e => setLrn(e.target.value.replace(/\D/g, '').slice(0, 12))}
            className={`input font-mono tracking-wider ${lrn && !isLrnValid ? 'border-amber-500' : ''}`} placeholder="123456789012" />
        </Field>
        <StudentFields value={info} onChange={setInfo} />
        <Field label="Password" hint="Hindi bababa sa 6 characters."><input required type="password" minLength={6} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="input" /></Field>
        <Field label="Ulitin ang password"><input required type="password" minLength={6} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="input" /></Field>
        <button disabled={loading || !isLrnValid} type="submit" className="btn-primary w-full min-h-[50px]">{loading ? <Spinner /> : 'Register'}</button>
      </form>
    </AuthLayout>
  )
}
