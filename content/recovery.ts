import type { RecoveryEntry } from "@/lib/reset/schema";

type RecoveryStep = { key: RecoveryEntry["key"]; title: string; guidance: string; seconds: number; onTheMove: boolean };

export const recoverySteps: RecoveryStep[] = [
  { key: "shoulders", title: "어깨 힘 풀기", guidance: "어깨를 가볍게 올렸다가 편하게 내려놓아요.", seconds: 10, onTheMove: true },
  { key: "jaw", title: "턱과 손 긴장 풀기", guidance: "윗니와 아랫니를 살짝 떼고, 손이 편히 놓이게 해보세요.", seconds: 10, onTheMove: true },
  { key: "sit", title: "편하게 앉기", guidance: "앉을 자리가 있다면 등에 등을 기대고 발을 바닥에 놓아요.", seconds: 10, onTheMove: false },
  { key: "water", title: "천천히 물 마시기", guidance: "물이 가까이 있다면 한 모금만 천천히 마셔요.", seconds: 10, onTheMove: false },
  { key: "breathing", title: "편안하게 숨 쉬기", guidance: "숨을 억지로 조절하지 않고 평소처럼 천천히 쉬어봐요.", seconds: 12, onTheMove: true },
  { key: "eyes", title: "눈 쉬기", guidance: "편하게 앉은 채로 멀리 보거나 잠시 눈을 감아요.", seconds: 8, onTheMove: false },
];
