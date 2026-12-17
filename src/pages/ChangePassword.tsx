import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Lock } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { Banner, Field, Spinner } from '../components/ui'

export default function ChangePassword({ onComplete }: { onComplete: () => void }) {
  const { user, logout, updateUser } = useAuth()
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (newPassword !== confirmPassword) { setError('Hindi magkatugma ang dalawang password.'); return }
    if (newPassword.length < 6) { setError('Dapat hindi bababa sa 6 characters ang password.'); return }
    setLoading(true)
    try {
      const { error: authError } = await supabase.auth.updateUser({ password: newPassword })
      if (authError) throw authError
      const { error: dbError } = await supabase.from('students').update({ is_first_login: false }).eq('lrn', user?.id)
      if (dbError) throw dbError
      updateUser({ isFirstLogin: false })
      onComplete()
    } catch (err: any) { setError(err.message) } finally { setLoading(false) }
  }

  return (
    <AuthLayout title="Palitan ang password" subtitle="Para sa seguridad, palitan muna ang password na ibinigay sa iyo." icon={<Lock size={24} />}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Banner tone="error">{error}</Banner>}
        <Field label="Bagong password" hint="Hindi bababa sa 6 characters.">
          <input required type="password" minLength={6} autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="input" />
        </Field>
        <Field label="Ulitin ang password">
          <input required type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="input" />
        </Field>
        <button disabled={loading} type="submit" className="btn-primary w-full min-h-[50px]">{loading ? <Spinner /> : 'I-save ang bagong password'}</button>
        <button type="button" onClick={logout} className="btn-ghost w-full">Mag-logout muna</button>
      </form>
    </AuthLayout>
  )
}
