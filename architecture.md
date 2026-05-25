# 아키텍처

카카오톡 채팅 CSV를 업로드하면 OpenAI로 분석해 요약·액션 아이템·주요 주제·미해결 질문 4섹션을 반환하는 Next.js 15 (App Router) MVP. 채팅방 "방장"의 커뮤니티 관리를 돕는 것이 목적이다.

## 데이터 흐름

CSV는 클라이언트에서 파싱·정제되고, API 라우트는 정제된 메시지 배열만 받아 OpenAI에 넘긴다.

1. **`app/page.tsx`** (클라이언트) — PapaParse로 CSV 파싱(`header: true`, 기대 컬럼: `Date`, `User`, `Message`) → `cleanMessages()`로 노이즈 제거 → 최근 `MAX_MESSAGES`(1500)개로 슬라이스 → `{ messages }` 형태로 `POST /api/analyze` → 결과를 4섹션으로 렌더링.
2. **`app/api/analyze/route.ts`** (서버) — 메시지를 받아 OpenAI Structured Output으로 분석. 세부는 [`app/api/CLAUDE.md`](app/api/CLAUDE.md) 참고.
3. **`app/lib/schema.ts`** — 서버·클라이언트가 공유하는 타입/스키마 정의.

## 핵심 설계 결정

- **`AnalysisSchema`(zod)가 단일 진실 공급원.** 서버의 `zodResponseFormat`(Structured Output 강제)과 클라이언트의 `Analysis` 타입이 이 한 정의를 공유한다. 분석 결과 구조를 바꾸려면 `app/lib/schema.ts`만 고치면 양쪽에 반영된다.
- **노이즈 필터링은 `page.tsx`의 `cleanMessages`에 집중**되어 있다. 시스템 메시지(`들어왔습니다`/`나갔습니다`/`내보냈습니다`), 플레이스홀더(`사진`, `동영상`, `이모티콘`, `음성메시지`, `삭제된 메시지입니다.`), URL-only, 빈 메시지를 제거한다. 새 CSV 포맷 변형을 지원하려면 여기를 본다.
- **CSV 파싱·정제를 클라이언트가 전담**한다. 서버로는 이미 정제된 메시지 배열만 전송된다.
- **토큰 한계 대응은 단순 슬라이스 휴리스틱**(최근 N개)뿐이다.
