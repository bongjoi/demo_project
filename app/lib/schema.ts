import { z } from "zod";

// 분석 결과 4섹션. 클라이언트 타입과 서버 structured output 스키마가 이 정의를 공유한다.
export const AnalysisSchema = z.object({
  summary: z.string().describe("채팅방 전체 대화의 핵심 요약"),
  actionItems: z
    .array(z.string())
    .describe("방장이 후속 조치해야 할 일 목록"),
  topics: z
    .array(z.string())
    .describe("대화에서 자주 등장한 주요 주제/키워드"),
  openQuestions: z
    .array(z.string())
    .describe("답변되지 않았거나 풀어야 할 미해결 질문/이슈"),
});

export type Analysis = z.infer<typeof AnalysisSchema>;

// 클라이언트 → API Route 로 보내는 정제된 메시지 한 건
export type ChatMessage = {
  user: string;
  message: string;
};
