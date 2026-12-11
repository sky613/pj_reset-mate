"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { recoverySteps } from "@/content/recovery";
import type { RecoveryEntry } from "@/lib/reset/schema";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const movingSteps = recoverySteps.filter((step) => step.onTheMove);

export function Recovery({ moving, onFinish, onReduce, reduceMotion }: {
  moving: boolean; onFinish: (entries: RecoveryEntry[]) => void;
  onReduce: (reduce: boolean) => void; reduceMotion: boolean;
}) {
  const steps = moving ? movingSteps : recoverySteps;
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const [remaining, setRemaining] = useState(step.seconds);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [sound, setSound] = useState(false);
  const [vibrate, setVibrate] = useState(false);
  const entries = useRef<RecoveryEntry[]>([]);
  const finish = useRef(onFinish);

  useEffect(() => { finish.current = onFinish; }, [onFinish]);

  useEffect(() => {
    if (deadline === null) return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds > 0) return;
      window.clearInterval(timer);
      setDeadline(null);
      if (vibrate) navigator.vibrate?.(100);
      entries.current.push({ key: step.key, seconds: step.seconds, completed: true });
      const next = steps[index + 1];
      if (!next) {
        finish.current(entries.current);
        return;
      }
      setIndex(index + 1);
      setRemaining(next.seconds);
      if (sound && "speechSynthesis" in window) speak(next.guidance);
      setDeadline(Date.now() + next.seconds * 1000);
    }, 200);
    return () => window.clearInterval(timer);
  }, [deadline, index, sound, step, steps, vibrate]);

  useEffect(() => () => { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); }, []);

  function speak(text: string) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ko-KR";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  function toggle() {
    if (deadline !== null) {
      setRemaining(Math.max(1, Math.ceil((deadline - Date.now()) / 1000)));
      setDeadline(null);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } else {
      if (sound && "speechSynthesis" in window) speak(step.guidance);
      setDeadline(Date.now() + remaining * 1000);
    }
  }

  function skip() {
    setDeadline(null);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    onFinish([...entries.current, ...steps.slice(index).map((entry, offset) => ({
      key: entry.key, seconds: offset === 0 ? entry.seconds - remaining : 0, completed: false,
    }))]);
  }

  return <div className="stack">
    <p className="step-label">신체 이완</p><h1>몸이 쉴 차례예요</h1>
    {moving && <p className="muted">이동 중에는 주변을 살피며 해주세요. 원하면 소리 안내를 켜고 화면을 내려놓을 수 있어요.</p>}
    <Card className="stack">
      <p className="muted" role="status">동작 {index + 1} / {steps.length}</p>
      <h2>{step.title}</h2>
      <p>{step.guidance}</p>
      <div className="timer" aria-label={remaining + "초"}>{String(remaining).padStart(2, "0")}</div>
      <progress value={step.seconds - remaining} max={step.seconds} aria-label="현재 동작 진행 시간" />
      <div className="row">
        <Button onClick={toggle}>{deadline === null ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
          {deadline === null ? remaining === step.seconds ? "시작" : "이어서 하기" : "일시정지"}
        </Button>
        <Button variant="secondary" onClick={() => {
          if ("speechSynthesis" in window) window.speechSynthesis.cancel();
          entries.current = []; setIndex(0); setRemaining(steps[0].seconds); setDeadline(null);
        }}><RotateCcw size={16} aria-hidden />다시 시작</Button>
      </div>
    </Card>
    <div className="row">
      <label className="check"><input type="checkbox" checked={sound} onChange={(event) => {
        setSound(event.target.checked);
        if (!event.target.checked && "speechSynthesis" in window) window.speechSynthesis.cancel();
      }} />소리 안내</label>
      <label className="check"><input type="checkbox" checked={vibrate} onChange={(event) => setVibrate(event.target.checked)} />진동</label>
      <label className="check"><input type="checkbox" checked={reduceMotion} onChange={(event) => onReduce(event.target.checked)} />애니메이션 끄기</label>
    </div>
    <Button variant="ghost" onClick={skip}>건너뛰기</Button>
  </div>;
}
