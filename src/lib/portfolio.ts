import { supabase } from './supabase'
import { AppSettings } from './settings'
import { groupByMonth } from './dtr'
import { buildDtrPdf } from './dtrPdf'
import { buildDiaryPdf, CriterionScores } from './diaryExport'
import { mergeToPdf, requirementItems, MergeItem } from './merge'
import { StudentRow, fullName } from './student'
import { downloadBlob, pdfBlob } from './pdfUtil'
import { safeFilePart } from './files'

/**
 * Iisang PDF ng lahat ng requirements ng estudyante (ayon sa checklist).
 * Kapag withRecords: kasama rin ang DTR (CS Form 48) at ang Diary na galing sa app.
 */
export async function downloadMergedRequirements(student: StudentRow, settings: AppSettings, withRecords: boolean, onProgress?: (msg: string) => void) {
  onProgress?.('Kinukuha ang listahan...')
  const { data: reqs, error } = await supabase.from('requirements').select('requirement_name, file_url').eq('lrn', student.lrn)
  if (error) throw error
  const items: MergeItem[] = requirementItems((reqs ?? []).filter(r => r.file_url))
  const name = fullName(student)

  const requirementItemsCount = items.length
  if (withRecords) {
    onProgress?.('Ginagawa ang DTR...')
    const { data: att } = await supabase.from('attendance').select('date, morning_in, morning_out, afternoon_in, afternoon_out').eq('lrn', student.lrn).order('date')
    const months = groupByMonth(att ?? [], settings)
    if (months.length) items.push({ title: 'Daily Time Record (CS Form 48)', bytes: await buildDtrPdf(months, { name }, settings) })

    onProgress?.('Ginagawa ang Diary...')
    const { data: diary } = await supabase.from('diary').select('*').eq('lrn', student.lrn).order('day_number')
    if (diary && diary.length) {
      const { data: sc } = await supabase.from('diary_scores').select('diary_id, criteria, score').in('diary_id', diary.map(d => d.id))
      const scores: CriterionScores = {}
      for (const s of sc ?? []) (scores[s.diary_id] ||= {})[s.criteria] = Number(s.score)
      items.push({
        title: 'Daily Diary',
        bytes: await buildDiaryPdf(diary, { name, lrn: student.lrn, section: student.section, venue: student.deployment_area || '', schoolName: settings.school_name, schoolYear: settings.school_year }, scores),
      })
    }

    onProgress?.('Ginagawa ang Answer Sheets...')
    const { data: mods } = await supabase.from('module_answers').select('module_no, answers').eq('lrn', student.lrn).order('module_no')
    if (mods && mods.length) {
      const { MODULES } = await import('./modules')
      const { buildSheetPdf } = await import('./moduleSheet')
      const list = mods.map((m: any) => ({ def: MODULES[m.module_no - 1], answers: m.answers ?? {} })).filter(m => m.def)
      items.splice(requirementItemsCount, 0, { title: 'Pre-Immersion Module Answer Sheets', bytes: await buildSheetPdf(list, { name, section: student.section, schoolName: settings.school_name, schoolYear: settings.school_year }) })
    }
  }

  if (!items.length) throw new Error('Wala pang na-upload na requirements.')
  const { bytes, failed } = await mergeToPdf(
    items,
    { name, lrn: student.lrn, section: student.section, venue: student.deployment_area || '', schoolName: settings.school_name, schoolYear: settings.school_year },
    withRecords ? 'Work Immersion Portfolio' : 'Work Immersion Requirements',
    (d, t) => onProgress?.(`Pinagsasama ang files (${d}/${t})...`),
  )
  const kind = withRecords ? 'Portfolio' : 'Requirements'
  downloadBlob(pdfBlob(bytes), `${kind}_${student.lrn}_${safeFilePart(student.last_name)}_${safeFilePart(student.first_name)}.pdf`)
  return failed
}
