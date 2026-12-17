/** Mga uri at bahagi ng Daily Diary (walang mabibigat na library dito). */

export interface DiaryEntry {
  id?: string
  day_number: number
  date: string | null
  activities?: string | null
  learnings?: string | null
  issues?: string | null
  resolutions?: string | null
  entry_text?: string | null
  image_urls?: string[] | null
  image_captions?: string[] | null
  rubric_score?: number | null
  teacher_feedback?: string | null
  updated_at?: string | null
}

export interface DiaryOwner {
  name: string
  lrn: string
  section?: string
  venue?: string
  schoolName: string
  schoolYear: string
}

/** Score bawat criterion (galing sa diary_scores), naka-key sa pangalan ng criterion */
export type CriterionScores = Record<string, Record<string, number>>   // diary id → { criteria name → score }

export const DIARY_SECTIONS: { key: keyof DiaryEntry; title: string; prompt: string }[] = [
  { key: 'activities', title: 'Tasks and Activities Performed', prompt: 'Anong mga gawain ang ginawa mo ngayong araw? Isa-isahin.' },
  { key: 'learnings', title: 'Learnings and Achievements', prompt: 'Ano ang natutunan at nagawa mo? Paano ito konektado sa strand o kursong gusto mo?' },
  { key: 'issues', title: 'Issues or Problems Encountered', prompt: 'Anong problema o hamon ang naranasan mo?' },
  { key: 'resolutions', title: 'Resolutions / Actions Taken', prompt: 'Paano mo ito nalutas, o ano ang gagawin mo sa susunod?' },
]

