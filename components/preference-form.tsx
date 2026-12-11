"use client";
import { useState, type FormEvent } from "react";
import { activityOptions, preferences, retentionLabels, type Preferences } from "@/lib/reset/schema";
import { Button } from "./ui/button";
import { Chip } from "./ui/chip";

const join = (values: string[]) => values.join(", ");
const split = (value: string) => value.split(",").map((entry) => entry.trim()).filter(Boolean);

export function PreferenceForm({ start, onboarding, account, onSubmit, pending, day }: {
  start: Preferences; onboarding: boolean; account: boolean;
  onSubmit: (next: Preferences) => void; pending: boolean; day?: string;
}) {
  const [draft, setDraft] = useState(start);
  const [activities, setActivities] = useState(join(start.activities.filter((entry) => !activityOptions.some((name) => name === entry))));
  const [stressors, setStressors] = useState(join(start.stressors));
  const [methods, setMethods] = useState(join(start.recoveryMethods));
  const [pauseChoice, setPauseChoice] = useState<{ value: boolean; day?: string } | null>(null);
  const [error, setError] = useState("");
  const pauseToday = pauseChoice && pauseChoice.day === day ? pauseChoice.value : start.pauseToday;
  const change = (patch: Partial<Preferences>) => setDraft((previous) => ({ ...previous, ...patch }));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = preferences.safeParse({
      ...draft, activities: [...new Set([...draft.activities.filter((entry) => activityOptions.some((name) => name === entry)), ...split(activities)])],
      stressors: split(stressors), recoveryMethods: split(methods), pauseToday,
    });
    if (!result.success) {
      setError("입력값을 확인해 주세요. 목록은 최대 12개, 항목마다 60자까지 입력할 수 있어요.");
      return;
    }
    setError("");
    onSubmit(result.data);
  }

  return <form className="stack" onSubmit={submit}>
    <label className="field">닉네임<input value={draft.nickname} maxLength={30} onChange={(event) => change({ nickname: event.target.value })} /></label>
    <label className="field">평소 퇴근 시간<input type="time" value={draft.workEnd} onChange={(event) => change({ workEnd: event.target.value })} /></label>
    <label className="field">자주 겪는 스트레스 원인<input placeholder="쉼표로 여러 항목을 구분할 수 있어요" value={stressors} onChange={(event) => setStressors(event.target.value)} maxLength={720} /></label>
    <fieldset>
      <legend>퇴근 후 하고 싶은 활동</legend>
      <div className="row">{activityOptions.map((activity) => <Chip key={activity}
        aria-pressed={draft.activities.includes(activity)} onClick={() => change({
          activities: draft.activities.includes(activity) ? draft.activities.filter((entry) => entry !== activity) : [...draft.activities, activity],
        })}>{activity}</Chip>)}</div>
    </fieldset>
    <label className="field">하고 싶은 활동 직접 입력<input value={activities} onChange={(event) => setActivities(event.target.value)} maxLength={720} /></label>
    <label className="field">선호하는 휴식 방법<input placeholder="예: 조용히 앉기, 산책" value={methods} onChange={(event) => setMethods(event.target.value)} maxLength={720} /></label>
    {!onboarding && <>
      <label className="field">테마<select value={draft.theme} onChange={(event) => change({ theme: event.target.value as Preferences["theme"] })}>
        <option value="dark">다크</option><option value="light">라이트</option>
      </select></label>
      <label className="check"><input type="checkbox" checked={draft.reduceMotion} onChange={(event) => change({ reduceMotion: event.target.checked })} />애니메이션 끄기</label>
      <label className="field">글 보관 기본값<select value={draft.defaultRetention} onChange={(event) => change({ defaultRetention: event.target.value as Preferences["defaultRetention"] })}>
        {Object.entries(retentionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="check"><input type="checkbox" checked={pauseToday} onChange={(event) => setPauseChoice({
        value: event.target.checked, day,
      })} />오늘은 나를 평가하지 않기</label>
      {account && <>
        {/* TODO(legal): 민감정보 보관과 AI 전송 동의 문구를 확정한다. */}
        <label className="check"><input type="checkbox" checked={draft.sensitiveConsent} onChange={(event) => change({ sensitiveConsent: event.target.checked })} />글 보관에 동의 (임시)</label>
        <label className="check"><input type="checkbox" checked={draft.aiConsent} onChange={(event) => change({ aiConsent: event.target.checked })} />AI 분석용 데이터 전송에 동의 (임시)</label>
      </>}
    </>}
    {error && <p role="alert" className="warning">{error}</p>}
    <Button type="submit" disabled={pending}>{pending ? "저장 중…" : onboarding ? "저장하고 시작하기" : "설정 저장"}</Button>
  </form>;
}
