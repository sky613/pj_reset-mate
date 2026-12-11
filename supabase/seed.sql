-- Optional local demo data. Create these accounts in local Auth before applying this file.
with accounts as (
  select p.id from public.profiles p join auth.users u on u.id = p.id
  where u.email in ('reset-mate-demo-1@example.invalid', 'reset-mate-demo-2@example.invalid')
), resets as (
  insert into public.reset_sessions (
    id, user_id, emotions, intensity_before, intensity_after, energy_level,
    location_category, available_minutes, status, helpfulness_rating, created_at, completed_at
  )
  select md5(a.id::text || ':demo:' || n)::uuid, a.id,
    case when n % 2 = 0 then array['지쳤어요'] else array['그냥 쉬고 싶어요'] end,
    5, 4, 2, 'home', 40, 'completed', 'somewhat', now() - make_interval(days => n), now() - make_interval(days => n)
  from accounts a cross join generate_series(1, 5) as series(n)
  on conflict (id) do nothing
  returning id, user_id
), plans as (
  insert into public.evening_plans (id, user_id, session_id, plan_mode, available_minutes)
  select md5(id::text || ':plan')::uuid, user_id, id, 'rest', 40 from resets
  returning id, user_id
)
insert into public.plan_items (plan_id, user_id, activity_name, duration_minutes, is_essential, sort_order)
select id, user_id, '편하게 식사하기', 20, false, 0 from plans;

with monthly_grants as (
  select p.id, date_trunc('month', now() at time zone 'Asia/Seoul')::date as month_key
  from public.profiles p join auth.users u on u.id = p.id
  where u.email in ('reset-mate-demo-1@example.invalid', 'reset-mate-demo-2@example.invalid')
)
insert into public.credit_ledger (user_id, kind, amount, period_month, expires_at, idempotency_key)
select id, 'grant_monthly', 3, month_key, (month_key + interval '1 month') at time zone 'Asia/Seoul',
  'monthly:' || id || ':' || to_char(month_key, 'YYYY-MM')
from monthly_grants
on conflict (idempotency_key) do nothing;
