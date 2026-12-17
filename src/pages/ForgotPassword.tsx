import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { KeyRound, CheckCircle2 } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { Banner, Field, Spinner } from '../components/ui'

export default function ForgotPassword({ onBack }: { onBack: () => void }) {
  const [lrn, setLrn] = useState('')
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      if (lrn.length !== 12) throw new Error('Ang LRN ay dapat eksaktong 12 digits.')
      const { data, error: rpcError } = await supabase.rpc('request_password_reset', { p_lrn: lrn, p_reason: reason })
      if (rpcError) throw new Error(/fetch|network/i.test(rpcError.message) ? 'Walang internet. Subukan ulit.' : rpcError.message)
      if (data === 'not_found' || data === 'invalid') throw new Error('Walang estudyante na may ganitong LRN.')
      setSuccess(true)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <AuthLayout title="Naipadala na" onBack={onBack} icon={<CheckCircle2 size={24} />}>
        <div className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center"><CheckCircle2 size={32} /></div>
          <p className="text-ink-soft">Natanggap na ng iyong teacher ang request. Hintayin ang bagong password mula sa kanya.</p>
          <button onClick={onBack} className="btn-primary w-full">Bumalik sa login</button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Nakalimutan ang password?" subtitle="Magpadala ng request sa iyong teacher." onBack={onBack} icon={<KeyRound size={24} />}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Banner tone="error">{error}</Banner>}
        <Field label="LRN (12 digits)">
          <input required type="text" maxLength={12} value={lrn} inputMode="numeric" onChange={e => setLrn(e.target.value.replace(/\D/g, '').slice(0, 12))} className="input" placeholder="123456789012" />
        </Field>
        <Field label="Dahilan (optional)">
          <textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} className="input resize-none" placeholder="Hal. Nakalimutan ko ang password ko" />
        </Field>
        <button disabled={loading} type="submit" className="btn-primary w-full min-h-[50px]">{loading ? <Spinner /> : 'Ipadala ang request'}</button>
      </form>
    </AuthLayout>
  )
}
