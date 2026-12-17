import { useEffect, useState } from 'react'
import { User, FolderOpen, LogOut, ChevronRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getQueueCounts } from '../lib/sync'
import { Card, ListButton, Screen } from '../components/ui'

export default function StudentMore({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { user, logout } = useAuth()
  const [pending, setPending] = useState(0)
  useEffect(() => { if (user) getQueueCounts(user.id).then(c => setPending(c.pending)) }, [user?.id])

  return (
    <Screen title="More" subtitle={`${user?.name} • ${user?.section ?? ''}`}>
      <Card padded={false} className="divide-y divide-line overflow-hidden">
        <ListButton icon={<User size={20} />} label="My Profile" sub="Pangalan, section, course, venue" onClick={() => onNavigate('profile')} right={<ChevronRight size={18} className="text-ink-mute" />} />
        <ListButton icon={<FolderOpen size={20} />} label="Forms and Templates" sub="Modules, answer sheets, diary, DTR, appraisal form" onClick={() => onNavigate('templates')} right={<ChevronRight size={18} className="text-ink-mute" />} />
      </Card>
      <Card padded={false} className="overflow-hidden">
        <ListButton danger icon={<LogOut size={20} />} label="Logout" sub={pending ? `May ${pending} na hindi pa na-sync sa device na ito` : undefined} onClick={() => {
          if (pending > 0 && !confirm('May mga hindi pa na-sync. Maiiwan ang mga ito sa device na ito at maipapadala lang kapag nag-login ka ulit dito. Tuloy?')) return
          logout()
        }} />
      </Card>
      <p className="text-center text-xs text-ink-mute pt-2">Work Immersion App</p>
    </Screen>
  )
}
