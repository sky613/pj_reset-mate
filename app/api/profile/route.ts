import { ApiError, api, body, rateLimit, requireAccount, requireAdmin } from "@/lib/api";
import { preferences } from "@/lib/reset/schema";
import { nextSeoulMidnight } from "@/lib/seoul-time";
import { accountClient } from "@/lib/supabase/server";

export const GET = api(async (request) => {
  const client = await accountClient();
  const response = client ? await client.auth.getUser() : null;
  const user = response?.data.user;
  await rateLimit(request, "profile-read", 40, user?.id);
  if (!user || !client) return Response.json({ account: null, configured: Boolean(client) });

  const [profileResult, historyResult, balanceResult] = await Promise.all([
    client.from("profiles").select("*").eq("id", user.id).single(),
    client.from("reset_sessions").select("id,completed_at,emotions,evening_plans(plan_mode,plan_items(activity_name,sort_order))")
      .eq("user_id", user.id).eq("status", "completed").order("completed_at", { ascending: false }).limit(3),
    client.from("credit_balances").select("monthly_remaining,purchased_remaining").eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileResult.error || historyResult.error || balanceResult.error) {
    throw new ApiError(503, "PROFILE_UNAVAILABLE", "계정 정보를 불러오지 못했어요.");
  }
  const profile = profileResult.data;
  const balance = balanceResult.data;
  return Response.json({
    configured: true,
    account: {
      id: user.id, email: user.email, ageConfirmed: Boolean(profile.age_confirmed_14plus_at),
      balance: balance ? Number(balance.monthly_remaining) + Number(balance.purchased_remaining) : null,
      pauseUntil: profile.self_eval_pause_until,
      preferences: {
        nickname: profile.nickname ?? "", workEnd: profile.work_end_time?.slice(0, 5) ?? "",
        activities: profile.preferred_activities, stressors: profile.stressors,
        recoveryMethods: profile.preferred_recovery_methods, theme: profile.theme, reduceMotion: profile.reduce_motion,
        defaultRetention: profile.retention_default, sensitiveConsent: Boolean(profile.consent_sensitive_at),
        aiConsent: Boolean(profile.consent_ai_transfer_at), pauseToday: Date.parse(profile.self_eval_pause_until) > Date.now(),
      },
      recent: historyResult.data.map((session) => {
        const plan = Array.isArray(session.evening_plans) ? session.evening_plans[0] : session.evening_plans;
        return {
          id: session.id, at: session.completed_at, emotions: session.emotions,
          mode: plan?.plan_mode,
          activities: plan?.plan_items?.sort((a, b) => a.sort_order - b.sort_order).map((item) => item.activity_name) ?? [],
        };
      }),
    },
  });
});

export const PATCH = api(async (request) => {
  const { client, user } = await requireAccount();
  await rateLimit(request, "profile-write", 15, user.id);
  const input = await body(request, preferences);
  const { data, error } = await client.from("profiles")
    .select("age_confirmed_14plus_at,consent_sensitive_at,consent_ai_transfer_at")
    .eq("id", user.id).single();
  if (error || !data?.age_confirmed_14plus_at) throw new ApiError(403, "AGE_CONFIRMATION_REQUIRED", "만 14세 이상 확인이 필요해요.");
  const now = new Date();
  const timestamp = now.toISOString();
  const pauseUntil = input.pauseToday ? nextSeoulMidnight(now) : null;
  const { error: saveError } = await requireAdmin().from("profiles").update({
    nickname: input.nickname || null, work_end_time: input.workEnd || null,
    preferred_activities: input.activities, stressors: input.stressors, preferred_recovery_methods: input.recoveryMethods,
    theme: input.theme, reduce_motion: input.reduceMotion, retention_default: input.defaultRetention,
    consent_sensitive_at: input.sensitiveConsent ? data.consent_sensitive_at ?? timestamp : null,
    consent_ai_transfer_at: input.aiConsent ? data.consent_ai_transfer_at ?? timestamp : null,
    self_eval_pause_until: pauseUntil, updated_at: timestamp,
  }).eq("id", user.id);
  if (saveError) throw new ApiError(503, "SAVE_FAILED", "설정을 저장하지 못했어요.");
  return Response.json({ pauseUntil });
});
