import { NextResponse } from "next/server";
import { api, rateLimit } from "@/lib/api";
import { accountClient } from "@/lib/supabase/server";

export const GET = api(async (request) => {
  await rateLimit(request, "auth-confirm", 15);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const client = await accountClient();
  const result = code && client ? await client.auth.exchangeCodeForSession(code) : null;
  return NextResponse.redirect(new URL(result && !result.error ? "/" : "/?auth=retry", url));
});
