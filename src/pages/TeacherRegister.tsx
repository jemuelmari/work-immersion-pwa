import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { GraduationCap } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { Banner, Field, Spinner } from '../components/ui'

export default function TeacherRegister({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (password !== confirmPassword) { setError('Hindi magkatugma ang dalawang password.'); return }
    if (password.length < 6) { setError('Dapat hindi bababa sa 6 characters ang password.'); return }
    setLoading(true)
    try {
      // Ang database trigger ang gagawa ng teachers row (laging Pending / Teacher).
      const { error: authError } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { data: { account_type: 'teacher' } }
      })
      if (authError) {
        if (/already registered|already exists/i.test(authError.message)) throw new Error('May account na ang email na ito.')
        throw new Error(authError.message)
      }
      await supabase.auth.signOut()
      setSuccess('Tapos na ang registration. Hintayin ang approval ng Admin bago mag-login.')
      setTimeout(() => onBack(), 3000)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Teacher registration" subtitle="Para sa co-teacher ng Work Immersion." onBack={onBack} icon={<GraduationCap size={24} />}>
      <form onSubmit={handleRegister} className="space-y-4">
        {error && <Banner tone="error">{error}</Banner>}
        {success && <Banner tone="success">{success}</Banner>}
        <Field label="Email address"><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="input" placeholder="teacher@deped.gov.ph" /></Field>
        <Field label="Password" hint="Hindi bababa sa 6 characters."><input required type="password" minLength={6} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="input" /></Field>
        <Field label="Ulitin ang password"><input required type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="input" /></Field>
        <button disabled={loading} type="submit" className="btn-primary w-full min-h-[50px]">{loading ? <Spinner /> : 'Register'}</button>
      </form>
    </AuthLayout>
  )
}
