import { BookOpen, ChartNoAxesColumn, House, Settings } from "lucide-react";

const tabs = [
  { id: "home", label: "홈", icon: House },
  { id: "history", label: "기록", icon: BookOpen },
  { id: "report", label: "리포트", icon: ChartNoAxesColumn },
  { id: "settings", label: "설정", icon: Settings },
] as const;
export type Tab = typeof tabs[number]["id"];

export function BottomNav({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  return <nav className="bottom-nav" aria-label="하단 메뉴">
    {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => onChange(id)}
      aria-current={current === id ? "page" : undefined}><Icon size={19} aria-hidden />{label}</button>)}
  </nav>;
}
