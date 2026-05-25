# CLAUDE.md — API 라우트

`app/api/` 하위 서버 코드 지침. 루트 `CLAUDE.md`를 함께 참고한다.

## 환경 변수

`.env`에 설정 (`.env.example` 참고):
- `OPENAI_API_KEY` — **서버 전용. `NEXT_PUBLIC_` 접두사 절대 금지.** OpenAI 클라이언트는 `new OpenAI()`로 생성되어 이 변수를 암묵적으로 읽는다.
- `OPENAI_MODEL` — 미지정 시 `gpt-4o-mini`.

## `analyze/route.ts`

`runtime = "nodejs"`. 클라이언트가 보낸 정제된 메시지 배열만 받아 OpenAI에 넘긴다 (CSV 파싱·정제는 클라이언트 책임).

흐름:
1. `{ messages }` 본문을 받아 `닉네임: 메시지` 줄들로 직렬화 (멀티라인은 공백으로 합침).
2. `SYSTEM_PROMPT`와 함께 `client.beta.chat.completions.parse`(Structured Output) 호출.
3. 파싱된 결과를 그대로 JSON 응답.

## 알아둘 점

- 응답 구조는 `app/lib/schema.ts`의 `AnalysisSchema`(zod)가 **단일 진실 공급원**. `zodResponseFormat(AnalysisSchema, ...)`로 Structured Output을 강제하며, 같은 스키마를 클라이언트가 `Analysis` 타입으로 공유한다. 결과 구조를 바꾸려면 스키마만 고치면 양쪽에 반영된다.
- 에러는 각각 사용자용 한국어 메시지로 분기 처리한다: 잘못된 본문/빈 메시지(400), `refusal`·`parsed` 누락(500), `RateLimitError`(429), `APIError`(원래 status). 새 분기를 추가할 때 이 패턴을 따른다.
- `SYSTEM_PROMPT`는 라우트 파일에 인라인 상수로 있다. **분석 동작(요약/액션 아이템 추출 기준 등)을 바꾸려면 이 프롬프트를 수정**한다.
