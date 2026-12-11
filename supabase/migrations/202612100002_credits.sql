create table public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('grant_monthly', 'grant_purchase', 'reserve', 'commit', 'release')),
  amount integer not null check (amount > 0),
  source_ref uuid,
  grant_id uuid references public.credit_ledger(id) on delete cascade,
  period_month date,
  expires_at timestamptz,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

alter table public.credit_ledger enable row level security;
revoke all on public.credit_ledger from public, anon, authenticated;
grant select, insert, update, delete on public.credit_ledger to service_role;
create index ledger_account on public.credit_ledger (user_id, grant_id);
create unique index one_credit_outcome on public.credit_ledger (source_ref) where kind in ('commit', 'release');

create function public.credit_grant_remaining(p_grant_id uuid)
returns integer language sql stable set search_path = '' as $$
  select g.amount - (
    select count(*)::integer from public.credit_ledger r
    where r.grant_id = g.id and r.kind = 'reserve'
      and not exists (
        select 1 from public.credit_ledger x where x.source_ref = r.source_ref and x.kind = 'release'
      )
  ) from public.credit_ledger g where g.id = p_grant_id;
$$;

create function public.credit_reserve(p_user_id uuid, p_request_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  month_key date := date_trunc('month', now() at time zone 'Asia/Seoul')::date;
  chosen uuid;
  existing_user uuid;
begin
  perform id from public.profiles where id = p_user_id for update;
  if not found then return 'insufficient'; end if;

  select user_id into existing_user from public.credit_ledger
    where idempotency_key = 'reserve:' || p_request_id;
  if found then
    if existing_user = p_user_id then return 'reserved'; end if;
    return 'conflict';
  end if;

  insert into public.credit_ledger (user_id, kind, amount, period_month, expires_at, idempotency_key)
  values (p_user_id, 'grant_monthly', 3, month_key,
    (month_key + interval '1 month') at time zone 'Asia/Seoul', 'monthly:' || p_user_id || ':' || to_char(month_key, 'YYYY-MM'))
  on conflict (idempotency_key) do nothing;

  select id into chosen from public.credit_ledger
  where user_id = p_user_id and kind in ('grant_monthly', 'grant_purchase')
    and (expires_at is null or expires_at > now())
    and public.credit_grant_remaining(id) > 0
  order by case when kind = 'grant_monthly' then 0 else 1 end, created_at, id limit 1;

  if not found then return 'insufficient'; end if;

  insert into public.credit_ledger (user_id, kind, amount, source_ref, grant_id, idempotency_key)
  values (p_user_id, 'reserve', 1, p_request_id, chosen, 'reserve:' || p_request_id)
  on conflict (idempotency_key) do nothing;
  if not found then return 'conflict'; end if;
  return 'reserved';
end $$;

create function public.credit_finalize(p_request_id uuid, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_kind not in ('commit', 'release') then raise exception 'Invalid credit outcome'; end if;
  insert into public.credit_ledger (user_id, kind, amount, source_ref, grant_id, idempotency_key)
  select user_id, p_kind, amount, source_ref, grant_id, p_kind || ':' || p_request_id
  from public.credit_ledger where idempotency_key = 'reserve:' || p_request_id
  on conflict do nothing;
end $$;

create function public.credit_commit(p_request_id uuid)
returns void language sql security definer set search_path = '' as $$
  select public.credit_finalize(p_request_id, 'commit');
$$;

create function public.credit_release(p_request_id uuid)
returns void language sql security definer set search_path = '' as $$
  select public.credit_finalize(p_request_id, 'release');
$$;

create function public.release_expired_credit_reservations()
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.credit_release(r.source_ref) from public.credit_ledger r
  where r.kind = 'reserve' and r.created_at < now() - interval '10 minutes'
    and not exists (select 1 from public.credit_ledger o where o.source_ref = r.source_ref and o.kind in ('commit', 'release'));
end;
$$;

create view public.credit_balances with (security_barrier = true) as
select p.id as user_id,
  coalesce(sum(g.remaining) filter (where g.kind = 'grant_monthly'), 3) as monthly_remaining,
  coalesce(sum(g.remaining) filter (where g.kind = 'grant_purchase'), 0) as purchased_remaining
from public.profiles p
left join lateral (
  select g.kind, g.amount - (
    select count(*) from public.credit_ledger r
    where r.grant_id = g.id and r.kind = 'reserve'
      and not exists (
        select 1 from public.credit_ledger x where x.source_ref = r.source_ref and x.kind = 'release'
      )
  ) as remaining
  from public.credit_ledger g
  where g.user_id = p.id and g.kind in ('grant_monthly', 'grant_purchase')
    and (g.expires_at is null or g.expires_at > now())
) g on true
where p.id = (select auth.uid())
group by p.id;

revoke all on public.credit_balances from public, anon, authenticated;
grant select on public.credit_balances to authenticated;
revoke execute on function public.credit_grant_remaining(uuid) from public, anon, authenticated;
revoke execute on function public.credit_finalize(uuid, text) from public, anon, authenticated;
revoke execute on function public.credit_reserve(uuid, uuid), public.credit_commit(uuid),
  public.credit_release(uuid), public.release_expired_credit_reservations() from public, anon, authenticated;
grant execute on function public.credit_reserve(uuid, uuid), public.credit_commit(uuid),
  public.credit_release(uuid), public.release_expired_credit_reservations() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $job$select cron.schedule('release-expired-reset-mate-credits', '* * * * *',
      'select public.release_expired_credit_reservations()')$job$;
  end if;
end $$;
