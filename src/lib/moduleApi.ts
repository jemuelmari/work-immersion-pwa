import { supabase } from './supabase'
import { Answers } from './modules'

export interface MyModuleRow {
  module_no: number
  status: 'draft' | 'submitted'
  submitted_at: string | null
  released: boolean
  section_scores: Record<string, { score: number; max: number }> | null
  auto_score: number | null
  auto_max: number | null
  manual_score: number | null
  manual_max: number | null
  total: number | null
  total_max: number | null
  feedback: string | null
}

const localKey = (lrn: string, no: number) => `wi_module_${lrn}_${no}`

/** Draft na naka-save sa device (para hindi mawala kahit offline o nag-refresh) */
export function loadLocalDraft(lrn: string, no: number): { answers: Answers; savedAt: number } | null {
  try { const raw = localStorage.getItem(localKey(lrn, no)); return raw ? JSON.parse(raw) : null } catch { return null }
}
export function saveLocalDraft(lrn: string, no: number, answers: Answers) {
  try { localStorage.setItem(localKey(lrn, no), JSON.stringify({ answers, savedAt: Date.now() })) } catch { /* ok */ }
}
export function clearLocalDraft(lrn: string, no: number) {
  try { localStorage.removeItem(localKey(lrn, no)) } catch { /* ok */ }
}

const friendly = (msg: string) =>
  /relation .*module_answers.* does not exist|schema cache|my_module_scores/i.test(msg)
    ? 'Kailangan munang i-update ng teacher ang database (SQL ng Modules). Ipaalam sa teacher.'
    : /naipasa na/i.test(msg) ? msg
    : /fetch|network/i.test(msg) ? 'Walang internet. Naka-save muna sa device ang mga sagot mo.'
    : msg

/** Lahat ng module ng estudyante: status at (kapag na-release) scores lang */
export async function fetchMyModules(): Promise<MyModuleRow[]> {
  const { data, error } = await supabase.rpc('my_module_scores')
  if (error) throw new Error(friendly(error.message))
  return (data ?? []) as MyModuleRow[]
}

export async function fetchMyAnswers(lrn: string, no: number): Promise<{ answers: Answers; status: 'draft' | 'submitted'; updated_at: string | null } | null> {
  const { data, error } = await supabase.from('module_answers').select('answers, status, updated_at').eq('lrn', lrn).eq('module_no', no).maybeSingle()
  if (error) throw new Error(friendly(error.message))
  return data as any
}

export async function saveAnswers(lrn: string, no: number, answers: Answers, submit = false) {
  const { error } = await supabase.from('module_answers').upsert(
    { lrn, module_no: no, answers, status: submit ? 'submitted' : 'draft' },
    { onConflict: 'lrn,module_no' },
  )
  if (error) throw new Error(friendly(error.message))
}

// ---------------------------------------------------------------------
// Teacher
// ---------------------------------------------------------------------
export interface ResultRow {
  lrn: string
  module_no: number
  item_results: Record<string, boolean>
  section_scores: Record<string, { score: number; max: number }>
  auto_score: number
  auto_max: number
  manual_scores: Record<string, number>
  manual_score: number
  manual_max: number
  total: number
  total_max: number
  feedback: string | null
  released: boolean
  graded_at: string | null
  released_at: string | null
}

export interface AnswerRow { lrn: string; module_no: number; answers: Answers; status: 'draft' | 'submitted'; submitted_at: string | null; updated_at: string }

export async function teacherFetchModule(no: number) {
  const [a, r, k] = await Promise.all([
    supabase.from('module_answers').select('*').eq('module_no', no),
    supabase.from('module_results').select('*').eq('module_no', no),
    supabase.from('module_keys').select('key').eq('module_no', no).maybeSingle(),
  ])
  if (a.error) throw new Error(friendly(a.error.message))
  return {
    answers: (a.data ?? []) as AnswerRow[],
    results: (r.data ?? []) as ResultRow[],
    key: ((k.data as any)?.key ?? {}) as Record<string, string>,
  }
}

export async function teacherSaveManual(lrn: string, no: number, manual: Record<string, number>, manualMax: number, feedback: string, autoScore: number, autoMax: number) {
  const manualScore = Object.values(manual).reduce((t, v) => t + (Number(v) || 0), 0)
  const { data, error } = await supabase.from('module_results').update({
    manual_scores: manual,
    manual_score: manualScore,
    manual_max: manualMax,
    total: autoScore + manualScore,
    total_max: autoMax + manualMax,
    feedback,
  }).eq('lrn', lrn).eq('module_no', no).select('lrn')
  if (error) throw error
  if (!data?.length) throw new Error('Walang nabago. Baka wala kang pahintulot o hindi pa naipapasa ang module.')
}

export async function teacherSetReleased(no: number, lrns: string[], released: boolean) {
  if (!lrns.length) return 0
  const { data, error } = await supabase.from('module_results')
    .update({ released, released_at: released ? new Date().toISOString() : null })
    .eq('module_no', no).in('lrn', lrns).select('lrn')
  if (error) throw error
  return data?.length ?? 0
}

export async function teacherReopen(lrn: string, no: number) {
  const { data, error } = await supabase.from('module_answers').update({ status: 'draft' }).eq('lrn', lrn).eq('module_no', no).select('lrn')
  if (error) throw error
  if (!data?.length) throw new Error('Walang nabago.')
  await supabase.from('module_results').update({ released: false }).eq('lrn', lrn).eq('module_no', no)
}

export async function teacherRegrade(no: number) {
  const { data, error } = await supabase.rpc('regrade_module', { p_module: no })
  if (error) throw error
  return Number(data) || 0
}
