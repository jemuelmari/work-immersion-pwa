import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { User, GraduationCap, KeyRound, Eye, EyeOff } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { Banner, Field, Segmented, Spinner } from '../components/ui'

export default function Login({ onGoToRegister, onGoToTeacherRegister, onGoToForgotPassword }: { onGoToRegister: () => void; onGoToTeacherRegister: () => void; onGoToForgotPassword: () => void }) {
  const { login } = useAuth()
  const [role, setRole] = useState<'student' | 'teacher'>('student')
  const [id, setId] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const isTeacher = role === 'teacher'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error: loginError } = await login(id, password, isTeacher)
    if (loginError) setError(loginError)
    setLoading(false)
  }

  return (
    <AuthLayout title="Mag-sign in" subtitle="Gamitin ang iyong LRN o teacher email." icon={<GraduationCap size={24} />}>
      <div className="space-y-5">
        <Segmented value={role} onChange={v => { setRole(v); setId(''); setError('') }} options={[
          { value: 'student', label: <><User size={16} /> Student</> },
          { value: 'teacher', label: <><GraduationCap size={16} /> Teacher</> },
        ]} />

        {error && <Banner tone="error">{error}</Banner>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label={isTeacher ? 'Email address' : 'LRN (12 digits)'}>
            <input type={isTeacher ? 'email' : 'text'} inputMode={isTeacher ? 'email' : 'numeric'} autoComplete="username" required value={id}
              onChange={(e) => setId(isTeacher ? e.target.value : e.target.value.replace(/\D/g, '').slice(0, 12))}
              className="input" placeholder={isTeacher ? 'teacher@deped.gov.ph' : '123456789012'} />
          </Field>
          <Field label="Password">
            <div className="relative">
              <input type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input pr-12" placeholder="••••••••" />
              <button type="button" onClick={() => setShow(!show)} aria-label="Ipakita ang password" className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-ink-mute">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
          </Field>
          <button type="submit" disabled={loading} className="btn-primary w-full min-h-[50px] text-base">
            {loading ? <Spinner /> : 'Sign in'}
          </button>
        </form>

        <div className="pt-2 border-t border-line text-sm text-ink-soft space-y-2 text-center">
          {!isTeacher ? (
            <>
              <p>Wala pang account? <button onClick={onGoToRegister} className="font-bold text-primary">Mag-register</button></p>
              <button onClick={onGoToForgotPassword} className="inline-flex items-center gap-1 font-semibold text-amber-700"><KeyRound size={14} /> Nakalimutan ang password?</button>
            </>
          ) : (
            <p>Bagong teacher? <button onClick={onGoToTeacherRegister} className="font-bold text-primary">Mag-register</button></p>
          )}
        </div>
      </div>
    </AuthLayout>
  )
}
