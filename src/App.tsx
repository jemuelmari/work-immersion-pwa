import { useState, useEffect } from 'react'
import { Home, CalendarClock, BookOpen, FolderCheck, Menu, Users, UserCheck, ClipboardList, LogOut, BookOpenCheck } from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import Login from './pages/Login'
import Register from './pages/Register'
import TeacherRegister from './pages/TeacherRegister'
import ForgotPassword from './pages/ForgotPassword'
import ChangePassword from './pages/ChangePassword'
import StudentDashboard from './pages/StudentDashboard'
import StudentDTR from './pages/StudentDTR'
import StudentDiary from './pages/StudentDiary'
import StudentRequirements from './pages/StudentRequirements'
import StudentProfile from './pages/StudentProfile'
import StudentMore from './pages/StudentMore'
import StudentModules from './pages/StudentModules'
import TeacherModules from './pages/TeacherModules'
import Templates from './pages/Templates'
import TeacherDashboard, { StudentSummary } from './pages/TeacherDashboard'
import TeacherStudentRecord from './pages/TeacherStudentRecord'
import TeacherApprovals from './pages/TeacherApprovals'
import TeacherScores from './pages/TeacherScores'
import TeacherAnnouncements from './pages/TeacherAnnouncements'
import TeacherSettings from './pages/TeacherSettings'
import TeacherMore from './pages/TeacherMore'
import { BottomNav, SideNav, NavItem, Loading } from './components/ui'
import { startBackgroundSync } from './lib/sync'
import { supabase } from './lib/supabase'

type AuthPage = 'login' | 'register' | 'teacher-register' | 'forgot-password'
type StudentTab = 'home' | 'modules' | 'dtr' | 'diary' | 'files' | 'more' | 'profile' | 'templates'
type TeacherTab = 'students' | 'modules' | 'approvals' | 'scores' | 'more' | 'announcements' | 'templates' | 'settings'

function StudentApp() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState<StudentTab>('home')

  useEffect(() => {
    if (user?.role !== 'Student') return
    return startBackgroundSync()
  }, [user?.role, user?.id])

  useEffect(() => { window.scrollTo(0, 0) }, [tab])

  const navTab = tab === 'profile' || tab === 'templates' ? 'more' : tab
  const items: NavItem[] = [
    { id: 'home', label: 'Home', icon: <Home size={21} /> },
    { id: 'modules', label: 'Modules', icon: <BookOpenCheck size={21} /> },
    { id: 'dtr', label: 'DTR', icon: <CalendarClock size={21} /> },
    { id: 'diary', label: 'Diary', icon: <BookOpen size={21} /> },
    { id: 'files', label: 'Files', icon: <FolderCheck size={21} /> },
  ]
  const sideItems: NavItem[] = [...items, { id: 'more', label: 'More', icon: <Menu size={21} /> }]
  const go = (id: string) => setTab(id as StudentTab)

  return (
    <>
      <SideNav items={sideItems} active={navTab} onChange={go} title="Work Immersion" subtitle={user?.name}
        footer={<button onClick={() => logout()} className="btn-ghost w-full justify-start text-red-600"><LogOut size={18} /> Logout</button>} />
      {tab === 'home' && <StudentDashboard onNavigate={go} />}
      {tab === 'modules' && <StudentModules />}
      {tab === 'dtr' && <StudentDTR />}
      {tab === 'diary' && <StudentDiary />}
      {tab === 'files' && <StudentRequirements />}
      {tab === 'more' && <StudentMore onNavigate={go} />}
      {tab === 'profile' && <StudentProfile onBack={() => setTab('more')} />}
      {tab === 'templates' && <Templates onBack={() => setTab('more')} />}
      <BottomNav items={items} active={navTab} onChange={go} />
    </>
  )
}

function TeacherApp() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState<TeacherTab>('students')
  const [record, setRecord] = useState<StudentSummary | null>(null)
  const [pending, setPending] = useState(0)

  // Bilang ng naghihintay (para sa badge)
  const refreshPending = async () => {
    const [s, r] = await Promise.all([
      supabase.from('students').select('lrn', { count: 'exact', head: true }).eq('status', 'Pending'),
      supabase.from('password_reset_requests').select('id', { count: 'exact', head: true }).eq('status', 'Pending'),
    ])
    let n = (s.count ?? 0) + (r.count ?? 0)
    if (user?.role === 'Admin') {
      const t = await supabase.from('teachers').select('email', { count: 'exact', head: true }).eq('status', 'Pending')
      n += t.count ?? 0
    }
    setPending(n)
  }
  useEffect(() => { refreshPending() }, [tab])
  useEffect(() => { window.scrollTo(0, 0) }, [tab, record])

  const navTab = ['announcements', 'templates', 'settings'].includes(tab) ? 'more' : tab
  const items: NavItem[] = [
    { id: 'students', label: 'Students', icon: <Users size={21} /> },
    { id: 'modules', label: 'Modules', icon: <BookOpenCheck size={21} /> },
    { id: 'approvals', label: 'Approvals', icon: <UserCheck size={21} />, badge: pending },
    { id: 'scores', label: 'Scores', icon: <ClipboardList size={21} /> },
    { id: 'more', label: 'More', icon: <Menu size={21} /> },
  ]
  const go = (id: string) => { setRecord(null); setTab(id as TeacherTab) }

  return (
    <>
      <SideNav items={items} active={navTab} onChange={go} title="Work Immersion" subtitle={`${user?.role} • ${user?.name}`}
        footer={<button onClick={() => logout()} className="btn-ghost w-full justify-start text-red-600"><LogOut size={18} /> Logout</button>} />
      {record ? (
        <TeacherStudentRecord student={record} onBack={() => setRecord(null)} />
      ) : (
        <>
          {tab === 'students' && <TeacherDashboard onOpenRecord={setRecord} />}
          {tab === 'modules' && <TeacherModules />}
          {tab === 'approvals' && <TeacherApprovals onChanged={refreshPending} />}
          {tab === 'scores' && <TeacherScores />}
          {tab === 'more' && <TeacherMore onNavigate={go} />}
          {tab === 'announcements' && <TeacherAnnouncements onBack={() => setTab('more')} />}
          {tab === 'templates' && <Templates onBack={() => setTab('more')} />}
          {tab === 'settings' && <TeacherSettings onBack={() => setTab('more')} />}
        </>
      )}
      <BottomNav items={items} active={navTab} onChange={go} />
    </>
  )
}

function AppContent() {
  const { user, loading } = useAuth()
  const [authPage, setAuthPage] = useState<AuthPage>('login')

  useEffect(() => { if (!user) setAuthPage('login') }, [user])

  if (loading) return <Loading />

  if (!user) {
    if (authPage === 'register') return <Register onBack={() => setAuthPage('login')} />
    if (authPage === 'teacher-register') return <TeacherRegister onBack={() => setAuthPage('login')} />
    if (authPage === 'forgot-password') return <ForgotPassword onBack={() => setAuthPage('login')} />
    return <Login
      onGoToRegister={() => setAuthPage('register')}
      onGoToTeacherRegister={() => setAuthPage('teacher-register')}
      onGoToForgotPassword={() => setAuthPage('forgot-password')}
    />
  }

  if (user.role === 'Student' && user.isFirstLogin) return <ChangePassword onComplete={() => {}} />
  return user.role === 'Student' ? <StudentApp /> : <TeacherApp />
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
