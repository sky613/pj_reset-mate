import type { PlanItem, PlanMode, ResetInput } from "@/lib/reset/schema";

type PlanInput = Pick<ResetInput, "availableMinutes" | "essentials" | "energy" | "originalPlan">;
export type PlanOption = { mode: PlanMode; items: PlanItem[] };

export function essentialMinutes(input: PlanInput) {
  return input.essentials.reduce((total, item) => total + item.durationMinutes, 0);
}

export function generatePlans(input: PlanInput): PlanOption[] {
  const essentials = input.essentials.map((item) => ({ ...item, isEssential: true }));
  const remaining = Math.max(0, input.availableMinutes - essentialMinutes(input));
  const first = input.originalPlan[0];

  function fit(candidates: Array<{ name: string; durationMinutes: number; minimum: number }>) {
    let budget = remaining;
    const items = [...essentials];
    for (const candidate of candidates) {
      const durationMinutes = Math.min(candidate.durationMinutes, budget);
      if (durationMinutes < candidate.minimum) continue;
      items.push({ name: candidate.name, durationMinutes, isEssential: false });
      budget -= durationMinutes;
    }
    return items;
  }

  return [
    { mode: "rest", items: fit([
      { name: "편하게 식사하기", durationMinutes: 25, minimum: 8 },
      { name: "씻고 편한 옷으로 갈아입기", durationMinutes: 15, minimum: 5 },
      { name: "쉬거나 잠자리 준비하기", durationMinutes: 30, minimum: 1 },
    ]) },
    { mode: "minimum", items: fit([{
      name: first ?? "조용히 쉬기",
      durationMinutes: 5 + (input.energy - 1) * 2,
      minimum: 5,
    }]) },
    { mode: "resume", items: fit((input.originalPlan.length ? input.originalPlan : ["가볍게 저녁 정리하기"]).map((name) => ({
      name, durationMinutes: 10 + input.energy * 5, minimum: 5,
    }))) },
  ];
}

export function validPlan(input: PlanInput, items: PlanItem[]) {
  const essentialsPreserved = input.essentials.every((essential, index) => {
    const item = items[index];
    return item?.isEssential && item.name === essential.name && item.durationMinutes === essential.durationMinutes;
  });
  const optional = items.slice(input.essentials.length);
  const remaining = Math.max(0, input.availableMinutes - essentialMinutes(input));
  return essentialsPreserved && optional.every((item) => !item.isEssential) &&
    optional.reduce((total, item) => total + item.durationMinutes, 0) <= remaining;
}
