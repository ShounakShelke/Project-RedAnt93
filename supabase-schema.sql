-- Project RedAnt93 — Complete Supabase Schema, Realtime & Security RPC
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard)

create extension if not exists pgcrypto with schema extensions;

-- ============================================================================
-- 1. ACCESS GATE & SECURITY LOGS (Zero Plaintext Password in Frontend)
-- ============================================================================
create table if not exists public.app_secrets (
  id int primary key default 1,
  access_hash text not null
);

insert into public.app_secrets (id, access_hash)
values (1, extensions.crypt('bankai', extensions.gen_salt('bf')))
on conflict (id) do nothing;

alter table public.app_secrets enable row level security;
-- Intentionally NO RLS policies on app_secrets so anon/authenticated cannot read hashes.

create table if not exists public.security_logs (
  id bigint generated always as identity primary key,
  attempted_at timestamptz not null default now(),
  success boolean not null,
  acknowledged boolean not null default false,
  user_agent text
);

alter table public.security_logs enable row level security;
-- Intentionally NO direct public read/write policies on security_logs; managed by verify_access RPC.

-- Server-side RPC to verify access key with 5-attempt exponential lockout (1m -> 2m -> 4m -> 8m -> 30m)
create or replace function public.verify_access(input_key text, ua text default '')
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  stored_hash text;
  recent_fails int;
  last_fail timestamptz;
  cooldown_mins int;
  remaining_secs int;
  unack_fails int;
  unack_times jsonb;
begin
  select count(*), max(attempted_at)
    into recent_fails, last_fail
    from public.security_logs
   where success = false
     and attempted_at > now() - interval '1 hour';

  if recent_fails >= 5 and last_fail is not null then
    cooldown_mins := least(30, power(2, recent_fails - 5)::int);
    if last_fail + make_interval(mins => cooldown_mins) > now() then
      remaining_secs := greatest(1, extract(epoch from ((last_fail + make_interval(mins => cooldown_mins)) - now()))::int);
      return jsonb_build_object(
        'ok', false,
        'locked', true,
        'cooldown_mins', cooldown_mins,
        'remaining_secs', remaining_secs,
        'attempts', recent_fails
      );
    end if;
  end if;

  select access_hash into stored_hash from public.app_secrets where id = 1;

  if stored_hash is not null and crypt(input_key, stored_hash) = stored_hash then
    select count(*), coalesce(jsonb_agg(attempted_at order by attempted_at desc), '[]'::jsonb)
      into unack_fails, unack_times
      from public.security_logs
     where success = false and acknowledged = false;

    update public.security_logs
       set acknowledged = true
     where success = false and acknowledged = false;

    insert into public.security_logs (success, acknowledged, user_agent)
    values (true, true, ua);

    return jsonb_build_object(
      'ok', true,
      'locked', false,
      'failed_alerts', unack_fails,
      'failed_timestamps', unack_times
    );
  else
    insert into public.security_logs (success, acknowledged, user_agent)
    values (false, false, ua);

    return jsonb_build_object(
      'ok', false,
      'locked', false,
      'attempts', recent_fails + 1
    );
  end if;
end;
$$;

grant execute on function public.verify_access(text, text) to anon, authenticated;

-- ============================================================================
-- 2. CORE APPLICATION TABLES
-- ============================================================================
create table if not exists public.exams (
  id text primary key,
  name text not null,
  exam_date text not null default '',
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.todos (
  id text primary key,
  title text not null,
  link text not null default '',
  lang text not null default 'en-de',
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reminders (
  id text primary key,
  remind_time text not null,
  label text not null,
  triggered_date text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vocab_entries (
  id text primary key,
  word text not null,
  meaning text not null,
  sentence text not null default '',
  lang text not null default 'de',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.flashcards (
  id text primary key,
  prompt text not null,
  answer text not null,
  artikel text not null default '',
  sentence text not null default '',
  lang text not null default 'de',
  code text not null default '',
  pos text not null default '',
  plural_form text not null default '',
  level text not null default '',
  is_base boolean not null default false,
  weak boolean not null default true,
  review_count int not null default 0,
  last_reviewed_at timestamptz,
  next_review_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.flashcards
  add column if not exists code text not null default '',
  add column if not exists pos text not null default '',
  add column if not exists plural_form text not null default '',
  add column if not exists level text not null default '',
  add column if not exists is_base boolean not null default false,
  add column if not exists next_review_at timestamptz;

create index if not exists flashcards_next_review_idx on public.flashcards (next_review_at);

create table if not exists public.daily_journals (
  log_date date primary key default current_date,
  mood text not null default 'Focused',
  morning_note text not null default '',
  night_note text not null default '',
  reading_mins int not null default 0,
  writing_mins int not null default 0,
  listening_mins int not null default 0,
  speaking_mins int not null default 0,
  todos_completed int not null default 0,
  flashcards_reviewed int not null default 0,
  flashcards_correct int not null default 0,
  mocks_completed int not null default 0,
  wrapped_up boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.writing_drafts (
  id text primary key,
  title text not null,
  exam_type text not null default 'ielts',
  prompt_text text not null default '',
  content text not null default '',
  word_count int not null default 0,
  duration_secs int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mock_sessions (
  id text primary key,
  exam_type text not null,
  section_name text not null,
  duration_mins int not null,
  completed_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  id int primary key default 1,
  theme text not null default 'dark',
  mode text not null default 'en-de',
  reading_goal int not null default 60,
  writing_goal int not null default 60,
  listening_goal int not null default 60,
  speaking_goal int not null default 60,
  streak_count int not null default 0,
  last_streak_date text not null default '',
  widget_layout jsonb not null default '[]'::jsonb,
  idle_lock_minutes int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.app_settings
  add column if not exists idle_lock_minutes int not null default 0;

-- ============================================================================
-- 3. ROW LEVEL SECURITY & GRANTS (Personal App Data API Access)
-- ============================================================================
do $$
declare
  tbl text;
  tables text[] := array[
    'exams',
    'todos',
    'reminders',
    'vocab_entries',
    'flashcards',
    'daily_journals',
    'writing_drafts',
    'mock_sessions',
    'app_settings'
  ];
begin
  foreach tbl in array tables loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('grant select, insert, update, delete on table public.%I to anon, authenticated;', tbl);
    execute format('drop policy if exists "redant_all_access" on public.%I;', tbl);
    execute format(
      'create policy "redant_all_access" on public.%I for all to anon, authenticated using (true) with check (true);',
      tbl
    );
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I;', tbl);
    end if;
  end loop;
end $$;

-- ============================================================================
-- 4. AUTO-PRUNE ONLY TODOS & REMINDERS OLDER THAN 4 DAYS (Keep Flashcards & History)
-- ============================================================================
create or replace function public.prune_old_todos()
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  deleted_count int;
begin
  delete from public.todos
   where created_at < now() - interval '4 days';
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

grant execute on function public.prune_old_todos() to anon, authenticated;

create or replace function public.prune_expired_items()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  deleted_todos int;
  deleted_reminders int;
begin
  delete from public.todos
   where created_at < now() - interval '4 days';
  get diagnostics deleted_todos = row_count;

  delete from public.reminders
   where created_at < now() - interval '4 days';
  get diagnostics deleted_reminders = row_count;

  return jsonb_build_object(
    'todos', deleted_todos,
    'reminders', deleted_reminders
  );
end;
$$;

grant execute on function public.prune_expired_items() to anon, authenticated;

-- Optional scheduled hourly cleanup via pg_cron (when enabled)
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'redant93-prune-todos-reminders',
  '0 * * * *',
  $$
    delete from public.todos where created_at < now() - interval '4 days';
    delete from public.reminders where created_at < now() - interval '4 days';
  $$
);
