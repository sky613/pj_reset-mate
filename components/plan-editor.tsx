import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { essentialMinutes, validPlan, type PlanOption } from "@/lib/plan/ruleBased";
import { modeLabels, type PlanItem, type PlanMode, type ResetInput } from "@/lib/reset/schema";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Chip } from "./ui/chip";

const modeDetails: Record<PlanMode, string> = {
  rest: "식사, 씻기, 휴식처럼 기본적인 일에 시간을 써요.",
  minimum: "원래 하려던 일을 5~15분 정도로 줄여요.",
  resume: "오늘 가능한 만큼 원래 하려던 일에 시간을 써요.",
};

export function PlanEditor({ input, mode, options, selfPause, onMode, onItems, onPause, onNext }: {
  input: ResetInput; mode: PlanMode; options: PlanOption[]; selfPause: boolean;
  onMode: (mode: PlanMode) => void; onItems: (items: PlanItem[]) => void;
  onPause: (pause: boolean) => void; onNext: () => void;
}) {
  const items = options.find((option) => option.mode === mode)?.items ?? [];
  const total = items.reduce((sum, item) => sum + (item.durationMinutes || 0), 0);
  const slots = Math.max(0, input.availableMinutes - total);
  const overflow = essentialMinutes(input) > input.availableMinutes;
  const parsed = items.map((item) => ({ ...item, name: item.name.trim() }));
  const ready = parsed.every((item) => item.name.length > 0 && Number.isInteger(item.durationMinutes) && item.durationMinutes >= 1 && item.durationMinutes <= 600) && validPlan(input, parsed);

  function change(index: number, patch: Partial<PlanItem>) {
    onItems(items.map((item, position) => position === index ? { ...item, ...patch } : item));
  }

  function reorder(index: number, next: number) {
    if (items[next]?.isEssential !== false) return;
    const ordered = [...items];
    [ordered[index], ordered[next]] = [ordered[next], ordered[index]];
    onItems(ordered);
  }

  return <div className="stack">
    <p className="step-label">저녁 계획</p>
    <h1>오늘 저녁을 어떻게 보낼까요?</h1>
    <div className="row" aria-label="계획 고르기">
      {options.map((option) => <Chip key={option.mode} aria-pressed={mode === option.mode} onClick={() => onMode(option.mode)}>{modeLabels[option.mode]}</Chip>)}
    </div>
    <p className="muted">{modeDetails[mode]}</p>
    <Card className="stack">
      <div className="row between"><h2>{modeLabels[mode]}</h2><output>{total} / {input.availableMinutes}분</output></div>
      {overflow && <p className="warning">오늘은 시간이 부족해요. 필수 일정만 그대로 남겼어요.</p>}
      {!items.length && <p className="muted">비워 둔 저녁도 괜찮아요.</p>}
      {items.map((item, index) => <div className="plan-item" key={index}>
        {item.isEssential ? <div className="row between"><span>{item.name}</span><span className="muted">필수 · {item.durationMinutes}분</span></div> :
          <div className="stack">
            <div className="time-grid">
              <input aria-label={`활동 ${index + 1} 이름`} value={item.name} maxLength={80} onChange={(event) => change(index, { name: event.target.value })} />
              <input aria-label={`활동 ${index + 1} 시간(분)`} type="number" inputMode="numeric" min={1} max={600}
                value={Number.isNaN(item.durationMinutes) ? "" : item.durationMinutes} onChange={(event) => change(index, { durationMinutes: event.target.valueAsNumber })} />
            </div>
            <div className="row">
              <Button variant="ghost" aria-label={`활동 ${index + 1} 위로`} disabled={items[index - 1]?.isEssential !== false} onClick={() => reorder(index, index - 1)}><ArrowUp size={17} aria-hidden /></Button>
              <Button variant="ghost" aria-label={`활동 ${index + 1} 아래로`} disabled={items[index + 1]?.isEssential !== false} onClick={() => reorder(index, index + 1)}><ArrowDown size={17} aria-hidden /></Button>
              <Button variant="ghost" aria-label={`활동 ${index + 1} 삭제`} onClick={() => onItems(items.filter((_, position) => position !== index))}><X size={17} aria-hidden /></Button>
              {selfPause && <Button variant="ghost" onClick={() => onItems(items.filter((_, position) => position !== index))}>내일로 미루기</Button>}
            </div>
          </div>}
      </div>)}
      {items.length < 20 && slots > 0 && <Button variant="secondary" onClick={() => onItems([...items, { name: "", durationMinutes: Math.min(slots, 10), isEssential: false }])}><Plus size={17} aria-hidden />활동 추가</Button>}
      {!ready && <p className="warning" role="status">활동 이름과 시간을 입력하고 합계를 남은 시간에 맞춰 주세요.</p>}
    </Card>
    <label className="check"><input type="checkbox" checked={selfPause} onChange={(event) => onPause(event.target.checked)} />오늘은 나를 평가하지 않기</label>
    {selfPause && <p className="muted">오늘의 계획을 줄이는 것도 하나의 선택이에요. 지금 필요한 것을 먼저 챙겨보세요.</p>}
    <Button disabled={!ready} onClick={() => { onItems(parsed); onNext(); }}>이 계획 선택하기</Button>
  </div>;
}
