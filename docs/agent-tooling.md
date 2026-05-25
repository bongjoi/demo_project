# 에이전트 작업 효율화 도구

이 프로젝트의 과거 Claude Code 세션 transcript 12개(약 970개 이벤트)를 집계해, 에이전트가
반복적으로 시간을 흘린 지점을 찾고 그 마찰을 줄이는 도구를 저장소에 고정한 기록이다.

## 마찰 분석 (실측)

| 마찰 | 증거 | 근본 원인 |
|------|------|-----------|
| OpenAI 동작·프롬프트를 매번 수작업 검증 | `/tmp/run_sample.mjs`를 **3회** 새로 작성, `curl` 헬스체크 3회, `npm run dev`·`lsof` 반복 | 재사용 가능한 검증 경로가 repo에 없음 |
| 프롬프트 튜닝 루프 | `app/api/analyze/route.ts` **5회 반복 편집** ("액션 아이템 더 적극적으로" 등) | 분석 동작을 라우트를 고쳐 가며 확인 |
| 라우트 회귀 무방비 | `route.ts` 자동 테스트 **0개** (vitest는 `clean.ts`만 커버) | 에러 분기·직렬화 검증을 수동 curl에 의존 |
| 샘플 데이터 부재 | 외부 다운로드 파일(`KakaoTalk_Chat_[...]`)에 의존 | repo에 입력 픽스처가 없음 |

> 임시 스크립트 작성 중 `Cannot find module openai` 같은 경로 에러까지 발생했다 — 매 세션
> 처음부터 다시 만든 탓이다.

## 도입한 도구

### 1. `npm test` — 라우트 단위 테스트 (키 불필요)

`app/api/analyze/route.test.ts`. OpenAI SDK를 `vi.mock`으로 모킹해 **API 키 없이** 라우트 로직을
검증한다. `RateLimitError`/`APIError`는 실제 클래스를 유지하므로 `route.ts`의 `instanceof` 분기가
그대로 동작한다.

커버하는 분기: 잘못된 JSON(400), 빈/비배열 messages(400), 정상 응답(200) 및 `닉네임: 메시지`
직렬화·멀티라인 합침, refusal(500), parsed 누락(500), RateLimitError(429), APIError(status 전달),
기타 예외(500).

```bash
npm test     # clean.test.ts + route.test.ts 일괄 실행
```

### 2. `npm run verify` — 실제 분석 end-to-end 검증

`fixtures/sample-chat.csv`(방장 시나리오 + 노이즈)와 `scripts/verify.mjs`. 클라이언트
(`app/page.tsx`) 경로를 그대로 재현한다: CSV 파싱 → 노이즈 정제 → `/api/analyze` POST →
4섹션 결과를 콘솔에 출력. 프롬프트 품질을 눈으로 확인할 때 쓴다.

```bash
npm run dev        # 한 터미널에서 서버 기동
npm run verify     # 다른 터미널에서 샘플로 실제 분석 1회 실행
```

서버 미기동·키 누락 시 한국어 안내 후 종료한다. 정제 규칙은 `app/lib/clean.ts`와 동일하며
(`.mjs`라 TS를 import할 수 없어 인라인), 그 동작은 `clean.test.ts`가 별도로 보증한다.

## 언제 무엇을 쓰나

- **라우트 로직을 바꿨다** → `npm test` (빠르고 키 불필요, CI 가능)
- **프롬프트·분석 품질을 손봤다** → `npm run verify` (실제 모델 응답 확인)
