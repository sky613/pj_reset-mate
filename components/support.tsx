"use client";
import { useState } from "react";
import { Copy, Phone } from "lucide-react";
import { contactMessage, supportContacts } from "@/content/crisis";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function Support({ onContinue, onExit }: { onContinue?: () => void; onExit: () => void }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(contactMessage);
      setMessage("문장을 복사했어요.");
    } catch { setMessage("문장을 길게 눌러 복사해 주세요."); }
  }

  return <div className="stack">
    <h1>지금 도움을 받을 수 있어요</h1>
    <p className="muted">위험하거나 다친 사람이 있다면 긴급 전화로 도움을 요청해 주세요. 연락할 수 있는 가까운 사람이 있다면 지금 함께 있어 달라고 부탁해도 괜찮아요.</p>
    <div className="support-list">
      {supportContacts.map(({ href, label, number }) => <a className="button button-secondary" key={number} href={href}>
        <span className="row"><Phone size={17} aria-hidden />{label}</span><strong>{number}</strong>
      </a>)}
    </div>
    <Card className="stack">
      <h2>가까운 사람에게 연락하기</h2>
      <p>“{contactMessage}”</p>
      <Button variant="secondary" onClick={copy}><Copy size={16} aria-hidden />문장 복사</Button>
      <p role="status" className="muted">{message}</p>
    </Card>
    <p className="muted">이 앱은 의료기관이나 전문 상담을 대신하지 않아요.</p>
    {onContinue && <Button onClick={onContinue}>괜찮아요, 계속할게요</Button>}
    <Button variant="ghost" onClick={onExit}>홈으로 가기</Button>
  </div>;
}
