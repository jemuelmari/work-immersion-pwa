import { supabase } from './supabase'

export interface StudentRow {
  lrn: string
  first_name: string
  last_name: string
  middle_name: string | null
  section: string
  sex?: string
  field?: string
  course?: string
  deployment_area?: string | null
  status?: string
}

const KEY = 'wi_me'

/** Sariling record ng estudyante (naka-cache para may laman kahit offline). */
export async function loadMyStudentRow(lrn: string): Promise<StudentRow | null> {
  if (navigator.onLine) {
    const { data } = await supabase.from('students')
      .select('lrn, first_name, last_name, middle_name, section, sex, field, course, deployment_area')
      .eq('lrn', lrn).maybeSingle()
    if (data) {
      try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* ok */ }
      return data
    }
  }
  try {
    const raw = localStorage.getItem(KEY)
    const cached = raw ? JSON.parse(raw) : null
    return cached?.lrn === lrn ? cached : null
  } catch {
    return null
  }
}

export const fullName = (s: Pick<StudentRow, 'first_name' | 'middle_name' | 'last_name'>) =>
  [s.first_name, s.middle_name ? `${s.middle_name.trim().charAt(0)}.` : '', s.last_name].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
