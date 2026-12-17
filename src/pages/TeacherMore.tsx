import { Megaphone, FolderOpen, Settings, LogOut, ChevronRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Card, ListButton, Screen } from '../components/ui'

export default function TeacherMore({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { user, logout } = useAuth()
  const chev = <ChevronRight size={18} className="text-ink-mute" />
  return (
    <Screen title="More" subtitle={`${user?.role} • ${user?.name}`}>
      <Card padded={false} className="divide-y divide-line overflow-hidden">
        <ListButton icon={<Megaphone size={20} />} label="Announcements" sub="Mag-post ng paalala sa mga estudyante" onClick={() => onNavigate('announcements')} right={chev} />
        <ListButton icon={<FolderOpen size={20} />} label="Forms and Templates" sub="Modules, answer sheets, diary, DTR, appraisal form" onClick={() => onNavigate('templates')} right={chev} />
        <ListButton icon={<Settings size={20} />} label="Settings" sub="Official hours, paaralan, school year" onClick={() => onNavigate('settings')} right={chev} />
      </Card>
      <Card padded={false} className="overflow-hidden">
        <ListButton danger icon={<LogOut size={20} />} label="Logout" onClick={() => logout()} />
      </Card>
    </Screen>
  )
}
