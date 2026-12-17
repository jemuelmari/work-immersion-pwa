# Work Immersion PWA

Offline-first na attendance (DTR), diary, at requirements tracker para sa Work Immersion.
React + Vite + Tailwind, Supabase (database, auth, storage), naka-deploy sa Vercel.

## Update Dec 18, 2026: Modules sa app, auto-check at release ng scores

1. **Supabase → SQL Editor → New query.** I-paste at i-Run ang
   `supabase/migrations/20261218_modules_autocheck.sql`. Kasama na rito ang answer key ng Modules 1–6.
2. I-push sa GitHub (kusang magde-deploy ang Vercel).

| Bahagi | Paano |
|---|---|
| Estudyante | Tab na **Modules**: sinasagutan ang Modules 1–6. Kusang nase-save (sa device at sa server). **I-submit** kapag tapos na; hindi na mababago pagkatapos. |
| Auto-check | Pagka-submit, sa database mismo chine-check ang pretest, posttest, matching at true or false. **Wala sa app code ang answer key** (table na `module_keys`, teacher lang ang nakakabasa). |
| Teacher | Tab na **Modules**: makikita ang tama at mali bawat item, maglalagay ng puntos sa essay at activities, feedback, at **I-release ang scores**. Puwedeng itago ulit o ibalik sa estudyante. |
| Estudyante (scores) | Scores lang ang nakikita (kabuuan at bawat bahagi), sa pamamagitan ng `my_module_scores()`. Hindi nila makikita ang tamang sagot o kung aling item ang mali. |
| Download | PDF o Word ng nasagutang Answer Sheets, kapareho ng template (`public/templates/04_PreImmersion_Answer_Sheets`). Ang download ng teacher ay may ✓/✗ at score. Kasama rin sa "Buong portfolio". |

Kapag binago ang answer key sa `module_keys`, pindutin ang **I-check ulit** sa Modules page ng teacher.

## Update Dec 17, 2026: bagong itsura, DTR, Diary, merged PDF, templates

**Paano i-deploy (sundin nang magkasunod):**

1. **Supabase → SQL Editor → New query.** I-paste ang buong
   `supabase/migrations/20261217_dtr_diary_settings.sql` at i-Run.
   Nagdadagdag ito ng mga bagong column sa `diary` at ng `app_settings` table.
   Ligtas itong i-run nang higit sa isang beses.
2. **I-push ang code sa GitHub** → kusang magde-deploy ang Vercel.
3. Mag-login bilang teacher → **More → Settings**. I-check ang pangalan ng paaralan,
   school year, kailangang oras (80) at official hours (para sa undertime sa DTR).

**Ano ang bago:**

| Bahagi | Paano |
|---|---|
| Itsura | Mobile-first. Bottom navigation sa cellphone, sidebar sa laptop. Ang mga modal ay bottom sheet sa cellphone. |
| DTR | Tab na **DTR**: buod bawat buwan, undertime, at download sa opisyal na **CS Form 48** (`public/templates/CS_Form_48.pdf`), isang pahina bawat buwan, dalawang kopya bawat pahina. |
| Diary | 4 na bahagi (Tasks, Learnings, Issues, Resolutions) + hanggang **2 litrato** na may caption bawat araw. Rubric na 100 puntos (nakikita ng estudyante). Download bilang **PDF o Word**. |
| Grading | Teacher: i-tap ang antas sa rubric o i-type ang score; sine-save at nila-lock ang entry. |
| Merged PDF | Requirements lang, o **Buong portfolio** (requirements + DTR + Diary) na may cover page at contents. |
| Requirements | Sinunod ang Requirements Checklist ng paaralan. Hindi nagbago ang pangalan ng mga lumang item kaya hindi nawala ang na-upload na. |
| Forms and Templates | Lahat ng opisyal na file (PDF at Word) ay nasa `public/templates/` at makikita sa **More → Forms and Templates**. |

> Tandaan: binago ang mga pangalan ng criteria ng rubric. Ang mga diary na na-grade na ay
> nananatili ang total score, pero sa Re-grade ay kailangang ilagay ulit ang score bawat criterion.

## Pag-deploy ng security fix (Nov 2026)

Gawin nang **magkasunod**, sa oras na kaunti ang gumagamit:

1. **Supabase → SQL Editor → New query.** I-paste ang buong
   `supabase/migrations/20261116_security_fixes.sql` at i-Run.
   Kapag may error, walang mababago; ipadala ang error message.
2. **I-push ang code sa GitHub** → kusang magde-deploy ang Vercel.
3. **(Optional) Vercel → Settings → Environment Variables:**
   `VITE_SUPABASE_URL` at `VITE_SUPABASE_ANON_KEY` (tingnan ang `.env.example`).
   May fallback sa code kaya gagana kahit hindi pa ito naka-set.
4. Sa SQL Editor, i-run ang mga query sa **dulo ng SQL file** (A, B, C) para makita
   kung may teacher o estudyanteng hindi dapat na-approve.
5. Siguraduhing **naka-OFF ang "Confirm email"** (Authentication → Providers → Email),
   dahil hindi nakakatanggap ng email ang `@student.local`.

## Paano gumagana ngayon

| Bahagi | Paano |
|---|---|
| Registration | `supabase.auth.signUp` lang. Ang database trigger ang gumagawa ng `students`/`teachers` row, laging **Pending**. |
| Login | Hindi makakapasok ang Pending o Rejected. |
| Time in/out | Naka-save muna sa device (IndexedDB), tapos kusang ipinapadala sa `record_attendance()`. Hindi na mapapalitan ang oras kapag naipadala na. |
| Litrato at files | Private ang lahat ng bucket. Path ang sine-save; signed link (1 oras) kapag binubuksan. |
| Forgot password | `request_password_reset()` → teacher → `reset_student_password()` (binabago ang totoong login password). |
| Diary | Hindi kayang galawin ng estudyante ang grade, feedback, o lock. |
| Teacher approval | Admin lang ang nakakakita at nakaka-approve ng ibang teacher. |

## Development

```bash
npm install
npm run dev
npm run typecheck   # TypeScript check
npm run build
```
