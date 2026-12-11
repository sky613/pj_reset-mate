import { z } from "zod";

export const emotions = ["화가 나요", "지쳤어요", "답답해요", "불안해요", "우울해요", "아무것도 하기 싫어요", "그냥 쉬고 싶어요", "괜찮아요"] as const;
export const locations = { home: "집", office: "회사", commuting: "이동 중 (대중교통·도보)", driving: "운전 중", other: "기타" } as const;
export const retentionLabels = { none: "남기지 않음", "30d": "30일만", keep: "계속 보관" } as const;
export const helpfulnessLabels = { helped: "도움이 됐어요", somewhat: "조금 도움이 됐어요", no_change: "별 차이 없어요", worse: "더 불편해졌어요" } as const;
export const modeLabels = { rest: "완전 휴식", minimum: "최소 행동", resume: "일상 복귀" } as const;
export const activityOptions = ["운동", "독서", "공부", "자기계발", "게임", "취미", "가족과 시간", "휴식"] as const;

export const retention = z.enum(["none", "30d", "keep"]);
export const helpfulness = z.enum(["helped", "somewhat", "no_change", "worse"]);
export const planMode = z.enum(["rest", "minimum", "resume"]);
export const safetyLevel = z.enum(["normal", "concern", "urgent"]);
export const eventTextSchema = z.string().max(2000);
const activityName = z.string().trim().min(1).max(80);
const activity = z.object({ name: activityName, durationMinutes: z.number().int().min(1).max(600) });
export const planItem = activity.extend({ isEssential: z.boolean() });

export const resetInput = z.object({
  emotions: z.array(z.enum(emotions)).max(8),
  customEmotion: z.string().trim().max(20),
  intensity: z.number().int().min(1).max(10),
  energy: z.number().int().min(1).max(5),
  location: z.enum(["home", "office", "commuting", "driving", "other"]),
  eventText: eventTextSchema,
  availableMinutes: z.number().int().min(0).max(600),
  originalPlan: z.array(activityName).max(8),
  essentials: z.array(activity).max(10),
  retention,
});

export const recoveryEntry = z.object({
  key: z.enum(["shoulders", "jaw", "sit", "water", "breathing", "eyes"]),
  seconds: z.number().int().min(0).max(20),
  completed: z.boolean(),
}).refine((entry) => !entry.completed || entry.seconds > 0);

export const completion = z.object({
  id: z.uuid(),
  importedAt: z.iso.datetime().optional(),
  input: resetInput,
  safety: safetyLevel,
  intensityAfter: z.number().int().min(1).max(10),
  helpfulness,
  mode: planMode,
  items: z.array(planItem).max(20),
  recovery: z.array(recoveryEntry).max(6),
});

const preferenceList = z.array(z.string().trim().min(1).max(60)).max(12);
export const preferences = z.object({
  nickname: z.string().trim().max(30),
  workEnd: z.union([z.literal(""), z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)]),
  activities: preferenceList,
  stressors: preferenceList,
  recoveryMethods: preferenceList,
  theme: z.enum(["dark", "light"]),
  reduceMotion: z.boolean(),
  defaultRetention: retention,
  sensitiveConsent: z.boolean(),
  aiConsent: z.boolean(),
  pauseToday: z.boolean(),
});
export const credentials = z.object({
  mode: z.enum(["signin", "signup"]),
  email: z.email().max(254),
  password: z.string().min(8).max(72).refine((value) => new TextEncoder().encode(value).byteLength <= 72),
  ageConfirmed: z.boolean(),
});

export type ResetInput = z.infer<typeof resetInput>;
export type Completion = z.infer<typeof completion>;
export type PlanMode = z.infer<typeof planMode>;
export type PlanItem = z.infer<typeof planItem>;
export type SafetyLevel = z.infer<typeof safetyLevel>;
export type Preferences = z.infer<typeof preferences>;
export type RecoveryEntry = z.infer<typeof recoveryEntry>;

export const defaultPreferences: Preferences = {
  nickname: "", workEnd: "", activities: [], stressors: [], recoveryMethods: [],
  theme: "dark", reduceMotion: false, defaultRetention: "none",
  sensitiveConsent: false, aiConsent: false, pauseToday: false,
};
