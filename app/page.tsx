"use client";

import { useState } from "react";
import Papa from "papaparse";
import type { Analysis, ChatMessage } from "@/app/lib/schema";

// 토큰 한계 대비 최근 N개만 분석 (가장 단순한 휴리스틱)
const MAX_MESSAGES = 1500;

// 카카오톡 CSV 한 행
type Row = { Date?: string; User?: string; Message?: string };

const SYSTEM_PATTERNS = /(들어왔습니다|나갔습니다|내보냈습니다)/;
const PLACEHOLDERS = new Set([
  "사진",
  "동영상",
  "이모티콘",
  "음성메시지",
  "삭제된 메시지입니다.",
]);
const URL_ONLY = /^https?:\/\/\S+$/;

// 노이즈(시스템 메시지/플레이스홀더/URL-only/빈 메시지)를 걸러 정제한다.
function cleanMessages(rows: Row[]): ChatMessage[] {
  const result: ChatMessage[] = [];
  for (const row of rows) {
    const user = (row.User ?? "").trim();
    const message = (row.Message ?? "").trim();
    if (!user || !message) continue;
    if (SYSTEM_PATTERNS.test(message)) continue;
    if (PLACEHOLDERS.has(message)) continue;
    if (URL_ONLY.test(message)) continue;
    result.push({ user, message });
  }
  return result;
}

type Status = "idle" | "loading" | "done" | "error";

export default function Home() {
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<Analysis | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function reset() {
    setStatus("idle");
    setResult(null);
    setWarning(null);
    setErrorMsg(null);
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setStatus("loading");
    setResult(null);
    setWarning(null);
    setErrorMsg(null);

    Papa.parse<Row>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        let messages = cleanMessages(results.data);

        if (messages.length === 0) {
          setErrorMsg("분석할 수 있는 메시지를 찾지 못했습니다. CSV 형식을 확인해 주세요.");
          setStatus("error");
          return;
        }

        if (messages.length > MAX_MESSAGES) {
          messages = messages.slice(-MAX_MESSAGES);
          setWarning(
            `메시지가 많아 가장 최근 ${MAX_MESSAGES.toLocaleString()}개만 분석했습니다.`
          );
        }

        try {
          const res = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages }),
          });
          const data = await res.json();
          if (!res.ok) {
            setErrorMsg(data.error ?? "분석에 실패했습니다.");
            setStatus("error");
            return;
          }
          setResult(data as Analysis);
          setStatus("done");
        } catch {
          setErrorMsg("서버에 연결하지 못했습니다.");
          setStatus("error");
        }
      },
      error: () => {
        setErrorMsg("CSV 파일을 읽지 못했습니다.");
        setStatus("error");
      },
    });
  }

  return (
    <main className="container">
      <h1>채팅방 분석기</h1>
      <p className="subtitle">
        카카오톡 채팅 CSV를 올리면 요약·액션 아이템·주요 주제·미해결 질문을 정리해 드립니다.
      </p>

      <div className="uploader">
        <div>분석할 카카오톡 채팅 CSV 파일을 선택하세요.</div>
        <input
          type="file"
          accept=".csv"
          onChange={handleFile}
          disabled={status === "loading"}
        />
      </div>

      {warning && <div className="banner warning">{warning}</div>}

      {status === "loading" && <div className="loading">분석 중입니다… 잠시만 기다려 주세요.</div>}

      {status === "error" && (
        <>
          <div className="banner error">{errorMsg}</div>
          <button onClick={reset}>다시 시도</button>
        </>
      )}

      {status === "done" && result && (
        <>
          <Section title="📋 전체 대화 요약">
            <p>{result.summary}</p>
          </Section>
          <Section title="✅ 액션 아이템">
            <List items={result.actionItems} />
          </Section>
          <Section title="🏷️ 주요 주제 / 키워드">
            <List items={result.topics} />
          </Section>
          <Section title="❓ 미해결 질문 / 이슈">
            <List items={result.openQuestions} />
          </Section>
          <button onClick={reset}>다른 파일 분석하기</button>
        </>
      )}
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function List({ items }: { items: string[] }) {
  if (!items || items.length === 0) {
    return <p className="empty">해당 항목 없음</p>;
  }
  return (
    <ul>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}
