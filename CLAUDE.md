# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 개요

카카오톡 채팅 CSV를 업로드하면 OpenAI로 분석해 요약·액션 아이템·주요 주제·미해결 질문 4섹션을 반환하는 Next.js 15 (App Router) MVP. 채팅방 "방장"의 커뮤니티 관리를 돕는 것이 목적이다.

## 명령어

```bash
npm run dev      # 개발 서버 (http://localhost:3000)
npm run build    # 프로덕션 빌드
npm run start    # 빌드 결과 실행
```

테스트·린트 설정은 없다. 검증은 `npm run build`(타입체크 포함)와 실제 업로드로 한다.

## 참고 문서

- **[`architecture.md`](architecture.md)** — 시스템 구성, 데이터 흐름, 핵심 설계 결정. 코드 구조를 파악하려면 먼저 본다.
- **[`app/api/CLAUDE.md`](app/api/CLAUDE.md)** — API 라우트·OpenAI 연동 지침 (환경 변수 `OPENAI_API_KEY`/`OPENAI_MODEL`, 프롬프트, 에러 분기 등). 서버 작업 시 참고한다.
