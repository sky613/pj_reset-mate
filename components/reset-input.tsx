import type { FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { emotions, locations, retentionLabels, resetInput, type ResetInput } from "@/lib/reset/schema";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Chip } from "./ui/chip";
import { Slider } from "./ui/slider";

export function ResetInputForm({ value, onChange, onDriving, onSubmit, retentionEnabled }: {
  value: ResetInput; onChange: (next: ResetInput) => void;
  onDriving: () => void; onSubmit: (next: ResetInput) => void; retentionEnabled: boolean;
}) {
  const update = (patch: Partial<ResetInput>) => onChange({ ...value, ...patch });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = resetInput.safeParse(value);
    if (result.success) onSubmit(result.data);
    else {
      const form = event.currentTarget;
      const field = Array.from(form.elements).find((element): element is HTMLInputElement =>
        element instanceof HTMLInputElement && element.required && !element.value.trim());
      if (field) {
        field.setCustomValidity("일정 이름을 입력해 주세요.");
        field.reportValidity();
      }
    }
  }

  return <form className="stack" onSubmit={submit}>
    <p className="step-label">리셋 시작</p>
    <h1>지금 어떤가요?</h1>
    <fieldset>
      <legend>지금 느끼는 감정</legend>
      <div className="row">
        {emotions.map((emotion) => <Chip key={emotion} aria-pressed={value.emotions.includes(emotion)} onClick={() => {
          update({ emotions: value.emotions.includes(emotion) ? value.emotions.filter((item) => item !== emotion) : [...value.emotions, emotion] });
        }}>{emotion}</Chip>)}
      </div>
    </fieldset>
    <label className="field"><span>직접 입력 <small className="muted">(선택)</small></span>
      <input placeholder="감정을 내 말로 적기" maxLength={20} value={value.customEmotion} onChange={(event) => update({ customEmotion: event.target.value })} />
    </label>
    <Card>
      <div className="row between"><span>감정 강도</span><output>{value.intensity} / 10</output></div>
      <Slider label="감정 강도" min={1} max={10} value={value.intensity} onChange={(intensity) => update({ intensity })} />
      <div className="row between"><span>남은 에너지</span><output>{value.energy} / 5</output></div>
      <Slider label="남은 에너지" min={1} max={5} value={value.energy} onChange={(energy) => update({ energy })} />
    </Card>
    <label className="field">지금 있는 곳
      <select value={value.location} onChange={(event) => {
        const location = event.target.value as ResetInput["location"];
        if (location === "driving") onDriving();
        else update({ location });
      }}>{Object.entries(locations).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
    </label>
    <label className="field"><span>오늘 있었던 일 <small className="muted">(선택)</small></span>
      <textarea placeholder="마음에 남은 일이 있다면 짧게 적어보세요." rows={4} maxLength={2000} value={value.eventText} onChange={(event) => update({ eventText: event.target.value })} />
      <small className="muted">{value.eventText.length} / 2,000</small>
    </label>
    {value.eventText.trim() && <label className="field">이 글을 기록에 남길까요?
      <select disabled={!retentionEnabled} value={retentionEnabled ? value.retention : "none"}
        onChange={(event) => update({ retention: event.target.value as ResetInput["retention"] })}>
        {Object.entries(retentionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      {!retentionEnabled && <small className="muted">계정에 글을 저장하려면 설정에서 글 보관에 동의해 주세요.</small>}
    </label>}
    <label className="field">남은 개인 시간 (분)
      <input type="number" inputMode="numeric" min={0} max={600} required value={Number.isNaN(value.availableMinutes) ? "" : value.availableMinutes}
        onChange={(event) => update({ availableMinutes: event.target.valueAsNumber })} />
    </label>
    <label className="field"><span>원래 하려던 활동 <small className="muted">(선택)</small></span>
      <input maxLength={80} placeholder="예: 책 읽기" value={value.originalPlan[0] ?? ""}
        onChange={(event) => update({ originalPlan: event.target.value ? [event.target.value] : [] })}
        onBlur={(event) => { if (!event.target.value.trim()) update({ originalPlan: [] }); }} />
    </label>
    <fieldset className="stack">
      <legend>필수 일정</legend>
      {value.essentials.map((item, index) => <div key={index} className="stack">
        <div className="time-grid">
          <input aria-label={`필수 일정 ${index + 1} 이름`} required maxLength={80} value={item.name} onChange={(event) => {
            event.target.setCustomValidity("");
            update({ essentials: value.essentials.map((entry, position) => position === index ? { ...entry, name: event.target.value } : entry) });
          }} />
          <input aria-label={`필수 일정 ${index + 1} 시간(분)`} type="number" inputMode="numeric" min={1} max={600} required
            value={Number.isNaN(item.durationMinutes) ? "" : item.durationMinutes}
            onChange={(event) => update({ essentials: value.essentials.map((entry, position) => position === index ? { ...entry, durationMinutes: event.target.valueAsNumber } : entry) })} />
        </div>
        <Button variant="ghost" aria-label={`필수 일정 ${index + 1} 삭제`} onClick={() => update({ essentials: value.essentials.filter((_, position) => position !== index) })}><X size={16} aria-hidden />일정 삭제</Button>
      </div>)}
      <Button variant="secondary" disabled={value.essentials.length >= 10} onClick={() => update({ essentials: [...value.essentials, { name: "", durationMinutes: 15 }] })}>
        <Plus size={16} aria-hidden />필수 일정 추가
      </Button>
    </fieldset>
    <Button type="submit">상황 정리하기</Button>
  </form>;
}
