import { RUBRIC_CATEGORIES, RUBRIC_LEVELS, levelRange } from '../lib/constants'

/** Buong rubric na may paglalarawan bawat antas. Nakikita ng estudyante at teacher. */
export default function RubricCard({ compact = false }: { compact?: boolean }) {
  return (
    <div className="space-y-3">
      {RUBRIC_CATEGORIES.map(cat => (
        <div key={cat.id} className="rounded-xl border border-line overflow-hidden">
          <div className="flex items-center justify-between gap-2 bg-paper px-3 py-2">
            <p className="font-bold text-sm text-ink">{cat.name}</p>
            <span className="chip bg-primary text-white">{cat.max} pts</span>
          </div>
          {!compact && <p className="px-3 pt-2 text-xs text-ink-mute">{cat.description}</p>}
          <div className="divide-y divide-line">
            {cat.levels.map((lv, i) => (
              <div key={i} className="flex gap-3 px-3 py-2 text-xs">
                <span className="shrink-0 w-[86px]">
                  <span className="block font-bold text-ink">{RUBRIC_LEVELS[i].name}</span>
                  <span className="text-ink-mute tabular-nums">{levelRange(cat.max, i)}</span>
                </span>
                <span className="text-ink-soft">{lv}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
