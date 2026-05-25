// 샘플 카카오톡 CSV로 /api/analyze 를 실제 OpenAI 호출까지 end-to-end 검증한다.
// 사용법: 별도 터미널에서 `npm run dev` 실행 후 → `npm run verify`
//
// 클라이언트(app/page.tsx) 경로를 그대로 재현한다: CSV 파싱 → 노이즈 정제 → POST.
// 정제 로직은 app/lib/clean.ts 와 동일하며(.mjs라 TS import 불가), 그 동작은
// clean.test.ts 가 별도로 보증한다.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import Papa from "papaparse";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.resolve(__dirname, "../fixtures/sample-chat.csv");
const ENDPOINT = "http://localhost:3000/api/analyze";

// --- app/lib/clean.ts 와 동일한 정제 규칙 ---
const SYSTEM_PATTERNS = /(들어왔습니다|나갔습니다|내보냈습니다)/;
const PLACEHOLDERS = new Set([
  "사진",
  "동영상",
  "이모티콘",
  "음성메시지",
  "삭제된 메시지입니다.",
]);
const URL_ONLY = /^https?:\/\/\S+$/;

function cleanMessages(rows) {
  const result = [];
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

function printSection(title, body) {
  console.log(`\n${title}`);
  if (Array.isArray(body)) {
    if (body.length === 0) {
      console.log("  (없음)");
    } else {
      for (const item of body) console.log(`  - ${item}`);
    }
  } else {
    console.log(`  ${body}`);
  }
}

async function main() {
  const csv = readFileSync(FIXTURE, "utf8");
  const { data } = Papa.parse(csv, { header: true, skipEmptyLines: true });
  const messages = cleanMessages(data);

  console.log(`📄 ${path.basename(FIXTURE)}: 원본 ${data.length}행 → 정제 후 ${messages.length}개 메시지`);

  if (messages.length === 0) {
    console.error("정제 후 메시지가 없습니다. 픽스처를 확인하세요.");
    process.exit(1);
  }

  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });
  } catch {
    console.error(
      `\n❌ ${ENDPOINT} 에 연결하지 못했습니다.\n   먼저 다른 터미널에서 \`npm run dev\` 를 실행하세요.`
    );
    process.exit(1);
  }

  const result = await res.json();

  if (!res.ok) {
    console.error(`\n❌ API 오류 (status ${res.status}): ${result.error ?? "알 수 없는 오류"}`);
    if (res.status === 401) {
      console.error("   .env 의 OPENAI_API_KEY 가 올바른지 확인하세요.");
    }
    process.exit(1);
  }

  // 응답이 AnalysisSchema(4섹션) 형태인지 점검
  const keys = ["summary", "actionItems", "topics", "openQuestions"];
  const missing = keys.filter((k) => !(k in result));
  if (missing.length > 0) {
    console.error(`\n❌ 응답에 누락된 필드: ${missing.join(", ")}`);
    console.error(JSON.stringify(result, null, 2));
    process.exit(1);
  }

  console.log("\n✅ 분석 성공 — 4섹션 응답 확인");
  printSection("📋 요약", result.summary);
  printSection("✅ 액션 아이템", result.actionItems);
  printSection("🏷️  주요 주제", result.topics);
  printSection("❓ 미해결 질문", result.openQuestions);
}

main();
