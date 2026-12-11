import type { ResetInput } from "./schema";
import { locations } from "./schema";

export const summaryLabels = {
  events: "오늘 있었던 일", emotions: "표현한 감정", controllable: "지금 바꿀 수 있는 것",
  uncontrollable: "지금 바꾸기 어려운 것", responsibility: "내가 혼자 떠안은 책임", empathy: "나에게 건네는 말",
};

export function summarize(input: ResetInput) {
  const reported = [...input.emotions, input.customEmotion].filter(Boolean);
  return {
    events: input.eventText.trim() || `지금 있는 곳은 ${locations[input.location]}이고, 개인 시간으로 ${input.availableMinutes}분을 골랐어요.`,
    emotions: reported.length ? reported.join(", ") : "지금 기분에 굳이 이름을 붙이지 않아도 괜찮아요.",
    controllable: input.originalPlan.length
      ? `오늘의 여유에 맞춰 ‘${input.originalPlan[0]}’에 쓸 시간을 고를 수 있어요.`
      : "지금 편하게 할 수 있는 작은 행동을 하나 골라볼 수 있어요.",
    uncontrollable: "이미 지나간 일과 다른 사람의 반응은 오늘 저녁에 바꾸기 어려울 수 있어요.",
    responsibility: "오늘 생긴 일을 전부 내 책임으로 정리할 필요는 없어요.",
    empathy: input.energy <= 2 ? "힘이 적게 남은 날에는 편한 쪽을 골라도 괜찮아요." : "남은 시간은 지금 내게 맞는 속도로 써도 괜찮아요.",
  };
}
