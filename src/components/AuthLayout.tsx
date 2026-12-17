import { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'

/** Layout ng login/register: brand panel sa laptop, simpleng card sa cellphone */
export default function AuthLayout({ title, subtitle, onBack, children, icon }: { title: string; subtitle?: string; onBack?: () => void; children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[1fr_minmax(420px,520px)]">
      <div className="hidden md:flex flex-col justify-between bg-primary text-white p-12 relative overflow-hidden">
        <div className="absolute -right-24 -bottom-24 w-96 h-96 rounded-full bg-white/5" />
        <div className="absolute right-24 top-24 w-40 h-40 rounded-full bg-white/5" />
        <div className="flex items-center gap-3 relative">
          <div className="w-11 h-11 rounded-2xl bg-white text-primary flex items-center justify-center font-extrabold">WI</div>
          <p className="font-bold text-lg">Work Immersion</p>
        </div>
        <div className="relative max-w-md">
          <p className="text-4xl font-extrabold leading-tight">Time in, diary, DTR at requirements sa iisang app.</p>
          <p className="mt-4 text-white/75">Gumagana kahit walang internet. Kusang ipinapadala ang time in/out kapag may signal na.</p>
        </div>
        <p className="text-white/50 text-sm relative">Senior High School • Work Immersion</p>
      </div>
      <div className="flex flex-col min-h-screen bg-paper md:bg-white">
        <div className="md:hidden bg-primary text-white px-6 pt-safe">
          <div className="h-14 flex items-center gap-2">
            {onBack ? <button onClick={onBack} aria-label="Bumalik" className="-ml-2 w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10"><ArrowLeft size={22} /></button> : <div className="w-8 h-8 rounded-xl bg-white text-primary flex items-center justify-center text-sm font-extrabold">WI</div>}
            <span className="font-bold">Work Immersion</span>
          </div>
          <div className="pb-16 pt-2">
            <h1 className="text-2xl font-extrabold">{title}</h1>
            {subtitle && <p className="text-white/75 text-sm mt-1">{subtitle}</p>}
          </div>
        </div>
        <div className="flex-1 flex items-start md:items-center justify-center px-4 md:px-10 -mt-10 md:mt-0 pb-10">
          <div className="w-full max-w-md card md:border-0 md:shadow-none p-5 sm:p-6 md:p-0">
            <div className="hidden md:block mb-7">
              {onBack && <button onClick={onBack} className="btn-ghost btn-sm -ml-3 mb-4"><ArrowLeft size={16} /> Bumalik</button>}
              {icon && <div className="w-12 h-12 rounded-2xl bg-primary-50 text-primary flex items-center justify-center mb-4">{icon}</div>}
              <h1 className="text-3xl font-extrabold text-ink">{title}</h1>
              {subtitle && <p className="text-ink-mute mt-1">{subtitle}</p>}
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
