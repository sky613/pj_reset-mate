import { ApiError, api, body, rateLimit, requireAccount, requireAdmin } from "@/lib/api";
import { encryptText } from "@/lib/crypto";
import { getEnv } from "@/lib/env";
import { validPlan } from "@/lib/plan/ruleBased";
import { completion } from "@/lib/reset/schema";
import { precheck } from "@/lib/safety/precheck";

export const POST = api(async (request) => {
  const { client, user } = await requireAccount();
  await rateLimit(request, "complete", 25, user.id);
  const record = await body(request, completion);
  const { input } = record;
  const now = Date.now();
  const importedAt = record.importedAt ? Date.parse(record.importedAt) : now;
  if (importedAt > now + 60_000) throw new ApiError(400, "INVALID_DATE", "기록 날짜를 확인해 주세요.");
  if (!validPlan(input, record.items)) {
    throw new ApiError(422, "INVALID_PLAN", "필수 일정은 그대로 두고 남은 시간에 맞춰 주세요.");
  }
  const checked = precheck([input.eventText, input.customEmotion].join(" "));
  if (input.location === "driving" || record.safety === "urgent" || checked.level === "urgent") {
    throw new ApiError(422, "BLOCKED_RESET", "이 리셋은 저장할 수 없어요.");
  }
  const { data: profile, error: profileError } = await client.from("profiles")
    .select("age_confirmed_14plus_at,consent_sensitive_at").eq("id", user.id).single();
  if (profileError || !profile?.age_confirmed_14plus_at) {
    throw new ApiError(403, "AGE_CONFIRMATION_REQUIRED", "만 14세 이상 확인이 필요해요.");
  }
  const purgeAt = input.retention === "30d" ? importedAt + 30 * 86_400_000 : null;
  const keepText = input.retention !== "none" && input.eventText.trim().length > 0 && (purgeAt === null || purgeAt > now);
  if (keepText && !profile.consent_sensitive_at) {
    throw new ApiError(403, "SENSITIVE_CONSENT_REQUIRED", "글을 저장하려면 먼저 설정에서 글 보관에 동의해 주세요.");
  }
  if (keepText && !getEnv().TEXT_ENCRYPTION_KEY) {
    throw new ApiError(503, "TEXT_STORAGE_UNAVAILABLE", "지금은 글을 저장할 수 없어요. 글을 제외하고 저장할 수 있어요.");
  }

  const encrypted = keepText ? encryptText(input.eventText, user.id + ":" + record.id) : null;
  const safeRecord = {
    ...record,
    safety: checked.level === "concern" ? "concern" : record.safety,
    input: { ...input, eventText: "", retention: keepText ? input.retention : "none" },
  };
  const { data, error } = await requireAdmin().rpc("complete_rule_reset", {
    p_user: user.id, p_record: safeRecord,
    p_text: encrypted ? {
      ciphertext: encrypted.ciphertext.toString("base64"), iv: encrypted.iv.toString("base64"),
      keyVersion: encrypted.keyVersion,
      purgeAt: purgeAt === null ? null : new Date(purgeAt).toISOString(),
    } : null,
  });
  if (error) throw new ApiError(503, "SAVE_FAILED", "기록을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
  return Response.json({ id: data });
});
