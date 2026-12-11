import { ApiError, api, body, rateLimit } from "@/lib/api";
import { credentials } from "@/lib/reset/schema";
import { accountClient } from "@/lib/supabase/server";
import { getEnv } from "@/lib/env";

export const POST = api(async (request) => {
  await rateLimit(request, "auth", 10);
  const input = await body(request, credentials);
  const client = await accountClient();
  if (!client) throw new ApiError(503, "ACCOUNT_UNAVAILABLE", "계정 기능이 아직 연결되지 않았어요.");

  if (input.mode === "signup") {
    if (!input.ageConfirmed) throw new ApiError(400, "AGE_CONFIRMATION_REQUIRED", "만 14세 이상인지 확인해 주세요.");
    const { data, error } = await client.auth.signUp({
      email: input.email, password: input.password,
      options: { data: { age_confirmed_14plus: true }, emailRedirectTo: new URL("/auth/confirm", getEnv().RESET_MATE_SITE_URL || request.url).href },
    });
    if (error) throw new ApiError(400, "SIGNUP_FAILED", "가입을 완료하지 못했어요. 이메일과 비밀번호를 확인해 주세요.");
    return Response.json({ signedIn: Boolean(data.session) });
  }

  const { error } = await client.auth.signInWithPassword({ email: input.email, password: input.password });
  if (error) throw new ApiError(401, "SIGNIN_FAILED", "이메일과 비밀번호를 확인해 주세요.");
  return Response.json({ signedIn: true });
});

export const DELETE = api(async (request) => {
  await rateLimit(request, "signout", 10);
  const client = await accountClient();
  const result = await client?.auth.signOut({ scope: "local" });
  if (result?.error) throw new ApiError(503, "SIGNOUT_FAILED", "로그아웃하지 못했어요. 다시 시도해 주세요.");
  return Response.json({ signedIn: false });
});
