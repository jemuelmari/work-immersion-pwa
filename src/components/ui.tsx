import { ReactNode, useEffect } from 'react'
import { ArrowLeft, X, Loader2, AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'

// ---------------------------------------------------------------------
// Navigation (bottom bar sa cellphone, sidebar sa laptop)
// ---------------------------------------------------------------------
export interface NavItem { id: string; label: string; icon: ReactNode; badge?: number }

export function BottomNav({ items, active, onChange }: { items: NavItem[]; active: string; onChange: (id: string) => void }) {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-line pb-safe">
      <div className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(it => {
          const on = it.id === active
          return (
            <button key={it.id} onClick={() => onChange(it.id)} className={`relative flex flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 min-h-[58px] text-[11px] font-semibold ${on ? 'text-primary' : 'text-ink-mute'}`}>
              <span className={`flex items-center justify-center w-12 h-7 rounded-full transition-colors ${on ? 'bg-primary-50' : ''}`}>{it.icon}</span>
              {it.label}
              {!!it.badge && <span className="absolute top-1.5 left-1/2 ml-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center">{it.badge}</span>}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

export function SideNav({ items, active, onChange, title, subtitle, footer }: { items: NavItem[]; active: string; onChange: (id: string) => void; title: string; subtitle?: string; footer?: ReactNode }) {
  return (
    <aside className="hidden md:flex fixed inset-y-0 left-0 z-30 w-60 flex-col bg-white border-r border-line">
      <div className="px-5 py-5 border-b border-line">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center font-bold">WI</div>
          <div className="min-w-0">
            <p className="font-bold text-ink leading-tight truncate">{title}</p>
            {subtitle && <p className="text-xs text-ink-mute truncate">{subtitle}</p>}
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {items.map(it => {
          const on = it.id === active
          return (
            <button key={it.id} onClick={() => onChange(it.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${on ? 'bg-primary-50 text-primary-700' : 'text-ink-soft hover:bg-paper'}`}>
              {it.icon}
              <span className="flex-1 text-left">{it.label}</span>
              {!!it.badge && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] flex items-center justify-center">{it.badge}</span>}
            </button>
          )
        })}
      </div>
      {footer && <div className="p-3 border-t border-line">{footer}</div>}
    </aside>
  )
}

// ---------------------------------------------------------------------
// Page layout
// ---------------------------------------------------------------------
export function Screen({ title, subtitle, onBack, right, children, wide = false, withNav = true }: {
  title: string; subtitle?: ReactNode; onBack?: () => void; right?: ReactNode; children: ReactNode; wide?: boolean; withNav?: boolean
}) {
  return (
    <div className={`min-h-screen ${withNav ? 'md:pl-60 pb-[84px] md:pb-10' : 'pb-10'}`}>
      <header className="sticky top-0 z-20 bg-paper/90 backdrop-blur border-b border-line/70 pt-safe">
        <div className={`mx-auto ${wide ? 'max-w-6xl' : 'max-w-2xl'} px-4 h-14 flex items-center gap-2`}>
          {onBack && <button onClick={onBack} aria-label="Bumalik" className="-ml-2 w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-black/5"><ArrowLeft size={22} /></button>}
          <div className="min-w-0 flex-1">
            <h1 className="font-bold text-[17px] text-ink leading-tight truncate">{title}</h1>
            {subtitle && <div className="text-xs text-ink-mute truncate">{subtitle}</div>}
          </div>
          {right}
        </div>
      </header>
      <main className={`mx-auto ${wide ? 'max-w-6xl' : 'max-w-2xl'} px-4 pt-4 space-y-4`}>{children}</main>
    </div>
  )
}

export function Card({ children, className = '', padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return <div className={`card ${padded ? 'p-4 sm:p-5' : ''} ${className}`}>{children}</div>
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="flex items-center justify-between gap-2 px-1"><h2 className="section-title">{title}</h2>{action}</div>
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink-mute mt-1">{hint}</span>}
    </label>
  )
}

const BANNER = {
  info: { cls: 'bg-primary-50 text-primary-800 border-primary-100', icon: <Info size={18} /> },
  success: { cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 size={18} /> },
  warn: { cls: 'bg-amber-50 text-amber-700 border-amber-100', icon: <AlertTriangle size={18} /> },
  error: { cls: 'bg-red-50 text-red-700 border-red-200', icon: <XCircle size={18} /> },
}
export function Banner({ tone = 'info', children, action }: { tone?: keyof typeof BANNER; children: ReactNode; action?: ReactNode }) {
  const b = BANNER[tone]
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${b.cls}`}>
      <span className="mt-px shrink-0">{b.icon}</span>
      <div className="flex-1 min-w-0">{children}</div>
      {action}
    </div>
  )
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="text-center py-10 px-6">
      {icon && <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-paper text-ink-mute flex items-center justify-center">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="text-sm text-ink-mute mt-1">{children}</div>}
    </div>
  )
}

export const Spinner = ({ size = 18, className = '' }: { size?: number; className?: string }) => <Loader2 size={size} className={`animate-spin ${className}`} />

export function Loading({ text = 'Naglo-load...' }: { text?: string }) {
  return <div className="flex items-center justify-center gap-2 py-12 text-ink-mute text-sm"><Spinner /> {text}</div>
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 p-1 rounded-xl bg-black/[0.05] overflow-x-auto no-scrollbar">
      {options.map(o => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className={`flex-1 whitespace-nowrap flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-lg text-[13px] font-semibold transition-colors ${value === o.value ? 'bg-white text-primary-700 shadow-card' : 'text-ink-soft'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------
// Sheet: bottom sheet sa cellphone, dialog sa laptop
// ---------------------------------------------------------------------
export function Sheet({ open, onClose, title, subtitle, children, footer, size = 'md', z = 50 }: {
  open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'full'; z?: number
}) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  if (!open) return null
  const w = size === 'sm' ? 'md:max-w-md' : size === 'lg' ? 'md:max-w-3xl' : size === 'full' ? 'md:max-w-5xl' : 'md:max-w-xl'
  return (
    <div className="fixed inset-0 flex items-end md:items-center justify-center md:p-6 anim-fade" style={{ zIndex: z }}>
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} />
      <div className={`relative w-full ${w} max-h-[94vh] md:max-h-[88vh] flex flex-col bg-white rounded-t-3xl md:rounded-3xl shadow-lift anim-sheet`}>
        <div className="md:hidden pt-2 flex justify-center"><span className="w-10 h-1.5 rounded-full bg-line" /></div>
        <div className="flex items-start gap-3 px-5 pt-3 md:pt-5 pb-3 border-b border-line">
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-lg text-ink leading-snug">{title}</h3>
            {subtitle && <div className="text-xs text-ink-mute mt-0.5">{subtitle}</div>}
          </div>
          <button onClick={onClose} aria-label="Isara" className="-mr-2 w-10 h-10 rounded-full flex items-center justify-center text-ink-mute hover:bg-black/5"><X size={20} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-line flex flex-wrap justify-end gap-2 pb-safe">{footer}</div>}
      </div>
    </div>
  )
}

export function Stat({ label, value, sub, tone = 'default' }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'default' | 'primary' }) {
  return (
    <div className={`rounded-2xl p-4 ${tone === 'primary' ? 'bg-primary text-white' : 'bg-white border border-line'}`}>
      <p className={`text-xs font-semibold ${tone === 'primary' ? 'text-white/75' : 'text-ink-mute'}`}>{label}</p>
      <p className="text-2xl font-extrabold mt-0.5 leading-tight">{value}</p>
      {sub && <p className={`text-xs mt-0.5 ${tone === 'primary' ? 'text-white/75' : 'text-ink-mute'}`}>{sub}</p>}
    </div>
  )
}

export function ProgressBar({ value, tone = 'primary' }: { value: number; tone?: 'primary' | 'done' }) {
  return (
    <div className="h-2.5 w-full rounded-full bg-black/[0.07] overflow-hidden">
      <div className={`h-full rounded-full transition-all duration-500 ${tone === 'done' ? 'bg-emerald-500' : 'bg-primary'}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

/** Malaking pindutan sa listahan (hal. sa "More") */
export function ListButton({ icon, label, sub, onClick, danger, right }: { icon: ReactNode; label: string; sub?: string; onClick: () => void; danger?: boolean; right?: ReactNode }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-paper transition-colors">
      <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${danger ? 'bg-red-50 text-red-600' : 'bg-primary-50 text-primary-700'}`}>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className={`block font-semibold text-[15px] ${danger ? 'text-red-600' : 'text-ink'}`}>{label}</span>
        {sub && <span className="block text-xs text-ink-mute truncate">{sub}</span>}
      </span>
      {right}
    </button>
  )
}
