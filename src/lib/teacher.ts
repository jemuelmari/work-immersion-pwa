import { supabase } from './supabase'

/** Kapag hinarang ng RLS, walang error pero walang nabago: kaya chine-check ang ibinalik na rows. */
export async function updateStatus(table: 'students' | 'teachers', key: 'lrn' | 'email', value: string, status: string) {
  const { data, error } = await supabase.from(table).update({ status }).eq(key, value).select(key)
  if (error) throw error
  if (!data || data.length === 0) throw new Error('Walang nabago. Baka wala kang pahintulot para dito.')
}

/** Binubura ang estudyante at lahat ng record at file niya. */
export async function deleteStudent(lrn: string) {
  for (const bucket of ['attendance_photos', 'diary_images', 'requirements_files']) {
    const { data: files } = await supabase.storage.from(bucket).list(lrn, { limit: 1000 })
    const paths = (files ?? []).filter(f => f.name && f.id).map(f => `${lrn}/${f.name}`)
    if (paths.length > 0) await supabase.storage.from(bucket).remove(paths)
  }
  await supabase.from('module_results').delete().eq('lrn', lrn)
  await supabase.from('module_answers').delete().eq('lrn', lrn)
  const { error } = await supabase.rpc('delete_student', { p_lrn: lrn })
  if (error) throw error
}
