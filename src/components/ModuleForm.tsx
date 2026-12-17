import { Check, X } from 'lucide-react'
import { Answers, ModuleDef, Part, Section, sectionMax, isAutoPart } from '../lib/modules'

interface Marks { items: Record<string, boolean>; key: Record<string, string> }

interface Props {
  module: ModuleDef
  answers: Answers
  onChange?: (key: string, value: string) => void   // wala = read-only
  marks?: Marks                                      // teacher lang
  manual?: { scores: Record<string, number | ''>; onScore: (sectionId: string, v: number | '') => void }
  sectionScores?: Record<string, { score: number; max: number }> | null
}

const optBtn = (on: boolean, state?: 'ok' | 'bad' | 'key') =>
  `min-h-[44px] rounded-xl border text-left px-3 py-2 text-sm transition-colors ${
    state === 'ok' ? 'border-emerald-500 bg-emerald-50 text-emerald-800 font-semibold'
    : state === 'bad' ? 'border-red-400 bg-red-50 text-red-700 font-semibold'
    : state === 'key' ? 'border-emerald-500 border-dashed text-emerald-700'
    : on ? 'border-primary bg-primary-50 text-primary-800 font-semibold' : 'border-line bg-white text-ink-soft'}`

function Mark({ ok }: { ok: boolean | undefined }) {
  if (ok === undefined) return null
  return ok
    ? <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-500 text-white shrink-0"><Check size={14} /></span>
    : <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-500 text-white shrink-0"><X size={14} /></span>
}

export default function ModuleForm({ module, answers, onChange, marks, manual, sectionScores }: Props) {
  const ro = !onChange
  const v = (k: string) => answers[k] ?? ''
  const set = (k: string, val: string) => onChange?.(k, val)

  const renderPart = (s: Section, p: Part, pi: number) => {
    switch (p.kind) {
      case 'mc':
        return p.items.map((it, i) => {
          const id = `${s.id}.${i + 1}`
          const ans = v(id), key = marks?.key[id]
          return (
            <div key={id} className="space-y-2">
              <div className="flex gap-2"><span className="font-bold text-ink">{i + 1}.</span><p className="text-[15px] text-ink flex-1">{it.stem}</p><Mark ok={marks?.items[id]} /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-5">
                {it.options.map((o, oi) => {
                  const L = 'ABCD'[oi]
                  const state = marks ? (ans === L ? (L === key ? 'ok' : 'bad') : L === key ? 'key' : undefined) : undefined
                  return <button key={L} type="button" disabled={ro} onClick={() => set(id, L)} className={optBtn(ans === L, state)}><b className="mr-1.5">{L}.</b>{o}</button>
                })}
              </div>
            </div>
          )
        })
      case 'letter':
        return (
          <>
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-paper p-3">{p.box.map(b => <span key={b} className="chip bg-white border border-line text-ink-soft text-[12px] py-1">{b}</span>)}</div>
            {p.items.map((stem, i) => {
              const id = `${s.id}.${i + 1}`
              const ans = v(id), key = marks?.key[id]
              return (
                <div key={id} className="space-y-2">
                  <div className="flex gap-2"><span className="font-bold text-ink">{i + 1}.</span><p className="text-[15px] text-ink flex-1">{stem}</p><Mark ok={marks?.items[id]} /></div>
                  <div className="flex flex-wrap gap-1.5 pl-5">
                    {p.letters.map(L => {
                      const state = marks ? (ans === L ? (L === key ? 'ok' : 'bad') : L === key ? 'key' : undefined) : undefined
                      return <button key={L} type="button" disabled={ro} onClick={() => set(id, L)} className={`${optBtn(ans === L, state)} w-11 text-center px-0 font-bold`}>{L}</button>
                    })}
                  </div>
                </div>
              )
            })}
          </>
        )
      case 'tf':
      case 'mtf':
        return p.items.map((stem, i) => {
          const id = `${s.id}.${i + 1}`
          const ans = v(id), key = marks?.key[id]
          const labels = p.kind === 'tf' && p.labels ? p.labels : ['T', 'F']
          return (
            <div key={id} className="space-y-2">
              <div className="flex gap-2"><span className="font-bold text-ink">{i + 1}.</span><p className="text-[15px] text-ink flex-1">{stem}</p><Mark ok={marks?.items[id]} /></div>
              <div className="flex gap-2 pl-5">
                {(['T', 'F'] as const).map((L, li) => {
                  const state = marks ? (ans === L ? (L === key ? 'ok' : 'bad') : L === key ? 'key' : undefined) : undefined
                  return <button key={L} type="button" disabled={ro} onClick={() => set(id, L)} className={`${optBtn(ans === L, state)} flex-1 text-center font-bold`}>{labels[li] === 'T' ? 'True' : labels[li] === 'F' ? 'False' : labels[li]}</button>
                })}
              </div>
              {p.kind === 'mtf' && (ans === 'F' || v(`${id}.fix`)) && (
                <input value={v(`${id}.fix`)} readOnly={ro} onChange={e => set(`${id}.fix`, e.target.value)} placeholder="Tamang salita o parirala" className="input ml-5 w-[calc(100%-1.25rem)]" />
              )}
            </div>
          )
        })
      case 'word':
        return p.items.map((it, i) => {
          const id = `${s.id}.${i + 1}`
          return (
            <div key={id} className="flex items-center gap-2">
              <span className="font-bold text-ink w-5">{i + 1}.</span>
              <div className="flex-1">
                <p className="text-sm text-ink-soft mb-1">{it.clue} <span className="text-ink-mute">({it.len} letters, starts with {it.first})</span></p>
                <div className="flex items-center gap-2">
                  <input value={v(id)} readOnly={ro} maxLength={it.len} onChange={e => set(id, e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder={it.first + '_'.repeat(it.len - 1)} className="input font-mono tracking-[0.3em] uppercase" />
                  <Mark ok={marks?.items[id]} />
                  {marks && marks.items[id] === false && <span className="text-xs text-emerald-700 font-semibold">{marks.key[id]}</span>}
                </div>
              </div>
            </div>
          )
        })
      case 'texts':
        return p.prompts.map((pr, i) => {
          const id = p.prompts.length === 1 ? p.id : `${p.id}.${i + 1}`
          return (
            <label key={id} className="block">
              {pr.label && <span className="block text-sm font-semibold text-ink mb-1.5">{pr.label}</span>}
              <textarea value={v(id)} readOnly={ro} onChange={e => set(id, e.target.value)} rows={Math.max(3, Math.min(pr.lines, 10))} className="input resize-y leading-relaxed" />
            </label>
          )
        })
      case 'table':
        return (
          <div key={pi} className="space-y-2">
            {p.title && <p className="text-sm font-semibold text-ink">{p.title}</p>}
            {Array.from({ length: p.rows }, (_, r) => (
              <div key={r} className="rounded-xl border border-line p-3 space-y-2 bg-paper/40">
                {p.rows > 1 && <p className="text-xs font-bold text-ink-mute">#{r + 1}</p>}
                <div className={`grid gap-2 ${p.columns.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                  {p.columns.map((c, ci) => {
                    const id = `${p.id}.${r + 1}.${ci + 1}`
                    return (
                      <label key={id} className="block">
                        <span className="block text-[12px] font-semibold text-ink-mute mb-1">{c}</span>
                        <textarea value={v(id)} readOnly={ro} onChange={e => set(id, e.target.value)} rows={p.rowHeight ?? 2} className="input resize-y text-sm" />
                      </label>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      case 'check':
        return p.labels.map((l, i) => {
          const id = `${p.id}.${i + 1}`
          return (
            <label key={id} className="flex items-center gap-3 min-h-[44px]">
              <input type="checkbox" disabled={ro} checked={v(id) === 'true'} onChange={e => set(id, e.target.checked ? 'true' : 'false')} className="w-5 h-5 accent-[#0F5E54]" />
              <span className="text-[15px] text-ink">{l}</span>
            </label>
          )
        })
      case 'list':
        return Array.from({ length: p.n }, (_, i) => {
          const id = p.n === 1 ? p.id : `${p.id}.${i + 1}`
          return <input key={id} value={v(id)} readOnly={ro} onChange={e => set(id, e.target.value)} placeholder={p.label ?? `${i + 1}.`} className="input" />
        })
      case 'pyramid':
        return (
          <div className="space-y-2">
            {[[1], [2, 3], [4, 5, 6], [7, 8, 9, 10]].map((row, ri) => (
              <div key={ri} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0,1fr))`, paddingInline: `${(3 - ri) * 9}%` }}>
                {row.map(n => <input key={n} value={v(`${p.id}.${n}`)} readOnly={ro} onChange={e => set(`${p.id}.${n}`, e.target.value)} placeholder={String(n)} className="input text-center text-sm px-1" />)}
              </div>
            ))}
          </div>
        )
      case 'mock':
        return Array.from({ length: p.n }, (_, i) => {
          const id = `${p.id}.${i + 1}`
          return (
            <div key={id} className="rounded-xl border border-line p-3 space-y-2">
              <select value={v(`${id}.q`)} disabled={ro} onChange={e => set(`${id}.q`, e.target.value)} className="input">
                <option value="">Pumili ng tanong...</option>
                {Array.from({ length: p.questions }, (_, q) => <option key={q} value={String(q + 1)}>Question {q + 1}</option>)}
              </select>
              <textarea value={v(`${id}.a`)} readOnly={ro} onChange={e => set(`${id}.a`, e.target.value)} rows={4} className="input resize-y" placeholder="Sagot" />
            </div>
          )
        })
    }
  }

  return (
    <div className="space-y-4">
      {module.sections.map(s => {
        const auto = s.parts.some(isAutoPart)
        const sc = sectionScores?.[s.id]
        return (
          <section key={s.id} className="card overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 bg-primary text-white">
              <h3 className="font-bold flex-1">{s.title}</h3>
              {auto && <span className="chip bg-white/15 text-white">{sc ? `${sc.score}/${sc.max}` : 'auto-check'}</span>}
              {s.points ? (
                manual
                  ? <span className="flex items-center gap-1 text-sm">
                      <input type="number" inputMode="numeric" min={0} max={s.points} value={manual.scores[s.id] ?? ''} onChange={e => manual.onScore(s.id, e.target.value === '' ? '' : Math.max(0, Math.min(s.points!, Number(e.target.value))))}
                        className="w-14 rounded-lg px-2 py-1 text-ink text-center font-bold" placeholder="—" />/ {s.points}
                    </span>
                  : <span className="chip bg-white/15 text-white">{sectionScores?.[`m:${s.id}`] ? `${sectionScores[`m:${s.id}`].score}/${s.points}` : `${s.points} pts`}</span>
              ) : null}
              {!auto && !s.points && <span className="chip bg-white/15 text-white">{sectionMax(s) ? '' : 'walang score'}</span>}
            </div>
            <div className="p-4 space-y-4">
              {s.directions && <p className="text-sm text-ink-mute">{s.directions}</p>}
              {s.parts.map((p, pi) => <div key={pi} className="space-y-3">{renderPart(s, p, pi)}</div>)}
            </div>
          </section>
        )
      })}
    </div>
  )
}
