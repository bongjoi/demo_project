import type { ChatMessage } from "@/app/lib/schema";

// 카카오톡 CSV 한 행
export type Row = { Date?: string; User?: string; Message?: string };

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
export function cleanMessages(rows: Row[]): ChatMessage[] {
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
