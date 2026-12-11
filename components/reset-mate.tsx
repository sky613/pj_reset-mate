"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, HeartHandshake, MoonStar, Settings, Wind } from "lucide-react";
import { BottomNav, type Tab } from "./bottom-nav";
import { Room } from "./room";
import { PreferenceForm } from "./preference-form";
import { ResetInputForm } from "./reset-input";
import { Recovery } from "./recovery";
import { PlanEditor } from "./plan-editor";
import { Support } from "./support";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Chip } from "./ui/chip";
import { Sheet } from "./ui/sheet";
import { Slider } from "./ui/slider";
import {
  completion, defaultPreferences, emotions, helpfulnessLabels, modeLabels,
  type Completion, type PlanItem, type PlanMode, type Preferences, type RecoveryEntry, type ResetInput, type SafetyLevel,
} from "@/lib/reset/schema";
import {
  deleteGuestRecord, guestRecords, readSetting, recentFromGuest, recordPayload, requestJson,
  saveGuestReset, writeSetting, type Account, type ProfileResponse, type Recent,
} from "@/lib/reset/client";
import { generatePlans, type PlanOption } from "@/lib/plan/ruleBased";
import { precheck } from "@/lib/safety/precheck";
import { summarize, summaryLabels } from "@/lib/reset/summary";
import { nextSeoulMidnight, seoulDay } from "@/lib/seoul-time";

type Stage = Tab | "onboarding" | "input" | "summary" | "recovery" | "plan" | "complete" | "support" | "driving";
const titles = { home: "홈", history: "기록", report: "리포트", settings: "설정" } satisfies Record<Tab, string>;
const days = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "long" });
const shortDate = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" });
const hours = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit" });
const safetyRank: Record<SafetyLevel, number> = { normal: 0, concern: 1, urgent: 2 };
const errorText = (cause: unknown) => cause instanceof Error ? cause.message : "잠시 후 다시 시도해 주세요.";

function newInput(retention: ResetInput["retention"], quick?: ResetInput["emotions"][number]): ResetInput {
  return {
    emotions: quick ? [quick] : [], customEmotion: "", eventText: "", intensity: 5, energy: 3,
    location: "home", availableMinutes: 60, originalPlan: [], essentials: [], retention,
  };
}

export function ResetMate() {
  const [stage, setStage] = useState<Stage>("home");
  const [account, setAccount] = useState<Account | null>(null);
  const [configured, setConfigured] = useState(false);
  const [storedPrefs, setStoredPrefs] = useState(defaultPreferences);
  const [ready, setReady] = useState(false);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [age, setAge] = useState(false);
  const [clock, setClock] = useState<Date | null>(null);
  const [until, setUntil] = useState<string | null>(null);
  const [quick, setQuick] = useState<ResetInput["emotions"][number]>();
  const [input, setInput] = useState<ResetInput>(() => newInput("none"));
  const [runId, setRunId] = useState("");
  const [summary, setSummary] = useState<Partial<ReturnType<typeof summarize>>>({});
  const [safety, setSafety] = useState<SafetyLevel>("normal");
  const [returnStage, setReturnStage] = useState<Stage | null>(null);
  const [quickRecovery, setQuickRecovery] = useState(false);
  const [recovery, setRecovery] = useState<RecoveryEntry[]>([]);
  const [options, setOptions] = useState<PlanOption[]>([]);
  const [mode, setMode] = useState<PlanMode>("rest");
  const [after, setAfter] = useState(5);
  const [rating, setRating] = useState<Completion["helpfulness"]>();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [importCount, setImportCount] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [legal, setLegal] = useState<"개인정보처리방침" | "이용약관" | null>(null);
  const isPaused = Boolean(until && clock && Date.parse(until) > clock.getTime());
  const currentTab = Object.hasOwn(titles, stage) ? stage as Tab : null;

  useEffect(() => {
    let active = true;
    const tick = () => setClock(new Date());
    const pop = () => {
      setStage("home"); setRunId(""); setInput(newInput("none"));
      setSummary({}); setSafety("normal"); setReturnStage(null);
      setRecovery([]); setOptions([]); setRating(undefined); setError("");
    };
    const initialize = async () => {
      tick();
      if (window.location.hash === "#reset") window.history.replaceState(null, "", window.location.pathname + window.location.search);
      if (new URLSearchParams(window.location.search).get("auth") === "retry") setNotice("이메일 확인 링크를 처리하지 못했어요. 가입한 브라우저에서 다시 시도해 주세요.");
      setAge(readSetting("age-agreed", false));
      setStoredPrefs(readSetting("preferences", defaultPreferences));
      setUntil(readSetting("pause-until", null));
      const [profile, local] = await Promise.allSettled([requestJson<ProfileResponse>("/api/profile"), guestRecords()]);
      if (!active) return;
      if (profile.status === "fulfilled") {
        setConfigured(profile.value.configured);
        const user = profile.value.account;
        setAccount(user);
        if (user) {
          setStoredPrefs(user.preferences); setUntil(user.pauseUntil); setRecent(user.recent);
          if (local.status === "fulfilled" && local.value.length > 0) {
            setImportCount(local.value.length);
            setImportOpen(!readSetting("import-dismissed:" + user.id, false));
          }
        } else if (local.status === "fulfilled") setRecent(recentFromGuest(local.value));
      } else {
        setNotice("계정 연결을 확인할 수 없어요. 이 기기에서 게스트 리셋을 사용할 수 있어요.");
        if (local.status === "fulfilled") setRecent(recentFromGuest(local.value));
      }
      if (profile.status === "fulfilled" && !profile.value.account && !readSetting("onboarded", false)) setStage("onboarding");
      setReady(true);
    };
    void initialize();
    const timer = window.setInterval(tick, 1000 * 15);
    window.addEventListener("popstate", pop);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("popstate", pop); };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = storedPrefs.theme;
    document.documentElement.dataset.reduceMotion = String(storedPrefs.reduceMotion);
  }, [storedPrefs.theme, storedPrefs.reduceMotion]);

  function navigate(next: Stage) {
    setError("");
    setStage(next);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true }));
  }

  useEffect(() => {
    const heading = document.querySelector("main h1");
    heading?.setAttribute("tabindex", "-1");
  }, [stage]);

  function cleanRun() {
    if (window.location.hash === "#reset") window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setRunId(""); setReturnStage(null); setSafety("normal"); setInput(newInput("none")); setSummary({});
    setRecovery([]); setOptions([]); setRating(undefined); setQuick(undefined);
  }

  function leave() {
    cleanRun();
    navigate("home");
  }

  function start(isQuick: boolean) {
    if (!ready) return;
    setNotice("");
    if (account ? !account.ageConfirmed : !age) {
      navigate("onboarding");
      return;
    }
    setInput(newInput(!account || storedPrefs.sensitiveConsent ? storedPrefs.defaultRetention : "none", quick));
    setRunId(crypto.randomUUID());
    setSafety("normal"); setRecovery([]); setRating(undefined); setQuickRecovery(isQuick);
    if (window.location.hash !== "#reset") window.history.pushState(null, "", "#reset");
    navigate(isQuick ? "recovery" : "input");
  }

  function openSupport() {
    setReturnStage(stage);
    setNotice("");
    navigate("support");
  }

  function submitInput(value: ResetInput) {
    setInput(value);
    const checked = [precheck(value.eventText), precheck(value.customEmotion)].reduce(
      (level, result) => safetyRank[result.level] > safetyRank[level] ? result.level : level, "normal" as SafetyLevel,
    );
    setSafety(checked);
    if (checked === "urgent") {
      setInput(newInput("none")); setSummary({}); setReturnStage(null);
      navigate("support");
      return;
    }
    setSummary(summarize(value));
    setOptions(generatePlans(value)); setMode("rest"); setAfter(value.intensity);
    navigate("summary");
  }

  async function refreshAccount() {
    const result = await requestJson<ProfileResponse>("/api/profile");
    setConfigured(result.configured); setAccount(result.account);
    if (result.account) {
      setStoredPrefs(result.account.preferences); setUntil(result.account.pauseUntil); setRecent(result.account.recent);
    } else {
      setStoredPrefs(readSetting("preferences", defaultPreferences));
      setUntil(readSetting("pause-until", null));
      setRecent(recentFromGuest(await guestRecords().catch(() => [])));
    }
    return result.account;
  }

  async function applyPreferences(next: Preferences) {
    const previous = storedPrefs;
    const previousUntil = until;
    const pauseUntil = next.pauseToday ? nextSeoulMidnight() : null;
    setStoredPrefs(next); setUntil(pauseUntil);
    if (!account) {
      writeSetting("preferences", next); writeSetting("pause-until", pauseUntil);
      return;
    }
    try {
      const result = await requestJson<{ pauseUntil: string | null }>("/api/profile", "PATCH", next);
      setUntil(result.pauseUntil);
    } catch (cause) {
      setStoredPrefs(previous); setUntil(previousUntil);
      throw cause;
    }
  }

  function updateOption(items: PlanItem[]) {
    setOptions((previous) => previous.map((option) => option.mode === mode ? { mode, items } : option));
  }

  function preferenceChange(patch: Partial<Preferences>) {
    setError("");
    void applyPreferences({ ...storedPrefs, pauseToday: isPaused, ...patch }).catch((cause) => setError(errorText(cause)));
  }

  async function saveRecord(retainText: boolean) {
    if (pending) return;
    const result = completion.safeParse({ id: runId, input, safety, intensityAfter: after, helpfulness: rating, mode, items: options.find((option) => option.mode === mode)?.items, recovery });
    if (!result.success) { setError("지금의 도움 정도를 선택해 주세요."); return; }
    setPending(true);
    setError("");
    try {
      const payload = recordPayload(result.data, retainText);
      if (account) {
        await requestJson("/api/reset/complete", "POST", payload);
        setRecent((previous) => [{
          id: payload.id, at: new Date().toISOString(), emotions: payload.input.emotions, mode: payload.mode,
          activities: payload.items.map((item) => item.name),
        }, ...previous.filter(({ id }) => id !== payload.id)].slice(0, 3));
      } else {
        await saveGuestReset(payload);
        setRecent(recentFromGuest(await guestRecords()));
      }
      setNotice("리셋을 기록했어요.");
      leave();
    } catch (cause) {
      setError(account ? errorText(cause) : "이 기기에 기록을 저장하지 못했어요. 기록 없이 종료할 수 있어요.");
    } finally { setPending(false); }
  }

  async function authSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError(""); setPending(true);
    try {
      const result = await requestJson<{ signedIn: boolean }>("/api/account/auth", "POST", {
        mode: authMode, email: fields.get("email"), password: fields.get("password"), ageConfirmed: fields.has("age"),
      });
      if (!result.signedIn) {
        setNotice("가입 이메일을 확인해 주세요. 이 브라우저에서 이메일 확인 링크를 열어 주세요.");
      } else {
        const user = await refreshAccount();
        const records = await guestRecords().catch(() => []);
        setImportCount(records.length);
        setImportOpen(Boolean(user && records.length > 0 && !readSetting("import-dismissed:" + user.id, false)));
      }
      setAuthOpen(false);
    } catch (cause) { setError(errorText(cause)); }
    finally { setPending(false); }
  }

  async function signOut() {
    setError(""); setPending(true);
    try {
      await requestJson("/api/account/auth", "DELETE");
      setAccount(null); setImportCount(0);
      setStoredPrefs(readSetting("preferences", defaultPreferences)); setUntil(readSetting("pause-until", null));
      setRecent(recentFromGuest(await guestRecords().catch(() => [])));
    } catch (cause) { setError(errorText(cause)); }
    finally { setPending(false); }
  }

  async function importRecords(retainText: boolean) {
    if (!account || pending) return;
    setPending(true); setError("");
    try {
      const records = await guestRecords();
      for (const record of records) {
        await requestJson("/api/reset/complete", "POST", {
          ...recordPayload(record.completion, retainText && storedPrefs.sensitiveConsent), importedAt: record.at,
        });
        await deleteGuestRecord(record.id);
      }
      setImportOpen(false);
      setNotice("이 기기의 기록을 계정으로 옮겼어요.");
      await refreshAccount();
    } catch (cause) { setError(errorText(cause)); }
    finally {
      const remaining = await guestRecords().catch(() => []);
      setImportCount(remaining.length); setPending(false);
    }
  }

  const heroGreeting = clock && Number(hours.format(clock)) < 12 ? "오늘도 내 속도로" : clock && Number(hours.format(clock)) < 17 ? "잠깐 숨을 고르고" : "이제, 내 시간";
  const nextPlan = options.find((option) => option.mode === mode);
  const concernBanner = safety === "concern" && ["summary", "recovery", "plan", "complete"].includes(stage);

  return <div className="shell">
    <header className="topbar">
      <button type="button" className="brand" onClick={leave}><MoonStar size={19} aria-hidden />RESET MATE</button>
      {stage !== "support" && <button type="button" className="support-link" onClick={openSupport}><HeartHandshake size={16} aria-hidden />도움이 필요해요</button>}
    </header>
    <main>
      {notice && <p className="card muted mb-4" role="status">{notice}</p>}
      {error && !authOpen && !importOpen && <p className="card warning mb-4" role="alert">{error}</p>}
      {concernBanner && <Card className="stack mb-4"><p>지금 혼자 감당하기 어렵다면, 가까운 사람이나 상담 기관에 연락할 수 있어요.</p>
        <Button variant="secondary" onClick={openSupport}>지원 연락처 보기</Button></Card>}

      {stage === "home" && <div className="stack">
        <section className="hero">
          <div className="row between"><p className="hero-date">{clock ? days.format(clock) : "오늘"}</p>
            <Button variant="ghost" aria-label="설정" onClick={() => navigate("settings")}><Settings size={19} aria-hidden /></Button></div>
          <h1>{storedPrefs.nickname ? storedPrefs.nickname + "님, " : ""}{heroGreeting}</h1>
          <p className="muted">회사는 끝났으니까, 이제 당신의 시간.</p>
          <Room />
        </section>
        <Card className="stack">
          <h2>오늘 기분은 어떤가요?</h2>
          <div className="row">{emotions.slice(0, 4).map((emotion) =>
            <Chip key={emotion} aria-pressed={quick === emotion} onClick={() => setQuick(quick === emotion ? undefined : emotion)}>{emotion}</Chip>)}</div>
          <Button disabled={!ready} onClick={() => start(false)}>리셋 시작<ArrowRight size={18} aria-hidden /></Button>
        </Card>
        <Button variant="secondary" disabled={!ready} onClick={() => start(true)}><Wind size={18} aria-hidden />빠른 휴식</Button>
        <Card className="stack"><h2>최근 리셋</h2>
          {recent.length ? <ul className="stack">{recent.map((entry) => <li key={entry.id} className="row between">
            <time className="muted" dateTime={entry.at}>{shortDate.format(new Date(entry.at))}</time>
            <span>{entry.emotions.join(", ") || "리셋 기록"}</span>
          </li>)}</ul> : <p className="muted">아직 저장한 리셋이 없어요.</p>}
        </Card>
        {recent[0] && <Card className="stack"><h2>마지막에 고른 저녁 계획</h2>
          <p>{modeLabels[recent[0].mode]}</p><p className="muted">{recent[0].activities.join(" · ") || "저녁을 비워 두었어요."}</p>
        </Card>}
      </div>}

      {stage === "onboarding" && <div className="stack">
        <h1>내 저녁을 시작해요</h1>
        <p className="muted">나머지 항목은 건너뛰어도 괜찮아요.</p>
        {!account && <label className="check"><input type="checkbox" checked={age} onChange={(event) => {
          setAge(event.target.checked); writeSetting("age-agreed", event.target.checked);
        }} />만 14세 이상이에요</label>}
        {account && !account.ageConfirmed ? <p role="alert">이 계정에서는 가입 시 연령 확인이 필요해요.</p> :
          <PreferenceForm start={storedPrefs} account={Boolean(account)} onboarding pending={pending}
            onSubmit={(next) => {
              setError("");
              void applyPreferences(next).then(() => { writeSetting("onboarded", true); navigate("home"); }).catch((cause) => setError(errorText(cause)));
            }} />}
        <Button variant="ghost" onClick={() => { writeSetting("onboarded", true); leave(); }}>건너뛰고 홈으로</Button>
      </div>}

      {stage === "input" && <ResetInputForm value={input} onChange={setInput} onDriving={() => { cleanRun(); navigate("driving"); }}
        onSubmit={submitInput} retentionEnabled={!account || storedPrefs.sensitiveConsent} />}

      {stage === "driving" && <div className="stack"><h1>운전 중에는 사용하지 말아 주세요</h1>
        <p className="muted">안전한 곳에 정차한 뒤 다시 시작해 주세요.</p><Button onClick={leave}>리셋 종료</Button></div>}

      {stage === "summary" && <div className="stack">
        <p className="step-label">상황 정리</p><h1>마음에 남은 일을 정리해요</h1>
        <p className="muted">AI 분석 없이 진행 중</p>
        {(Object.keys(summaryLabels) as Array<keyof typeof summaryLabels>).map((key) => summary[key] !== undefined && <Card key={key} className="stack">
          <div className="row between"><h2>{summaryLabels[key]}</h2><Button variant="ghost" aria-label={summaryLabels[key] + " 지우기"} onClick={() => setSummary((previous) => ({ ...previous, [key]: undefined }))}>지우기</Button></div>
          <textarea aria-label={summaryLabels[key]} value={summary[key]} maxLength={2000} rows={2} onChange={(event) => setSummary({ ...summary, [key]: event.target.value })} />
        </Card>)}
        <Button onClick={() => navigate("recovery")}>신체 이완으로</Button>
      </div>}

      {stage === "recovery" && <Recovery moving={!quickRecovery && input.location === "commuting"} reduceMotion={storedPrefs.reduceMotion}
        onReduce={(reduceMotion) => preferenceChange({ reduceMotion })} onFinish={(entries) => {
          if (quickRecovery) { setNotice("잠시 쉬어가는 시간을 가졌어요."); leave(); }
          else { setRecovery(entries); navigate("plan"); }
        }} />}

      {stage === "plan" && <PlanEditor input={input} mode={mode} options={options} selfPause={isPaused}
        onMode={setMode} onItems={updateOption} onPause={(pauseToday) => preferenceChange({ pauseToday })} onNext={() => navigate("complete")} />}

      {stage === "complete" && <div className="stack">
        <p className="step-label">리셋 완료</p><h1>이제, 내 시간을 시작해요</h1>
        <Card className="stack"><h2>지금 느끼는 감정 강도</h2>
          <div className="row between"><p className="muted">리셋 전 {input.intensity} / 10</p><output>지금 {after} / 10</output></div>
          <Slider label="지금 감정 강도" min={1} max={10} value={after} onChange={setAfter} />
        </Card>
        <Card className="stack"><h2>{modeLabels[mode]}</h2>
          {nextPlan?.items.length ? <>
            <p>다음 행동 · {nextPlan.items[0].name}</p>
            <ul className="stack">{nextPlan.items.map((item, index) => <li className="row between" key={index}>
              <span>{item.name}</span><span className="muted">{item.isEssential && "필수 · "}{item.durationMinutes}분</span>
            </li>)}</ul>
          </> : <p className="muted">저녁을 비워 두었어요.</p>}
        </Card>
        <fieldset><legend>리셋은 어땠나요?</legend><div className="row">
          {Object.entries(helpfulnessLabels).map(([value, label]) => <Chip key={value} aria-pressed={rating === value}
            onClick={() => setRating(value as Completion["helpfulness"])}>{label}</Chip>)}
        </div></fieldset>
        {(rating === "worse" || (input.emotions.includes("우울해요") && Math.max(input.intensity, after) >= 9)) &&
          <Card className="stack"><h2>연락해서 도움을 받을 수 있어요</h2><Button variant="secondary" onClick={openSupport}>지원 연락처 보기</Button></Card>}
        <Button disabled={pending} onClick={leave}>이제 내 시간 시작하기</Button>
        <Button variant="secondary" disabled={pending || !rating} onClick={() => void saveRecord(true)}>{pending ? "저장 중…" : "기록 저장하기"}</Button>
        {account && input.retention !== "none" && input.eventText.trim() && <Button variant="secondary" disabled={pending || !rating}
          onClick={() => void saveRecord(false)}>글을 제외하고 저장하기</Button>}
        <Button variant="ghost" disabled={pending} onClick={leave}>기록하지 않고 종료하기</Button>
        <Button variant="ghost" disabled={pending} onClick={() => navigate("plan")}>저녁 계획 다시 수정하기</Button>
      </div>}

      {stage === "support" && <Support onExit={leave}
        onContinue={safety === "concern" && returnStage ? () => navigate(returnStage) : undefined} />}

      {stage === "history" && <div className="stack"><h1>기록</h1>
        {recent.length ? recent.map((entry) => <Card key={entry.id} className="stack"><h2>{shortDate.format(new Date(entry.at))}</h2>
          <p>{entry.emotions.join(", ") || "리셋 기록"}</p><p className="muted">{modeLabels[entry.mode]}{entry.activities.length ? " · " + entry.activities.join(", ") : ""}</p>
        </Card>) : <p className="muted">아직 저장한 리셋이 없어요.</p>}</div>}

      {stage === "report" && <div className="stack"><h1>주간 리포트</h1><p className="muted">{isPaused ? "오늘은 나를 평가하지 않기 모드가 켜져 있어요." : "주간 리포트는 준비 중이에요."}</p></div>}

      {stage === "settings" && <div className="stack">
        <h1>설정</h1>
        <Card className="stack"><h2>계정</h2>
          {account ? <>
            <p className="muted">{account.email}</p>
            {account.balance !== null && <p>AI 잔여량 {account.balance}회</p>}
            {importCount > 0 && <Button variant="secondary" onClick={() => setImportOpen(true)}>이 기기의 기록 옮기기</Button>}
            <Button variant="secondary" disabled={pending} onClick={() => void signOut()}>로그아웃</Button>
          </> : configured ? <div className="row">
            <Button variant="secondary" onClick={() => { setError(""); setAuthMode("signin"); setAuthOpen(true); }}>로그인</Button>
            <Button variant="secondary" onClick={() => { setError(""); setAuthMode("signup"); setAuthOpen(true); }}>회원가입</Button>
          </div> : <p className="muted">이 기기에서 게스트로 사용 중이에요.</p>}
        </Card>
        {ready && <PreferenceForm key={account?.id ?? "guest"} day={clock ? seoulDay(clock) : undefined}
          start={{ ...storedPrefs, pauseToday: isPaused }} account={Boolean(account)} onboarding={false} pending={pending}
          onSubmit={(next) => {
            setError(""); setPending(true);
            void applyPreferences(next).then(() => setNotice("설정을 저장했어요.")).catch((cause) => setError(errorText(cause))).finally(() => setPending(false));
          }} />}
        <Card className="stack">
          <Button variant="ghost" onClick={openSupport}>위기 지원 바로가기</Button>
          <Button variant="ghost" onClick={() => setLegal("개인정보처리방침")}>개인정보처리방침</Button>
          <Button variant="ghost" onClick={() => setLegal("이용약관")}>이용약관</Button>
        </Card>
      </div>}
    </main>
    {currentTab && <BottomNav current={currentTab} onChange={navigate} />}
    <Sheet open={authOpen} onOpenChange={(open) => { if (!pending) { setAuthOpen(open); setError(""); } }}
      title={authMode === "signup" ? "회원가입" : "로그인"} description="이메일로 RESET MATE 계정을 사용해요.">
      <form onSubmit={authSubmit} className="stack">
        <label className="field">이메일<input name="email" autoComplete="email" type="email" maxLength={254} required /></label>
        <label className="field">비밀번호<input name="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} type="password" minLength={8} maxLength={72} required /></label>
        {authMode === "signup" && <label className="check"><input type="checkbox" name="age" required />만 14세 이상입니다</label>}
        {error && authOpen && <p className="warning" role="alert">{error}</p>}
        <Button disabled={pending} type="submit">{pending ? "처리 중…" : authMode === "signup" ? "가입하기" : "로그인"}</Button>
      </form>
    </Sheet>
    <Sheet open={importOpen} onOpenChange={(open) => {
      if (!pending) {
        setImportOpen(open); setError("");
        if (!open && account) writeSetting("import-dismissed:" + account.id, true);
      }
    }} title="기기 기록을 계정으로 옮기기" description={`이 기기의 기록 ${importCount}개를 계정으로 옮길까요?`}>
      {error && importOpen && <p className="warning" role="alert">{error}</p>}
      {storedPrefs.sensitiveConsent && <Button onClick={() => void importRecords(true)} disabled={pending || importCount === 0}>글을 포함해 옮기기</Button>}
      <Button variant={storedPrefs.sensitiveConsent ? "secondary" : "primary"}
        onClick={() => void importRecords(false)} disabled={pending || importCount === 0}>{pending ? "옮기는 중…" : "글을 제외하고 옮기기"}</Button>
    </Sheet>
    <Sheet open={Boolean(legal)} onOpenChange={(open) => { if (!open) setLegal(null); }} title={legal ?? "안내"} description="정식 서비스 문구를 준비 중이에요.">
      {/* TODO(legal): 정식 개인정보처리방침과 이용약관을 배치한다. */}
    </Sheet>
  </div>;
}
