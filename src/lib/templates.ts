/** Opisyal na files ng Work Immersion (nasa public/templates). */
export interface TemplateFile {
  id: string
  title: string
  desc: string
  stage: 'pre' | 'proper' | 'post' | 'forms'
  pdf?: string
  docx?: string
}

export const TEMPLATES: TemplateFile[] = [
  { id: 'checklist', title: 'Requirements Checklist', desc: 'Listahan ng lahat ng ipapasa bago, habang at pagkatapos ng immersion.', stage: 'forms', pdf: '01_Requirements_Checklist.pdf', docx: '01_Requirements_Checklist.docx' },
  { id: 'consent', title: "Parent's Consent and Waiver", desc: 'Pirmado ng magulang o guardian bago ang deployment.', stage: 'forms', pdf: '02_Parents_Consent_and_Waiver.pdf', docx: '02_Parents_Consent_and_Waiver.docx' },
  { id: 'slm', title: 'Pre-Immersion Self-Learning Modules 1–6', desc: 'Orientation, Work Ethics, Safety, Rights and Duties, Credentials, Portfolio.', stage: 'pre', pdf: '03_PreImmersion_SLM_Modules_1-6.pdf', docx: '03_PreImmersion_SLM_Modules_1-6.docx' },
  { id: 'answers', title: 'Pre-Immersion Answer Sheets', desc: 'Sagutang papel para sa Modules 1–6 (bahagi ng portfolio).', stage: 'pre', pdf: '04_PreImmersion_Answer_Sheets.pdf', docx: '04_PreImmersion_Answer_Sheets.docx' },
  { id: 'resume', title: 'Résumé and Application Letter Template', desc: 'Gabay na format para sa Module 5 at sa updated résumé.', stage: 'pre', pdf: '05_Resume_and_Application_Letter.pdf', docx: '05_Resume_and_Application_Letter.docx' },
  { id: 'diary', title: 'Daily Diary (printable)', desc: 'Para sa mga walang cellphone o gustong sulat-kamay. May puwang para sa 2 litrato at rubric.', stage: 'proper', pdf: '06_Daily_Diary.pdf', docx: '06_Daily_Diary.docx' },
  { id: 'dtr', title: 'Daily Time Record (CS Form 48)', desc: 'Blangkong DTR. Sa app, kusang napupunan ito mula sa time in/out.', stage: 'proper', pdf: 'CS_Form_48.pdf' },
  { id: 'proper', title: 'Immersion Proper Worksheets', desc: 'Company profile, organizational chart, business processes at flow chart.', stage: 'proper', pdf: '07_Immersion_Proper_Worksheets.pdf', docx: '07_Immersion_Proper_Worksheets.docx' },
  { id: 'appraisal', title: "Work Appraisal Form (Supervisor's Rating)", desc: 'Sinasagutan ng supervisor sa partner institution.', stage: 'proper', pdf: '08_Work_Appraisal_Form.pdf', docx: '08_Work_Appraisal_Form.docx' },
  { id: 'post', title: 'Post-Immersion: Portfolio and Reflection', desc: 'Title page, contents, highlights, reflection paper at portfolio rubric.', stage: 'post', pdf: '09_Post_Immersion_Portfolio_and_Reflection.pdf', docx: '09_Post_Immersion_Portfolio_and_Reflection.docx' },
]

export const STAGE_LABEL: Record<TemplateFile['stage'], string> = {
  forms: 'Checklist at forms',
  pre: 'Pre-immersion',
  proper: 'Immersion proper',
  post: 'Post-immersion',
}
