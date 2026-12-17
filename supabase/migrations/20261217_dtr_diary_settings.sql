-- =====================================================================
-- Work Immersion PWA — Update Dec 17, 2026
--   1. Diary: hiwa-hiwalay na bahagi (Tasks, Learnings, Issues, Resolutions)
--      at caption ng larawan. Hanggang 2 larawan lang bawat araw.
--   2. app_settings: official hours (para sa DTR / CS Form 48), pangalan ng
--      paaralan at school year (para sa header ng Diary at DTR).
--
-- Paano i-run: Supabase → SQL Editor → New query → i-paste lahat → Run.
-- Ligtas itong i-run nang higit sa isang beses.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. DIARY
-- ---------------------------------------------------------------------
alter table public.diary add column if not exists activities      text;
alter table public.diary add column if not exists learnings       text;
alter table public.diary add column if not exists issues          text;
alter table public.diary add column if not exists resolutions     text;
alter table public.diary add column if not exists image_captions  text[] not null default '{}';

-- Hindi kayang galawin ng estudyante ang grade, feedback, at lock.
-- Bago: hanggang 2 larawan lang ang puwede bawat entry.
create or replace function public.guard_diary_write()
returns trigger
language plpgsql
as $$
begin
  if current_user not in ('authenticated', 'anon') or public.is_teacher() then
    return new;
  end if;

  if coalesce(cardinality(new.image_urls), 0) > 2
     and (tg_op = 'INSERT' or coalesce(cardinality(new.image_urls), 0) > coalesce(cardinality(old.image_urls), 0)) then
    raise exception 'Hanggang 2 larawan lang bawat araw.';
  end if;

  if tg_op = 'INSERT' then
    new.rubric_score     := null;
    new.teacher_feedback := null;
    new.is_locked        := false;
  else
    new.lrn              := old.lrn;
    new.rubric_score     := old.rubric_score;
    new.teacher_feedback := old.teacher_feedback;
    new.is_locked        := old.is_locked;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_guard_diary_write on public.diary;
create trigger trg_guard_diary_write
  before insert or update on public.diary
  for each row execute function public.guard_diary_write();


-- ---------------------------------------------------------------------
-- 2. APP SETTINGS (iisang row, id = 1)
-- ---------------------------------------------------------------------
create table if not exists public.app_settings (
  id               int primary key default 1 check (id = 1),
  school_name      text not null default 'Iba High School',
  school_year      text not null default '2026-2027',
  am_in            time not null default '08:00',
  am_out           time not null default '12:00',
  pm_in            time not null default '13:00',
  pm_out           time not null default '17:00',
  saturdays        text not null default '—',
  required_hours   int  not null default 80,
  updated_at       timestamptz not null default now()
);

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

alter table public.app_settings enable row level security;

drop policy if exists app_settings_select on public.app_settings;
create policy app_settings_select on public.app_settings
  for select to authenticated
  using (true);

drop policy if exists app_settings_update_teacher on public.app_settings;
create policy app_settings_update_teacher on public.app_settings
  for update to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

commit;

-- Check: dapat may isang row
-- select * from public.app_settings;
