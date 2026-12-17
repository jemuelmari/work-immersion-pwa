-- =====================================================================
-- Work Immersion PWA — Pre-Immersion Modules sa app (Dec 18, 2026)
--
--   module_answers : sagot ng estudyante (draft o submitted)
--   module_keys    : ANSWER KEY. Teacher lang ang nakakabasa. Wala ito sa app code.
--   module_results : resulta ng auto-check + puntos ng teacher. Teacher lang ang nakakabasa.
--   my_module_scores() : ang tanging paraan ng estudyante para makita ang score,
--                        at scores lang (walang tama/mali bawat item), kapag na-release na.
--
-- Paano i-run: Supabase → SQL Editor → New query → i-paste lahat → Run.
-- Ligtas itong i-run nang higit sa isang beses (ina-update ang answer key).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------
create table if not exists public.module_answers (
  lrn          text not null,
  module_no    int  not null check (module_no between 1 and 6),
  answers      jsonb not null default '{}'::jsonb,
  status       text not null default 'draft' check (status in ('draft', 'submitted')),
  submitted_at timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (lrn, module_no)
);

create table if not exists public.module_keys (
  module_no  int primary key check (module_no between 1 and 6),
  key        jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.module_results (
  lrn            text not null,
  module_no      int  not null,
  item_results   jsonb not null default '{}'::jsonb,   -- { "pre.1": true, ... }  (teacher lang)
  section_scores jsonb not null default '{}'::jsonb,   -- { "pre": {"score":4,"max":5}, ... }
  auto_score     int not null default 0,
  auto_max       int not null default 0,
  manual_scores  jsonb not null default '{}'::jsonb,   -- { "val": 4, ... }
  manual_score   int not null default 0,
  manual_max     int not null default 0,
  total          int not null default 0,
  total_max      int not null default 0,
  feedback       text,
  released       boolean not null default false,
  graded_at      timestamptz,
  released_at    timestamptz,
  primary key (lrn, module_no)
);

alter table public.module_answers enable row level security;
alter table public.module_keys    enable row level security;
alter table public.module_results enable row level security;

-- ---------------------------------------------------------------------
-- 2. POLICIES
-- ---------------------------------------------------------------------
drop policy if exists module_answers_select on public.module_answers;
create policy module_answers_select on public.module_answers
  for select to authenticated
  using (lrn = public.current_lrn() or public.is_teacher());

drop policy if exists module_answers_insert_self on public.module_answers;
create policy module_answers_insert_self on public.module_answers
  for insert to authenticated
  with check (lrn = public.current_lrn());

drop policy if exists module_answers_update_self on public.module_answers;
create policy module_answers_update_self on public.module_answers
  for update to authenticated
  using (lrn = public.current_lrn() and status = 'draft')
  with check (lrn = public.current_lrn());

drop policy if exists module_answers_teacher on public.module_answers;
create policy module_answers_teacher on public.module_answers
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

-- Answer key: teacher lang (walang policy para sa estudyante = walang makikita)
drop policy if exists module_keys_teacher on public.module_keys;
create policy module_keys_teacher on public.module_keys
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

-- Resulta: teacher lang. Ang estudyante ay dumadaan sa my_module_scores().
drop policy if exists module_results_teacher on public.module_results;
create policy module_results_teacher on public.module_results
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

-- ---------------------------------------------------------------------
-- 3. AUTO-CHECK
-- ---------------------------------------------------------------------
create or replace function public.grade_module(p_lrn text, p_module int)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  k     jsonb;
  a     jsonb;
  items jsonb := '{}'::jsonb;
  secs  jsonb := '{}'::jsonb;
  e     record;
  sec   text;
  ok    boolean;
  v_auto int := 0;
  v_max  int := 0;
begin
  select key into k from public.module_keys where module_no = p_module;
  select answers into a from public.module_answers where lrn = p_lrn and module_no = p_module;
  if k is null or a is null then
    return;
  end if;

  for e in select * from jsonb_each_text(k) loop
    ok  := upper(btrim(coalesce(a ->> e.key, ''))) <> ''
           and upper(btrim(coalesce(a ->> e.key, ''))) = upper(btrim(e.value));
    items := items || jsonb_build_object(e.key, ok);
    sec := split_part(e.key, '.', 1);
    secs := jsonb_set(secs, array[sec], jsonb_build_object(
      'score', coalesce((secs -> sec ->> 'score')::int, 0) + (case when ok then 1 else 0 end),
      'max',   coalesce((secs -> sec ->> 'max')::int, 0) + 1), true);
    v_max := v_max + 1;
    if ok then v_auto := v_auto + 1; end if;
  end loop;

  insert into public.module_results as r
    (lrn, module_no, item_results, section_scores, auto_score, auto_max, total, total_max, graded_at)
  values
    (p_lrn, p_module, items, secs, v_auto, v_max, v_auto, v_max, now())
  on conflict (lrn, module_no) do update
    set item_results   = excluded.item_results,
        section_scores = excluded.section_scores,
        auto_score     = excluded.auto_score,
        auto_max       = excluded.auto_max,
        total          = excluded.auto_score + r.manual_score,
        total_max      = excluded.auto_max + r.manual_max,
        graded_at      = now();
end $$;

revoke execute on function public.grade_module(text, int) from public, anon, authenticated;

-- Estudyante: hindi na mababago kapag naipasa na; hindi rin maibabalik sa draft.
create or replace function public.guard_module_answers()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_teacher() then
    if tg_op = 'UPDATE' then
      if old.status = 'submitted' then
        raise exception 'Naipasa na ang module na ito. Hilingin sa teacher na ibalik kung may babaguhin.';
      end if;
      new.lrn := old.lrn;
      new.module_no := old.module_no;
    end if;
  end if;
  if new.status = 'submitted' and (tg_op = 'INSERT' or old.status is distinct from 'submitted') then
    new.submitted_at := now();
  end if;
  if new.status = 'draft' then
    new.submitted_at := null;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_guard_module_answers on public.module_answers;
create trigger trg_guard_module_answers
  before insert or update on public.module_answers
  for each row execute function public.guard_module_answers();

-- Pagka-submit: i-check agad
create or replace function public.after_module_submit()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.status = 'submitted' then
    perform public.grade_module(new.lrn, new.module_no);
  end if;
  return new;
end $$;

drop trigger if exists trg_after_module_submit on public.module_answers;
create trigger trg_after_module_submit
  after insert or update on public.module_answers
  for each row execute function public.after_module_submit();

-- Teacher: i-check ulit lahat ng naipasa (hal. kapag binago ang answer key)
create or replace function public.regrade_module(p_module int)
returns int
language plpgsql security definer
set search_path = public
as $$
declare
  r record;
  n int := 0;
begin
  if not public.is_teacher() then
    raise exception 'Para lang sa teacher.';
  end if;
  for r in select lrn from public.module_answers where module_no = p_module and status = 'submitted' loop
    perform public.grade_module(r.lrn, p_module);
    n := n + 1;
  end loop;
  return n;
end $$;

grant execute on function public.regrade_module(int) to authenticated;

-- ---------------------------------------------------------------------
-- 4. SCORES PARA SA ESTUDYANTE (scores lang, kapag na-release na)
-- ---------------------------------------------------------------------
create or replace function public.my_module_scores()
returns table (
  module_no int, status text, submitted_at timestamptz, released boolean,
  section_scores jsonb, auto_score int, auto_max int, manual_score int, manual_max int,
  total int, total_max int, feedback text
)
language sql security definer stable
set search_path = public
as $$
  select a.module_no, a.status, a.submitted_at, coalesce(r.released, false),
         case when r.released then r.section_scores end,
         case when r.released then r.auto_score end,
         case when r.released then r.auto_max end,
         case when r.released then r.manual_score end,
         case when r.released then r.manual_max end,
         case when r.released then r.total end,
         case when r.released then r.total_max end,
         case when r.released then r.feedback end
  from public.module_answers a
  left join public.module_results r on r.lrn = a.lrn and r.module_no = a.module_no
  where a.lrn = public.current_lrn()
$$;

revoke execute on function public.my_module_scores() from public, anon;
grant  execute on function public.my_module_scores() to authenticated;

-- ---------------------------------------------------------------------
-- 5. ANSWER KEY (tugma sa Pre-Immersion SLM 1–6, SY 2026-2027)
--    pre = Pretest, ga = Guided Activity, a1/a2 = Activity, wu = Wrap-up, post = Posttest
-- ---------------------------------------------------------------------
insert into public.module_keys (module_no, key) values
(1, '{"pre.1":"B","pre.2":"B","pre.3":"C","pre.4":"B","pre.5":"D",
      "ga.1":"C","ga.2":"B","ga.3":"G","ga.4":"D","ga.5":"E","ga.6":"F","ga.7":"H","ga.8":"A",
      "a2.1":"F","a2.2":"T","a2.3":"T","a2.4":"F","a2.5":"F",
      "post.1":"C","post.2":"C","post.3":"C","post.4":"C","post.5":"D"}'),
(2, '{"pre.1":"H","pre.2":"G","pre.3":"J","pre.4":"C","pre.5":"I",
      "post.1":"A","post.2":"A","post.3":"B","post.4":"D","post.5":"C"}'),
(3, '{"pre.1":"B","pre.2":"A","pre.3":"B","pre.4":"C","pre.5":"B",
      "post.1":"B","post.2":"A","post.3":"D","post.4":"D","post.5":"A"}'),
(4, '{"pre.1":"A","pre.2":"C","pre.3":"A","pre.4":"B","pre.5":"B",
      "a1.1":"T","a1.2":"F","a1.3":"F","a1.4":"T","a1.5":"T",
      "post.1":"C","post.2":"A","post.3":"B","post.4":"D","post.5":"A"}'),
(5, '{"pre.1":"C","pre.2":"P","pre.3":"B","pre.4":"R","pre.5":"M",
      "post.1":"D","post.2":"B","post.3":"A","post.4":"B","post.5":"C"}'),
(6, '{"pre.1":"T","pre.2":"F","pre.3":"T","pre.4":"T","pre.5":"F",
      "wu.1":"HIGHLIGHT","wu.2":"REFLECTION","wu.3":"DIARY","wu.4":"PHOTOS","wu.5":"PORTFOLIO",
      "post.1":"C","post.2":"B","post.3":"A","post.4":"C","post.5":"B"}')
on conflict (module_no) do update set key = excluded.key, updated_at = now();

commit;

-- Check (dapat 6):  select count(*) from public.module_keys;
