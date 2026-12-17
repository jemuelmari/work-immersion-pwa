// Iisang listahan para sa Register, Profile, at Teacher pages.

export const TOTAL_DAYS = 20
export const MAX_DIARY_PHOTOS = 2

export const SECTIONS = ['12 GAS', '12 HUMSS']

export const COURSE_TO_FIELD: Record<string, string> = {
  'Nursing': 'Health', 'Medical Technology': 'Health', 'Caregiving': 'Health',
  'BS Agriculture': 'Agriculture', 'Agribusiness': 'Agriculture', 'Animal Science': 'Agriculture',
  'IT': 'Engineering/IT', 'Civil Engineering': 'Engineering/IT', 'Electrical Engineering': 'Engineering/IT', 'Computer Science': 'Engineering/IT', 'Geodetic Engineering': 'Engineering/IT',
  'Accountancy': 'Business', 'Business Admin': 'Business', 'Entrepreneurship': 'Business', 'Marketing': 'Business',
  'BEEd': 'Education', 'BSEd': 'Education', 'Early Childhood Education': 'Education'
}

export const FIELD_TO_AREAS: Record<string, string[]> = {
  'Health': ['RHU San Jose', 'Lying-In Clinic', 'Hospital'],
  'Agriculture': ['SHEBA', 'Department of Agriculture', 'Farm'],
  'Engineering/IT': ['LGU San Jose', 'Construction Site', 'IT Company'],
  'Business': ['LGU San Jose', "Papay's Bakeshop", 'Bank', 'Office'],
  'Education': []
}

export const SCHOOLS = ['Sta. Cruz Elementary School', 'Iba Elementary School', 'San Jose National High School', 'Other School']

/**
 * Requirements (batay sa Work Immersion Requirements Checklist ng paaralan at sa Curriculum Guide).
 * Ang `name` ang naka-save sa database. Huwag palitan ang `name` ng mga luma para hindi mawala ang na-upload na.
 */
export interface RequirementDef { name: string; label: string; group: 'pre' | 'portfolio'; hint: string }

export const REQUIREMENTS: RequirementDef[] = [
  { name: 'Barangay Clearance', label: 'Barangay Clearance', group: 'pre', hint: 'Mula sa barangay hall kung saan ka nakatira.' },
  { name: "Mayor's Clearance", label: "Mayor's Clearance", group: 'pre', hint: 'Mula sa Municipal/City Hall.' },
  { name: 'Birth Certificate', label: 'PSA Birth Certificate', group: 'pre', hint: 'Malinaw na scan o litrato ng PSA copy.' },
  { name: 'Application Letter and Resume', label: 'Résumé and Application Letter', group: 'pre', hint: 'Iisang PDF: résumé + application letter.' },
  { name: 'Certificate of Indigence', label: 'Certificate of Indigency', group: 'pre', hint: 'Mula sa barangay o MSWDO.' },
  { name: 'Medical Certificate', label: 'Medical Certificate', group: 'pre', hint: 'Pirmado ng doktor o ng RHU.' },
  { name: 'Parental Consent', label: "Waiver / Parent's Consent", group: 'pre', hint: 'Pirmado ng magulang o guardian.' },
  { name: 'Insurance (RCY/BSP)', label: 'Insurance (RCY/BSP)', group: 'pre', hint: 'Kopya ng insurance card o resibo.' },
  { name: 'Pictures with Captions', label: 'Highlights of Activities (Pictures with Captions)', group: 'portfolio', hint: 'Mga litrato sa work site, may caption bawat isa.' },
  { name: 'Accomplished Forms', label: 'Accomplished Forms', group: 'portfolio', hint: 'Mga form na sinagutan mo (hal. company profile, business process).' },
  { name: 'Sample Written Output', label: 'Sample Written Output', group: 'portfolio', hint: 'Halimbawa ng sulatin o report na ginawa mo.' },
  { name: 'Module Answer Sheets', label: 'Pre-Immersion Module (Answer Sheets)', group: 'portfolio', hint: 'Sinagutang answer sheets ng Modules 1–6.' },
  { name: 'Work Appraisal Form', label: "Work Appraisal Form (Supervisor's Rating)", group: 'portfolio', hint: 'Rating mula sa supervisor sa venue.' },
  { name: 'Reflection Paper', label: 'Reflection Paper and Updated Résumé', group: 'portfolio', hint: 'Post-immersion: reflection + updated résumé.' },
]

/** Para sa lumang code: listahan ng pangalan lang */
export const REQUIRED_DOCS = REQUIREMENTS.map(r => r.name)
/** Inaayos ayon sa pagkakasunod-sunod ng checklist */
export function orderByChecklist<T extends { requirement_name: string }>(rows: T[]): T[] {
  const idx = (n: string) => { const i = REQUIREMENTS.findIndex(r => r.name === n); return i === -1 ? 999 : i }
  return [...rows].sort((a, b) => idx(a.requirement_name) - idx(b.requirement_name))
}

export const requirementLabel = (name: string) => REQUIREMENTS.find(r => r.name === name)?.label ?? name

/**
 * Rubric ng Daily Diary (100 puntos). Batay sa nilalaman ng weekly diary sa Curriculum Guide:
 * account ng gawain, mga natutunan at nagawa, mga problemang hinarap at kung paano nalutas, at litrato na may caption.
 */
export const RUBRIC_CATEGORIES = [
  {
    id: 'tasks', name: 'Tasks and Activities Performed', max: 25,
    description: 'Kumpleto at tiyak ang paglalarawan ng mga ginawa sa araw na iyon.',
    levels: [
      'Malinaw, kumpleto at tiyak ang lahat ng gawain, kasama ang oras o pagkakasunod-sunod.',
      'Kumpleto ang mga gawain pero kulang sa detalye ang ilan.',
      'Iilan lang ang nabanggit na gawain at pangkalahatan ang paglalarawan.',
      'Halos walang nailarawang gawain.',
    ],
  },
  {
    id: 'learnings', name: 'Learnings and Achievements', max: 25,
    description: 'Ano ang natutunan at nagawa, at paano ito konektado sa strand o kursong gusto mo.',
    levels: [
      'Malalim ang pagninilay at malinaw ang ugnayan sa sariling strand o kurso.',
      'May malinaw na natutunan pero hindi gaanong naiugnay sa strand o kurso.',
      'Pangkalahatan ang natutunan ("marami akong natutunan").',
      'Walang nabanggit na natutunan.',
    ],
  },
  {
    id: 'issues', name: 'Issues Faced and Resolutions', max: 20,
    description: 'Problemang hinarap sa araw na iyon at kung paano ito nalutas o lulutasin.',
    levels: [
      'Malinaw ang problema at makatwiran at tiyak ang ginawang solusyon.',
      'May problema at solusyon pero kulang sa paliwanag.',
      'May problema pero walang malinaw na solusyon (o kabaligtaran).',
      'Walang laman ang bahaging ito.',
    ],
  },
  {
    id: 'photos', name: 'Photo Documentation', max: 15,
    description: 'Dalawang litrato ng gawain sa araw na iyon, may maikli at malinaw na caption.',
    levels: [
      '2 malinaw na litrato ng aktuwal na gawain, may tiyak na caption.',
      '2 litrato pero kulang o pangkalahatan ang caption.',
      '1 litrato lang, o hindi kita ang gawain.',
      'Walang litrato.',
    ],
  },
  {
    id: 'language', name: 'Organization and Language', max: 15,
    description: 'Maayos ang daloy, tama ang baybay, bantas at gamit ng salita.',
    levels: [
      'Maayos ang daloy at halos walang mali sa baybay at bantas.',
      'Maayos ang daloy pero may ilang mali.',
      'Magulo ang daloy at maraming mali.',
      'Mahirap intindihin.',
    ],
  },
]

/** Mga antas ng rubric at ang katumbas na bahagdan ng puntos */
export const RUBRIC_LEVELS = [
  { name: 'Excellent', pct: [0.9, 1] },
  { name: 'Proficient', pct: [0.75, 0.89] },
  { name: 'Developing', pct: [0.6, 0.74] },
  { name: 'Beginning', pct: [0, 0.59] },
] as const

export const levelRange = (max: number, i: number) => {
  const [lo, hi] = RUBRIC_LEVELS[i].pct
  return `${Math.ceil(max * lo)}–${Math.floor(max * hi)}`
}

// "juan DELA cruz" → "Juan Dela Cruz". Gumagana rin sa ñ at may gitling (Santos-Reyes).
export const normalizeName = (str: string | null | undefined) => {
  if (!str) return ''
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('en-PH')
    .replace(/(^|[\s\-'])(\p{L})/gu, (_m, sep: string, ch: string) => sep + ch.toLocaleUpperCase('en-PH'))
}

// Petsa sa Pilipinas (YYYY-MM-DD), kahit iba ang timezone ng device
export const manilaDate = (d: Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
