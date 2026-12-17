import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Send, Trash2, Megaphone } from 'lucide-react'
import { Banner, Card, Empty, Field, Screen, SectionHeader, Spinner } from '../components/ui'

interface Ann { id: string; title: string; body: string; created_at: string }

export default function TeacherAnnouncements({ onBack }: { onBack: () => void }) {
  const { user } = useAuth()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [list, setList] = useState<Ann[]>([])

  const load = () => supabase.from('announcements').select('id, title, body, created_at').order('created_at', { ascending: false }).limit(20).then(({ data }) => setList(data ?? []))
  useEffect(() => { load() }, [])

  const post = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage({ type: '', text: '' })
    const { error } = await supabase.from('announcements').insert({ title, body, author_email: user?.id })
    if (error) setMessage({ type: 'error', text: 'Error: ' + error.message })
    else { setMessage({ type: 'success', text: 'Naipost na. Makikita ito ng mga estudyante sa Home.' }); setTitle(''); setBody(''); load() }
    setLoading(false)
  }

  const remove = async (a: Ann) => {
    if (!confirm(`Burahin ang "${a.title}"?`)) return
    const { error } = await supabase.from('announcements').delete().eq('id', a.id)
    if (error) alert('Error: ' + error.message); else load()
  }

  return (
    <Screen title="Announcements" subtitle="Lalabas sa Home ng estudyante ang pinakabago" onBack={onBack}>
      <form onSubmit={post}>
        <Card className="space-y-4">
          {message.text && <Banner tone={message.type === 'success' ? 'success' : 'error'}>{message.text}</Banner>}
          <Field label="Title"><input required value={title} onChange={e => setTitle(e.target.value)} className="input" placeholder="Hal. Paalala sa DTR" /></Field>
          <Field label="Message"><textarea required rows={5} value={body} onChange={e => setBody(e.target.value)} className="input resize-y" placeholder="Isulat ang announcement..." /></Field>
          <button disabled={loading} type="submit" className="btn-primary w-full min-h-[50px]">{loading ? <Spinner /> : <Send size={18} />} I-post</button>
        </Card>
      </form>
      <SectionHeader title="Mga naipost" />
      {list.length === 0 ? <Card><Empty icon={<Megaphone size={22} />} title="Wala pang announcement" /></Card> : (
        <Card padded={false} className="divide-y divide-line">
          {list.map((a, i) => (
            <div key={a.id} className="px-4 py-3 flex gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-ink">{a.title} {i === 0 && <span className="chip bg-primary-50 text-primary-700 ml-1">Ipinapakita</span>}</p>
                <p className="text-sm text-ink-soft whitespace-pre-wrap line-clamp-3">{a.body}</p>
                <p className="text-xs text-ink-mute mt-1">{new Date(a.created_at).toLocaleString('en-PH')}</p>
              </div>
              <button onClick={() => remove(a)} aria-label="Burahin" className="w-10 h-10 -mr-2 flex items-center justify-center text-ink-mute hover:text-red-600"><Trash2 size={16} /></button>
            </div>
          ))}
        </Card>
      )}
    </Screen>
  )
}
