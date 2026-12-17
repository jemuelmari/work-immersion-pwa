/**
 * Pre-Immersion Modules 1–6: mga tanong at sagutang bahagi.
 * WALANG ANSWER KEY DITO. Ang key ay nasa database (module_keys), teacher lang ang nakakabasa,
 * at doon din ginagawa ang auto-check pagka-submit.
 *
 * Answer ids: "<section>.<n>" para sa auto-check (hal. "pre.3"); ibang bahagi ay may sariling id.
 */

export type Part =
  | { kind: 'mc'; items: { stem: string; options: string[] }[] }
  | { kind: 'letter'; box: string[]; letters: string[]; items: string[] }
  | { kind: 'tf'; items: string[]; labels?: [string, string] }
  | { kind: 'mtf'; items: string[] }
  | { kind: 'word'; items: { first: string; len: number; clue: string }[] }
  | { kind: 'texts'; id: string; prompts: { label?: string; lines: number }[] }
  | { kind: 'table'; id: string; title?: string; columns: string[]; rows: number; rowLabels?: string[]; rowHeight?: number }
  | { kind: 'check'; id: string; labels: string[] }
  | { kind: 'list'; id: string; n: number; label?: string }
  | { kind: 'pyramid'; id: string }
  | { kind: 'mock'; id: string; n: number; questions: number }

export interface Section {
  id: string
  title: string
  directions?: string
  /** Puntos na ibinibigay ng teacher (open-ended). Walang points = auto-check o walang score. */
  points?: number
  parts: Part[]
}

export interface ModuleDef {
  no: number
  title: string
  short: string
  objectives: string
  sections: Section[]
}

export const isAutoPart = (p: Part) => p.kind === 'mc' || p.kind === 'letter' || p.kind === 'tf' || p.kind === 'mtf' || p.kind === 'word'
export const autoCount = (s: Section) => s.parts.reduce((t, p) => t + (isAutoPart(p) ? (p as any).items.length : 0), 0)
export const sectionMax = (s: Section) => autoCount(s) + (s.points ?? 0)
export const moduleMax = (m: ModuleDef) => m.sections.reduce((t, s) => t + sectionMax(s), 0)
export const manualMax = (m: ModuleDef) => m.sections.reduce((t, s) => t + (s.points ?? 0), 0)

const ABCD = (opts: string[]) => opts

export const MODULES: ModuleDef[] = [
  // ===================================================================
  {
    no: 1, title: 'Orientation to Work Immersion', short: 'Orientation',
    objectives: 'Define Work Immersion; describe its parts, terms, rules and the MOA.',
    sections: [
      { id: 'pre', title: 'Pretest', directions: 'Choose the letter of the best answer.', parts: [{ kind: 'mc', items: [
        { stem: 'What is the minimum number of hours required for Work Immersion?', options: ABCD(['40 hours', '80 hours', '120 hours', '320 hours']) },
        { stem: 'Which DepEd Order is the basis of Work Immersion in all senior high schools?', options: ['DO 40, s. 2015', 'DO 30, s. 2017', 'DO 8, s. 2015', 'DO 39, s. 2018'] },
        { stem: 'Who supervises the learners at the venue together with the Work Immersion Teacher?', options: ['School Head', 'Partnership Focal Person', 'Partner Institution Supervisor', 'Class adviser'] },
        { stem: 'Which document spells out the terms agreed upon by the school and the partner?', options: ["Parent's consent", 'Memorandum of Agreement', 'Daily Time Record', 'Work Appraisal Form'] },
        { stem: 'Which of these is NOT part of the three parts of Work Immersion?', options: ['Pre-immersion', 'Immersion proper', 'Post-immersion', 'Pre-employment'] },
      ] }] },
      { id: 'ga', title: 'Guided Activity: Know the Terms', directions: 'Match each definition with the correct term.', parts: [{ kind: 'letter',
        box: ['A. Partnership', 'B. Work Immersion', 'C. Partner Institution', 'D. Work Immersion Teacher', 'E. Memorandum of Agreement', 'F. Work Immersion Venue', 'G. School Partnership Focal Person', 'H. Partner Institution Supervisor'],
        letters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
        items: [
          'Public or private institutions or organizations that are able and willing to lend their expertise and resources.',
          'The SHS subject that involves hands-on experience or work simulation where learners apply their competencies.',
          'The person authorized to seek partnerships between DepEd and institutions (DO 40, s. 2015).',
          "School personnel assigned to supervise learners at the venue together with the partner's supervisor.",
          'A legally binding document that spells out the terms and conditions agreed upon by the parties.',
          'The place where Work Immersion is conducted; it must be safe, suitable for learning, and properly equipped.',
          'The counterpart of the Work Immersion Teacher at the partner institution.',
          'The relationship between the partner institution and the school, formalized through a MOA.',
        ] }] },
      { id: 'a1', title: 'Activity 1: Leverage', points: 10, parts: [
        { kind: 'table', id: 'a1.t', title: '1–2. Obstacles and actions', columns: ['Work Immersion obstacle', 'Action I will take'], rows: 5 },
        { kind: 'texts', id: 'a1.v', prompts: [{ label: '3. My preferred venue and why', lines: 5 }] },
      ] },
      { id: 'a2', title: 'Activity 2: Modified True or False', directions: 'T if true. If false, write F and the correct word or phrase.', parts: [{ kind: 'mtf', items: [
        'A learner who has not completed Work Immersion can still graduate from Senior High School.',
        'The Memorandum of Agreement is signed by the school and the partner institution.',
        'Work Immersion has three parts: pre-immersion, immersion proper, and post-immersion.',
        'A 16-year-old learner may stay at the venue for 10 hours a day as long as the supervisor agrees.',
        'There is an employer-employee relationship between the learner and the partner institution.',
      ] }] },
      { id: 'a3', title: 'Activity 3: Get Ready!', parts: [{ kind: 'check', id: 'a3', labels: ["Parent's Consent and Waiver signed and submitted"] }] },
      { id: 'wu', title: 'Wrap-up', points: 5, parts: [{ kind: 'table', id: 'wu', columns: ['What I learned', 'My reflection', 'What I will do'], rows: 1, rowHeight: 5 }] },
      { id: 'val', title: 'Valuing', points: 5, directions: 'What will you do to show the partner that you are ready to learn and that our school can be trusted? (5 to 8 sentences)', parts: [{ kind: 'texts', id: 'val', prompts: [{ lines: 8 }] }] },
      { id: 'post', title: 'Posttest', directions: 'Choose the letter of the best answer.', parts: [{ kind: 'mc', items: [
        { stem: 'Which is NOT one of the purposes of Work Immersion under DO 30, s. 2017?', options: ['To become familiar with the workplace', 'To experience employment simulation', 'To earn a salary while still in school', 'To apply competencies in actual work'] },
        { stem: 'Which part of Work Immersion includes presenting the portfolio?', options: ['Pre-immersion', 'Immersion proper', 'Post-immersion', 'Orientation'] },
        { stem: 'Which statement about Work Immersion is TRUE?', options: ['It does not need parental consent.', 'Learners pay the partner a fee.', 'It is required for SHS graduation.', 'It may run up to 12 hours a day.'] },
        { stem: 'Which DepEd Order clarified the delivery models of Work Immersion?', options: ['DO 40, s. 2015', 'DO 30, s. 2017', 'DO 39, s. 2018', 'DO 8, s. 2015'] },
        { stem: 'While your supervisor is away, you accidentally break a piece of equipment. What should you do?', options: ['Fix it quietly before anyone sees it.', 'Keep it to yourself and act normal.', 'Tell only a classmate about it.', 'Report it honestly to the supervisor.'] },
      ] }] },
    ],
  },
  // ===================================================================
  {
    no: 2, title: 'Work Ethics', short: 'Work Ethics',
    objectives: 'Define work ethics; describe ten work ethics; write an essay on proper conduct at the venue.',
    sections: [
      { id: 'pre', title: 'Pretest', directions: 'Choose the work ethic shown in each situation.', parts: [{ kind: 'letter',
        box: ['A. Commitment to Excellence', 'B. Cooperation', 'C. Honesty', 'D. Integrity and Loyalty', 'E. Productivity', 'F. Professionalism', 'G. Punctuality and Attendance', 'H. Reliability', 'I. Right Attitude', 'J. Teamwork'],
        letters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'],
        items: [
          'The supervisor leaves the office and the trainee keeps working on the assigned task without being watched.',
          'The trainee has not been late or absent since the first day.',
          'A trainee helps a co-trainee finish sorting files because they share the same deadline.',
          'The trainee returns the extra change that the store gave by mistake.',
          'Given an additional task, the trainee accepts it calmly and asks how it should be done.',
        ] }] },
      { id: 'rc', title: 'Recap', points: 3, directions: 'Name the three parts of Work Immersion and give one rule you must follow during the immersion proper.', parts: [{ kind: 'texts', id: 'rc', prompts: [{ lines: 3 }] }] },
      { id: 'a1', title: 'Activity 1: Work Ethics on the Go', points: 9, parts: [{ kind: 'texts', id: 'a1', prompts: [
        { label: '1. How will you keep an accurate record of your attendance?', lines: 3 },
        { label: '2. You may finish your encoding at home and you see bond paper and ballpens you could use. What will you do, and which work ethic applies?', lines: 3 },
        { label: '3. You may go home because your task is done, but the other trainees are still working. What will you do?', lines: 3 },
      ] }] },
      { id: 'a2', title: 'Activity 2: Work Ethics in Me', points: 5, parts: [
        { kind: 'list', id: 'a2.e', n: 1, label: 'Work ethic' },
        { kind: 'texts', id: 'a2.t', prompts: [{ label: 'Five sentences about times you practiced it', lines: 6 }] },
      ] },
      { id: 'wu', title: 'Wrap-up: Work Ethics Pyramid', points: 10, directions: 'Write the ten work ethics. Number 1 (top) is the one you think is most important.', parts: [{ kind: 'pyramid', id: 'wu' }] },
      { id: 'val', title: 'Valuing: How I will conduct myself at the venue (150–200 words)', points: 10, parts: [{ kind: 'texts', id: 'val', prompts: [{ lines: 14 }] }] },
      { id: 'post', title: 'Posttest', directions: 'Choose the letter of the best answer.', parts: [{ kind: 'mc', items: [
        { stem: 'While cleaning a room at the venue, you find a ₱1,000 bill on the floor. Which work ethic should you apply?', options: ['Honesty', 'Teamwork', 'Productivity', 'Punctuality'] },
        { stem: 'Which situation shows productivity?', options: ['Finishing the task within the time given', 'Admitting a mistake to the supervisor', 'Thanking co-workers for their help', 'Greeting everyone in the office'] },
        { stem: 'A trainee follows the rules, gets along with others and does not abuse privileges. Which work ethic is shown?', options: ['Integrity', 'Cooperation', 'Honesty', 'Reliability'] },
        { stem: 'You see a wet floor and no janitor or warning sign is around. What is the most responsible action?', options: ['Walk slowly and carefully past it.', 'Ignore it; it will dry in an hour.', 'Warn others only when you see them.', 'Put up a warning sign and report it.'] },
        { stem: 'Dressing properly, using proper language, and asking for help when unsure are signs of which work ethic?', options: ['Integrity and Loyalty', 'Commitment to Excellence', 'Professionalism', 'Teamwork'] },
      ] }] },
    ],
  },
  // ===================================================================
  {
    no: 3, title: 'Safety in the Workplace', short: 'Safety',
    objectives: 'Identify hazards and safety measures; explain OSHS and RA 11058.',
    sections: [
      { id: 'pre', title: 'Pretest', directions: 'Choose the letter of the best answer.', parts: [{ kind: 'mc', items: [
        { stem: 'What do you call anything that can cause injury, illness or damage?', options: ['Accident', 'Hazard', 'Injury', 'Risk control'] },
        { stem: 'Poor lighting and a slippery floor are examples of which type of hazard?', options: ['Physical', 'Biological', 'Chemical', 'Psychosocial'] },
        { stem: 'Which Republic Act strengthens compliance with occupational safety and health standards?', options: ['RA 10173', 'RA 11058', 'RA 9231', 'RA 10533'] },
        { stem: 'Lifting a heavy box with a bent back is an example of which type of hazard?', options: ['Chemical', 'Biological', 'Ergonomic', 'Psychosocial'] },
        { stem: 'Which is the first S in the 5S system of good housekeeping?', options: ['Seiton (set in order)', 'Seiri (sort)', 'Seiso (shine)', 'Shitsuke (sustain)'] },
      ] }] },
      { id: 'rc', title: 'Recap: What the signs mean', points: 4, directions: 'What does each sign (emergency exit, hard hat, caution, no smoking) tell you to do? Why do workplaces post signs?', parts: [{ kind: 'texts', id: 'rc', prompts: [{ lines: 4 }] }] },
      { id: 'a1', title: 'Activity 1: Spot the Hazard', points: 15, directions: 'Look at the three pictures in the module (Home, Warehouse, Office).', parts: [
        { kind: 'table', id: 'a1.h', title: 'A. Home', columns: ['Spot the hazard', 'Describe the risk', 'Make the change (control)'], rows: 5 },
        { kind: 'table', id: 'a1.w', title: 'B. Warehouse', columns: ['Spot the hazard', 'Describe the risk', 'Make the change (control)'], rows: 5 },
        { kind: 'table', id: 'a1.o', title: 'C. Office', columns: ['Spot the hazard', 'Describe the risk', 'Make the change (control)'], rows: 5 },
      ] },
      { id: 'a2', title: 'Activity 2: Risky Experience', points: 5, parts: [{ kind: 'texts', id: 'a2', prompts: [{ lines: 7 }] }] },
      { id: 'wu', title: 'Wrap-up', points: 5, parts: [{ kind: 'table', id: 'wu', columns: ['Old things I know', 'New things I learned', 'How it makes sense to me'], rows: 1, rowHeight: 5 }] },
      { id: 'val', title: 'Valuing', points: 5, directions: 'Can one worker who reports a hazard prevent more accidents than many safety signs? Explain with an example.', parts: [{ kind: 'texts', id: 'val', prompts: [{ lines: 7 }] }] },
      { id: 'post', title: 'Posttest', directions: 'Choose the letter of the best answer.', parts: [{ kind: 'mc', items: [
        { stem: 'Why are the Occupational Safety and Health Standards implemented?', options: ['For compliance with paperwork', 'For the safety and health of workers', 'For the popularity of the agency', 'For the evaluation of employers'] },
        { stem: 'You stay home because you have fever and cough. Which type of hazard are you helping to prevent at work?', options: ['Biological', 'Chemical', 'Ergonomic', 'Physical'] },
        { stem: 'Which type of hazard causes stress, anxiety and emotional strain?', options: ['Biological', 'Ergonomic', 'Physical', 'Psychosocial'] },
        { stem: 'You arrive at the shop and find spilled milk on the floor. What is the best thing to do?', options: ['Step around it and start working.', 'Ask who spilled it before acting.', 'Wait for the janitor to arrive.', 'Warn others, then clean and dry it.'] },
        { stem: "Which worker's duty is stated in RA 11058?", options: ['Report work hazards to the supervisor', 'Buy his or her own safety devices', 'Inspect the workplace for DOLE', 'Train new workers on safety rules'] },
      ] }] },
    ],
  },
  // ===================================================================
  {
    no: 4, title: 'Rights, Confidentiality, Conflict Resolution', short: 'Rights and Duties',
    objectives: 'Explain duties and rights under RA 11058, confidentiality and data privacy, and conflict resolution.',
    sections: [
      { id: 'pre', title: 'Pretest', directions: 'A = employer, B = worker, C = other persons.', parts: [{ kind: 'letter',
        box: ['A. Employer', 'B. Worker', 'C. Other persons'], letters: ['A', 'B', 'C'],
        items: [
          'Furnish a workplace free from hazards that may cause death, illness or physical harm.',
          'Comply with RA 11058 while renovating or installing devices in an establishment.',
          'Provide first aid arrangements and measures for emergencies and accidents.',
          'Report accidents, dangerous occurrences and hazards to the employer and to DOLE.',
          'Make proper use of safety devices and follow instructions to prevent accidents.',
        ] }] },
      { id: 'rc', title: 'Recap: Hazards in the office', points: 5, directions: 'Identify five hazards in the office picture and explain why each is a hazard.', parts: [{ kind: 'table', id: 'rc', columns: ['Hazard', 'Why it is a hazard'], rows: 5 }] },
      { id: 'a1', title: 'Activity 1: True or False', parts: [{ kind: 'tf', labels: ['TRUE', 'FALSE'], items: [
        'Because ideas about what is private differ from person to person, it is safest to treat all workplace information as confidential.',
        'When two workers are in conflict, the employer should wait a few weeks before addressing the issue.',
        'A worker may refuse unsafe work without informing anyone at all.',
        'Employers must inform workers about chemical, electrical, mechanical and ergonomic safety.',
        "A person's medical record is sensitive personal information.",
      ] }] },
      { id: 'a2', title: 'Activity 2: My Actions', points: 9, parts: [{ kind: 'texts', id: 'a2', prompts: [
        { label: '1. A group often gossips about other workers. You like them but do not want to join. What will you do?', lines: 3 },
        { label: '2. Your supervisor asks you to stay beyond your schedule every day, but you are a minor. What will you do?', lines: 3 },
        { label: "3. A co-trainee loudly tells everyone that the manager's relative was arrested. How will you respond?", lines: 3 },
      ] }] },
      { id: 'a3', title: 'Activity 3: Past and Future', points: 10, parts: [{ kind: 'texts', id: 'a3', prompts: [
        { label: 'A. A conflict I had and how it was resolved', lines: 6 },
        { label: 'B. Three rules I would set as team leader, with reasons', lines: 5 },
      ] }] },
      { id: 'wu', title: 'Wrap-up', points: 6, parts: [{ kind: 'texts', id: 'wu', prompts: [
        { label: '1. How will knowing workers\' rights and duties help you?', lines: 3 },
        { label: '2. What does confidentiality of data mean for you now?', lines: 3 },
        { label: '3. Why is resolving and preventing conflict important?', lines: 3 },
      ] }] },
      { id: 'val', title: 'Valuing', points: 5, directions: 'I will show full commitment to my work as a trainee by...', parts: [{ kind: 'texts', id: 'val', prompts: [{ lines: 6 }] }] },
      { id: 'post', title: 'Posttest', directions: 'Choose the letter of the best answer.', parts: [{ kind: 'mc', items: [
        { stem: 'A co-worker asks for your computer password so he can finish his report on your computer. What should you do?', options: ['Give it, since he is a co-worker.', 'Give it, then change it tomorrow.', 'Politely refuse and ask the supervisor.', 'Write it on paper and leave it.'] },
        { stem: 'Telling others that a co-worker is applying to another company breaks which kind of confidentiality?', options: ['Casual', 'Legal', 'Formal', 'Contractual'] },
        { stem: "Refusing to work, without reprisal, when DOLE finds imminent danger that the employer has not corrected is a worker's ___.", options: ['duty', 'right', 'privilege', 'penalty'] },
        { stem: 'Keeping confidential records to yourself shows which value?', options: ['Confidence', 'Flexibility', 'Creativity', 'Trustworthiness'] },
        { stem: 'You overhear two staff members discussing a serious problem of the company. What should you do?', options: ['Keep it to yourself.', 'Tell only your parents.', 'Share it with a trusted co-trainee.', 'Post it without naming the company.'] },
      ] }] },
    ],
  },
  // ===================================================================
  {
    no: 5, title: 'Appreciating the Importance of Credentials', short: 'Credentials',
    objectives: 'Prepare a résumé and application letter; secure clearances; practice interview skills.',
    sections: [
      { id: 'pre', title: 'Pretest', directions: 'Identify the document described.', parts: [{ kind: 'letter',
        box: ['B. Barangay Clearance', 'R. Résumé', 'P. Police Clearance', 'M. Mayor\'s Clearance', 'C. Medical Certificate'], letters: ['B', 'R', 'P', 'M', 'C'],
        items: [
          "It must be based on facts known to the doctor, including the doctor's own examination.",
          'It certifies that a person has no criminal record in the place where he or she lives, based on police records.',
          'It is signed by the Punong Barangay and is often required before securing other clearances.',
          "It summarizes a job seeker's education, skills and experience for an employer.",
          'It is issued by the municipal or city government and usually requires a police clearance first.',
        ] }] },
      { id: 'rc', title: 'Recap', points: 5, directions: 'A friend who is a suspect in a case asks you for documents from the law office where you signed a confidentiality agreement. How would you handle this?', parts: [{ kind: 'texts', id: 'rc', prompts: [{ lines: 5 }] }] },
      { id: 'a12', title: 'Activity 1 and 2', directions: 'Upload your résumé and application letter in Requirements (Résumé and Application Letter).', parts: [{ kind: 'check', id: 'a12', labels: ['Résumé attached', 'Application letter attached'] }] },
      { id: 'a3', title: 'Activity 3: Mock Interview (answer at least five)', points: 10, directions: '1 strength/weakness • 2 ideas rejected • 3 meaning of success • 4 changing deadlines • 5 a good team • 6 ideal supervisor', parts: [{ kind: 'mock', id: 'a3', n: 5, questions: 6 }] },
      { id: 'wu', title: 'Wrap-up', points: 8, parts: [{ kind: 'texts', id: 'wu', prompts: [
        { label: '1. What are the parts of a résumé?', lines: 2 },
        { label: '2. Why should you attach a résumé to an application letter?', lines: 2 },
        { label: '3. Why are clearances and a medical certificate required?', lines: 2 },
        { label: '4. What is one thing you will do to prepare for an interview?', lines: 2 },
      ] }] },
      { id: 'val', title: 'Valuing (about 100 words)', points: 5, parts: [{ kind: 'texts', id: 'val', prompts: [{ lines: 7 }] }] },
      { id: 'post', title: 'Posttest', directions: 'Choose the letter of the best answer.', parts: [{ kind: 'mc', items: [
        { stem: 'Which is NOT a good practice in filling out forms?', options: ['Check the form for spelling errors.', 'Write N/A for items that do not apply.', 'Read the whole form before writing.', 'Write only your barangay as address.'] },
        { stem: 'What does it mean that interview questions are often impromptu?', options: ['The questions are scripted.', 'The questions are asked on the spot.', 'The questions are given a week ahead.', 'The questions are posted at the door.'] },
        { stem: 'Which should a valid medical certificate include?', options: ['The date of the examination', "The patient's school grades", "The patient's monthly income", "The names of the patient's friends"] },
        { stem: 'Which statement about a résumé is TRUE?', options: ['It lists the oldest work experience first.', 'It gives the employer an overview of you.', 'It should be at least three pages long.', 'It puts your name at the very end.'] },
        { stem: 'Which quality does NOT help in a job interview?', options: ['Courtesy', 'Honesty', 'Arrogance', 'Preparedness'] },
      ] }] },
    ],
  },
  // ===================================================================
  {
    no: 6, title: 'The Work Immersion Portfolio', short: 'Portfolio',
    objectives: 'Define portfolio; identify its contents; plan its packaging and presentation.',
    sections: [
      { id: 'pre', title: 'Pretest', directions: 'TRUE if correct, FALSE if not.', parts: [{ kind: 'tf', labels: ['TRUE', 'FALSE'], items: [
        'A portfolio helps learners reflect on their goals and progress.',
        "Negative comments about the partner institution's staff may be included in the portfolio.",
        'You must cite the print or online sources you use in your portfolio.',
        'The weekly diary is one of the contents of the Work Immersion portfolio.',
        'The portfolio is presented during the pre-immersion orientation.',
      ] }] },
      { id: 'rc', title: 'Recap: Credentials I need', points: 5, parts: [{ kind: 'list', id: 'rc', n: 5 }] },
      { id: 'a1', title: 'Activity 1: Your View (about 50 words)', points: 5, parts: [{ kind: 'texts', id: 'a1', prompts: [{ lines: 4 }] }] },
      { id: 'a2', title: 'Activity 2: A Strong Introduction (about 100 words)', points: 5, parts: [{ kind: 'texts', id: 'a2', prompts: [{ lines: 7 }] }] },
      { id: 'a3', title: 'Activity 3: My Highlight', points: 5, parts: [{ kind: 'texts', id: 'a3', prompts: [{ lines: 9 }] }] },
      { id: 'wu', title: 'Wrap-up', directions: 'Complete the words using the clues.', parts: [{ kind: 'word', items: [
        { first: 'H', len: 9, clue: 'the best or most memorable part of the immersion' },
        { first: 'R', len: 10, clue: 'careful thinking about an experience' },
        { first: 'D', len: 5, clue: 'the daily written account of tasks and learnings' },
        { first: 'P', len: 6, clue: 'pictures that document your work' },
        { first: 'P', len: 9, clue: 'a compilation of your work and evidence of learning' },
      ] }] },
      { id: 'val', title: 'Valuing', points: 4, parts: [{ kind: 'texts', id: 'val', prompts: [
        { label: '1. Why is finishing a portfolio important to you?', lines: 3 },
        { label: '2. How will you take care of it so it reflects your best work?', lines: 3 },
      ] }] },
      { id: 'post', title: 'Posttest', directions: 'Choose the letter of the best answer.', parts: [{ kind: 'mc', items: [
        { stem: 'Which content best fits the "Work Immersion highlights" section?', options: ["The partner's greeting card", 'A copy of the barangay clearance', 'The most remarkable experience', 'A list of daily time-ins'] },
        { stem: 'Blogs and multimedia presentations are examples of ___.', options: ['printed portfolios', 'e-portfolios', 'accomplished forms', 'written outputs'] },
        { stem: 'What does academic integrity in a portfolio require?', options: ["Acknowledging other people's work", 'Copying the best sample available', "Including others' contact details", 'Writing comments about the staff'] },
        { stem: 'Which is NOT part of the Work Immersion portfolio?', options: ['Barangay clearance', 'Medical certificate', "Parent's birth certificate", 'Weekly diary'] },
        { stem: 'Why is the Work Immersion portfolio important?', options: ['It replaces the DTR and the diary.', 'It shows learning and progress.', "It lists the school's partners.", 'It is used only for the exhibit.'] },
      ] }] },
    ],
  },
]

export type Answers = Record<string, string>

/** Ilang bahagi ang may sagot na (para sa progress) */
export function progressOf(m: ModuleDef, a: Answers) {
  let done = 0, total = 0
  for (const s of m.sections) {
    total++
    const has = Object.entries(a).some(([k, v]) => (k === s.id || k.startsWith(s.id + '.')) && String(v ?? '').trim() !== '' && v !== 'false')
    if (has) done++
  }
  return { done, total }
}

/** Mga auto-check item na wala pang sagot */
export function unansweredAuto(m: ModuleDef, a: Answers) {
  const out: string[] = []
  for (const s of m.sections) for (const p of s.parts) {
    if (!isAutoPart(p)) continue
    ;(p as any).items.forEach((_: unknown, i: number) => { if (!String(a[`${s.id}.${i + 1}`] ?? '').trim()) out.push(`${s.title} #${i + 1}`) })
  }
  return out
}
