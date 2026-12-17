import { supabase } from './supabase'

/** Mga setting na pareho para sa lahat (table: app_settings, iisang row). */
export interface AppSettings {
  school_name: string
  school_year: string
  am_in: string    // "08:00"
  am_out: string
  pm_in: string
  pm_out: string
  saturdays: string
  required_hours: number
}

export const DEFAULT_SETTINGS: AppSettings = {
  school_name: 'Iba High School',
  school_year: '2026-2027',
  am_in: '08:00',
  am_out: '12:00',
  pm_in: '13:00',
  pm_out: '17:00',
  saturdays: '—',
  required_hours: 80,
}

const KEY = 'wi_settings'
const hhmm = (t: string | null | undefined, fallback: string) => (t ? t.slice(0, 5) : fallback)

export function cachedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS
  } catch {
    return DEFAULT_SETTINGS
  }
}

/** Kinukuha sa server; kapag offline o wala pa ang table, ang huling na-save sa device ang gamit. */
export async function loadSettings(): Promise<AppSettings> {
  if (!navigator.onLine) return cachedSettings()
  const { data, error } = await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle()
  if (error || !data) return cachedSettings()
  const s: AppSettings = {
    school_name: data.school_name || DEFAULT_SETTINGS.school_name,
    school_year: data.school_year || DEFAULT_SETTINGS.school_year,
    am_in: hhmm(data.am_in, DEFAULT_SETTINGS.am_in),
    am_out: hhmm(data.am_out, DEFAULT_SETTINGS.am_out),
    pm_in: hhmm(data.pm_in, DEFAULT_SETTINGS.pm_in),
    pm_out: hhmm(data.pm_out, DEFAULT_SETTINGS.pm_out),
    saturdays: data.saturdays ?? DEFAULT_SETTINGS.saturdays,
    required_hours: Number(data.required_hours) || DEFAULT_SETTINGS.required_hours,
  }
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ok lang */ }
  return s
}

export async function saveSettings(s: AppSettings) {
  const { data, error } = await supabase
    .from('app_settings')
    .update({ ...s, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .select('id')
  if (error) {
    if (/relation .*app_settings.* does not exist|schema cache/i.test(error.message))
      throw new Error('Wala pa ang app_settings table. I-run muna ang SQL file na 20261217_dtr_diary_settings.sql sa Supabase.')
    throw error
  }
  if (!data || data.length === 0) throw new Error('Walang nabago. Baka wala kang pahintulot.')
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ok lang */ }
}

/** "13:00" → "1:00 PM" */
export const to12h = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

/** Para sa "Regular Days" ng CS Form 48: "8-12, 1-5" (o "8:30-12, 1-5:30" kapag may minuto) */
export const officialHoursShort = (s: AppSettings) => {
  const f = (t: string) => { const [h, m] = t.split(':').map(Number); const hh = ((h + 11) % 12) + 1; return m ? `${hh}:${String(m).padStart(2, '0')}` : String(hh) }
  return `${f(s.am_in)}-${f(s.am_out)}, ${f(s.pm_in)}-${f(s.pm_out)}`
}
