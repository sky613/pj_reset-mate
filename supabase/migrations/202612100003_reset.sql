create table public.api_rate_windows (
  rate_key text primary key,
  hits integer not null,
  expires_at timestamptz not null
);
alter table public.api_rate_windows enable row level security;
revoke all on public.api_rate_windows from public, anon, authenticated;

create function public.consume_api_rate(p_key text, p_limit integer, p_window integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  hits_now integer;
begin
  insert into public.api_rate_windows as w (rate_key, hits, expires_at)
  values (p_key, 1, now() + make_interval(secs => p_window))
  on conflict (rate_key) do update
  set hits = case when w.expires_at <= now() then 1 else least(w.hits + 1, p_limit + 1) end,
      expires_at = case when w.expires_at <= now() then excluded.expires_at else w.expires_at end
  returning hits into hits_now;
  return hits_now <= p_limit;
end $$;

revoke all on function public.consume_api_rate(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate(text, integer, integer) to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $job$select cron.schedule('purge-reset-mate-rate-windows', '37 * * * *',
      'delete from public.api_rate_windows where expires_at <= now()')$job$;
  end if;
end $$;

create function public.complete_rule_reset(p_user uuid, p_record jsonb, p_text jsonb default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  session uuid := (p_record->>'id')::uuid;
  plan uuid;
  input jsonb := p_record->'input';
  finished_at timestamptz := coalesce((p_record->>'importedAt')::timestamptz, now());
  retain public.retention_mode := (input->>'retention')::public.retention_mode;
  profile public.profiles%rowtype;
begin
  select * into profile from public.profiles where id = p_user for update;
  if profile.age_confirmed_14plus_at is null then raise exception 'Age confirmation required'; end if;
  if (input->>'location') = 'driving' or (p_record->>'safety') = 'urgent' then
    raise exception 'This reset cannot be stored';
  end if;
  if retain <> 'none' and (p_text is null or profile.consent_sensitive_at is null) then
    raise exception 'Consent and encrypted text required';
  end if;

  insert into public.reset_sessions (
    id, user_id, emotions, custom_emotion, intensity_before, intensity_after, energy_level,
    location_category, available_minutes, original_plan, safety_level, retention_mode, status,
    helpfulness_rating, created_at, completed_at
  ) values (
    session, p_user, array(select jsonb_array_elements_text(input->'emotions')), nullif(input->>'customEmotion', ''),
    (input->>'intensity')::smallint, (p_record->>'intensityAfter')::smallint, (input->>'energy')::smallint,
    (input->>'location')::public.location_category, (input->>'availableMinutes')::integer,
    array(select jsonb_array_elements_text(input->'originalPlan')), (p_record->>'safety')::public.safety_level,
    retain, 'completed', (p_record->>'helpfulness')::public.helpfulness, finished_at, finished_at
  ) on conflict (id) do nothing;
  if not found then
    if exists (select 1 from public.reset_sessions s where s.id = session and s.user_id = p_user and s.status = 'completed') then
      return session;
    end if;
    raise exception 'Reset id unavailable';
  end if;

  insert into public.evening_plans (user_id, session_id, plan_mode, available_minutes)
    values (p_user, session, (p_record->>'mode')::public.plan_mode, (input->>'availableMinutes')::integer)
    returning id into plan;

  insert into public.plan_items (plan_id, user_id, activity_name, duration_minutes, is_essential, sort_order)
    select plan, p_user, item->>'name', (item->>'durationMinutes')::integer,
      (item->>'isEssential')::boolean, (position - 1)::integer
    from jsonb_array_elements(p_record->'items') with ordinality as items(item, position);

  insert into public.recovery_actions (user_id, session_id, action_key, duration_seconds, completed, skipped)
    select p_user, session, item->>'key', (item->>'seconds')::integer,
      (item->>'completed')::boolean, not (item->>'completed')::boolean
    from jsonb_array_elements(p_record->'recovery') as items(item);

  if retain <> 'none' then
    insert into public.session_texts (session_id, user_id, ciphertext, iv, key_version, purge_at)
    values (session, p_user, decode(p_text->>'ciphertext', 'base64'), decode(p_text->>'iv', 'base64'),
      (p_text->>'keyVersion')::integer, (p_text->>'purgeAt')::timestamptz);
  end if;
  return session;
end $$;

revoke all on function public.complete_rule_reset(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.complete_rule_reset(uuid, jsonb, jsonb) to service_role;

-- The retained text feature starts before Phase 4. Enforce its retention window as soon as it can be stored.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $job$select cron.schedule('purge-reset-mate-session-text', '15 18 * * *',
      'delete from public.session_texts where purge_at <= now()')$job$;
  end if;
end $$;
