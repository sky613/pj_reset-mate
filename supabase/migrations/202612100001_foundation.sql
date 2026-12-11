create extension if not exists pg_cron;

create type public.retention_mode as enum ('none', '30d', 'keep');
create type public.safety_level as enum ('normal', 'concern', 'urgent');
create type public.location_category as enum ('home', 'office', 'commuting', 'driving', 'other');
create type public.plan_mode as enum ('rest', 'minimum', 'resume');
create type public.helpfulness as enum ('helped', 'somewhat', 'no_change', 'worse');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text check (char_length(nickname) <= 30),
  timezone text not null default 'Asia/Seoul',
  work_end_time time,
  preferred_activities text[] not null default '{}',
  preferred_recovery_methods text[] not null default '{}',
  stressors text[] not null default '{}',
  age_confirmed_14plus_at timestamptz,
  consent_sensitive_at timestamptz,
  consent_ai_transfer_at timestamptz,
  retention_default public.retention_mode not null default 'none',
  self_eval_pause_until timestamptz,
  reduce_motion boolean not null default false,
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reset_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  emotions text[] not null default '{}',
  custom_emotion text check (char_length(custom_emotion) <= 20),
  intensity_before smallint not null check (intensity_before between 1 and 10),
  intensity_after smallint check (intensity_after between 1 and 10),
  energy_level smallint not null check (energy_level between 1 and 5),
  location_category public.location_category not null,
  available_minutes integer not null check (available_minutes between 0 and 600),
  original_plan text[] not null default '{}',
  ai_used boolean not null default false,
  safety_level public.safety_level not null default 'normal',
  retention_mode public.retention_mode not null default 'none',
  status text not null default 'started' check (status in ('started', 'analyzed', 'completed', 'abandoned')),
  helpfulness_rating public.helpfulness,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (id, user_id)
);

create table public.session_texts (
  session_id uuid primary key,
  user_id uuid not null,
  ciphertext bytea not null,
  iv bytea not null check (octet_length(iv) = 12),
  key_version integer not null check (key_version > 0),
  purge_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.reset_sessions(id, user_id) on delete cascade
);

create table public.ai_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null,
  response_ciphertext bytea not null,
  iv bytea not null check (octet_length(iv) = 12),
  key_version integer not null check (key_version > 0),
  model text not null,
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  purge_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.reset_sessions(id, user_id) on delete cascade
);

create table public.evening_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null unique,
  plan_mode public.plan_mode not null,
  available_minutes integer not null check (available_minutes between 0 and 600),
  source text not null default 'rule' check (source in ('rule', 'ai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.reset_sessions(id, user_id) on delete cascade,
  unique (id, user_id)
);

create table public.plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  user_id uuid not null,
  activity_name text not null check (char_length(activity_name) between 1 and 80),
  duration_minutes integer not null check (duration_minutes between 1 and 600),
  is_essential boolean not null,
  sort_order integer not null check (sort_order >= 0),
  status text not null default 'planned' check (status in ('planned', 'done', 'postponed', 'skipped')),
  foreign key (plan_id, user_id) references public.evening_plans(id, user_id) on delete cascade,
  unique (plan_id, sort_order)
);

create table public.recovery_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null,
  action_key text not null,
  duration_seconds integer not null check (duration_seconds between 0 and 600),
  completed boolean not null,
  skipped boolean not null,
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.reset_sessions(id, user_id) on delete cascade
);

create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null,
  request_id uuid not null unique,
  model text not null,
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  status text not null check (status in ('ok', 'timeout', 'invalid', 'error', 'blocked')),
  estimated_cost_krw numeric check (estimated_cost_krw >= 0),
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.reset_sessions(id, user_id) on delete cascade
);

create table public.ai_budget_daily (
  day date primary key,
  estimated_cost_krw numeric not null default 0 check (estimated_cost_krw >= 0),
  circuit_open boolean not null default false
);

create index reset_sessions_history on public.reset_sessions (user_id, completed_at desc);
create index session_texts_purge on public.session_texts (purge_at) where purge_at is not null;
create index ai_analyses_purge on public.ai_analyses (purge_at) where purge_at is not null;

do $$
declare
  relation text;
begin
  foreach relation in array array['profiles','reset_sessions','session_texts','ai_analyses',
    'evening_plans','plan_items','recovery_actions','ai_usage','ai_budget_daily']
  loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select, insert, update, delete on public.%I to service_role', relation);
  end loop;
end $$;

-- All record mutations use transaction RPCs. Direct browser reads use owner RLS.
grant select on public.profiles, public.reset_sessions, public.evening_plans,
  public.plan_items, public.recovery_actions to authenticated;

create policy read_own_profile on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy read_own_sessions on public.reset_sessions for select to authenticated
  using (user_id = (select auth.uid()));
create policy read_own_plans on public.evening_plans for select to authenticated
  using (user_id = (select auth.uid()));
create policy read_own_items on public.plan_items for select to authenticated
  using (user_id = (select auth.uid()));
create policy read_own_actions on public.recovery_actions for select to authenticated
  using (user_id = (select auth.uid()));

create function public.initialize_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, age_confirmed_14plus_at)
  values (new.id, case when new.raw_user_meta_data->>'age_confirmed_14plus' = 'true' then now() end);
  return new;
end $$;

revoke all on function public.initialize_profile() from public, anon, authenticated;
create trigger initialize_reset_mate_profile after insert on auth.users
for each row execute function public.initialize_profile();
