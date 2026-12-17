import { COURSE_TO_FIELD, FIELD_TO_AREAS, SCHOOLS, SECTIONS } from '../lib/constants'
import { Field } from './ui'

export interface StudentInfo {
  firstName: string; lastName: string; middleName: string; sex: string; section: string
  course: string; field: string; deploymentArea: string; schoolName: string
}

/** Pangalan, section, course at deployment area: iisang form para sa Register at Profile */
export default function StudentFields({ value, onChange }: { value: StudentInfo; onChange: (v: StudentInfo) => void }) {
  const set = (patch: Partial<StudentInfo>) => onChange({ ...value, ...patch })
  const setCourse = (course: string) => {
    const field = COURSE_TO_FIELD[course]
    set({ course, field, deploymentArea: FIELD_TO_AREAS[field]?.[0] || '', schoolName: '' })
  }
  const areas = FIELD_TO_AREAS[value.field] || []
  const isEducation = value.field === 'Education'

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="First name"><input required value={value.firstName} onChange={e => set({ firstName: e.target.value })} className="input" autoComplete="given-name" /></Field>
        <Field label="Last name"><input required value={value.lastName} onChange={e => set({ lastName: e.target.value })} className="input" autoComplete="family-name" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Middle name"><input value={value.middleName} onChange={e => set({ middleName: e.target.value })} className="input" autoComplete="additional-name" /></Field>
        <Field label="Sex">
          <select value={value.sex} onChange={e => set({ sex: e.target.value })} className="input">
            <option value="Male">Male</option><option value="Female">Female</option>
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Section">
          <select value={value.section} onChange={e => set({ section: e.target.value })} className="input">
            {SECTIONS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Course na gusto">
          <select value={value.course} onChange={e => setCourse(e.target.value)} className="input">
            {Object.keys(COURSE_TO_FIELD).map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Field"><input readOnly value={value.field} className="input bg-paper text-ink-mute" /></Field>
        {isEducation ? (
          <Field label="School (venue)">
            <select required value={value.schoolName} onChange={e => set({ schoolName: e.target.value })} className="input">
              <option value="" disabled>Pumili ng school</option>
              {SCHOOLS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Deployment area (venue)">
            <select required value={value.deploymentArea} onChange={e => set({ deploymentArea: e.target.value })} className="input">
              <option value="" disabled>Pumili ng area</option>
              {areas.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </Field>
        )}
      </div>
    </div>
  )
}
