# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 개요

카카오톡 채팅 CSV를 업로드하면 OpenAI로 분석해 요약·액션 아이템·주요 주제·미해결 질문 4섹션을 반환하는 Next.js 15 (App Router) MVP. 채팅방 "방장"의 커뮤니티 관리를 돕는 것이 목적이다.

## 명령어

```bash
npm run dev      # 개발 서버 (http://localhost:3000)
npm run build    # 프로덕션 빌드 (타입체크 포함)
npm run start    # 빌드 결과 실행
npm test         # vitest — clean.ts 정제 로직 + analyze 라우트 단위 테스트 (키 불필요)
npm run verify   # 샘플 CSV로 /api/analyze 실제 분석 1회 (사전에 npm run dev 필요)
```

린트 설정은 없다. 로직 검증은 `npm test`, 프롬프트·분석 품질 확인은 `npm run verify`로 한다.

## 참고 문서

- **[`architecture.md`](architecture.md)** — 시스템 구성, 데이터 흐름, 핵심 설계 결정. 코드 구조를 파악하려면 먼저 본다.
- **[`app/api/CLAUDE.md`](app/api/CLAUDE.md)** — API 라우트·OpenAI 연동 지침 (환경 변수 `OPENAI_API_KEY`/`OPENAI_MODEL`, 프롬프트, 에러 분기 등). 서버 작업 시 참고한다.
- **[`docs/agent-tooling.md`](docs/agent-tooling.md)** — 검증 도구(`npm test`/`npm run verify`)의 배경과 사용법. 분석 동작을 바꾸기 전에 본다.
