import { FileText, FileType2 } from 'lucide-react'
import { TEMPLATES, STAGE_LABEL, TemplateFile } from '../lib/templates'
import { Card, Screen, SectionHeader } from '../components/ui'

const STAGES: TemplateFile['stage'][] = ['forms', 'pre', 'proper', 'post']

export default function Templates({ onBack }: { onBack: () => void }) {
  return (
    <Screen title="Forms and Templates" subtitle="Opisyal na files para sa Work Immersion" onBack={onBack}>
      <p className="text-sm text-ink-soft px-1">I-tap ang <b>PDF</b> para tingnan o i-print, o ang <b>Word</b> para ma-edit. Batay ang laman sa Work Immersion Curriculum Guide.</p>
      {STAGES.map(st => (
        <div key={st} className="space-y-2">
          <SectionHeader title={STAGE_LABEL[st]} />
          <Card padded={false} className="divide-y divide-line">
            {TEMPLATES.filter(t => t.stage === st).map(t => (
              <div key={t.id} className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-ink text-[15px]">{t.title}</p>
                  <p className="text-xs text-ink-mute mt-0.5">{t.desc}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  {t.pdf && <a href={`/templates/${t.pdf}`} target="_blank" rel="noopener noreferrer" className="btn-soft btn-sm"><FileText size={14} /> PDF</a>}
                  {t.docx && <a href={`/templates/${t.docx}`} download className="btn-secondary btn-sm"><FileType2 size={14} /> Word</a>}
                </div>
              </div>
            ))}
          </Card>
        </div>
      ))}
    </Screen>
  )
}
