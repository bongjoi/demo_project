import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { NextResponse } from "next/server";
import { AnalysisSchema, type ChatMessage } from "@/app/lib/schema";

export const runtime = "nodejs";

// 모델은 환경 변수 OPENAI_MODEL로 지정한다. 없으면 기본값 사용.
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

const SYSTEM_PROMPT = `당신은 카카오톡 채팅방을 분석하는 전문 분석가입니다.
채팅방 "방장"이 커뮤니티를 관리할 수 있도록, 주어진 대화를 분석해 4가지를 한국어로 정리하세요.

- summary: 대화에서 오간 핵심 내용을 방장이 한눈에 파악할 수 있는 요약.
- actionItems: 방장이 후속 조치하면 좋을 구체적인 할 일. 적극적으로 찾아내세요. 예를 들어:
    · 답변되지 않은 질문에 방장이 답하거나 답할 사람을 연결하기
    · 공유된 유용한 자료/링크를 공지나 정리본으로 묶기
    · 반복해서 나온 요청·건의·아이디어를 검토하거나 결정 내리기
    · 새로 들어온 멤버 환영, 의견 충돌·갈등 중재
    · 세미나/이벤트 후속(피드백 수렴, 자료 배포, 다음 일정 공지)
    · 자주 묻는 내용을 FAQ나 고정 공지로 만들기
  각 항목은 방장이 바로 실행할 수 있도록 동사로 시작하는 한 문장으로 구체적으로 쓰세요.
  단, 실제 대화에 근거가 있는 것만 적고 없는 일을 지어내지 마세요. 정말 없으면 빈 배열.
- topics: 대화에서 자주 다뤄진 주요 주제나 키워드.
- openQuestions: 아직 답변되지 않았거나 방장이 풀어야 할 질문/이슈 (없으면 빈 배열).

반드시 한국어로 작성하고, 추측보다는 실제 대화에 근거해 작성하세요.`;

export async function POST(req: Request) {
  let messages: ChatMessage[];
  try {
    const body = await req.json();
    messages = body?.messages;
  } catch {
    return NextResponse.json(
      { error: "잘못된 요청 형식입니다." },
      { status: 400 }
    );
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json(
      { error: "분석할 메시지가 없습니다." },
      { status: 400 }
    );
  }

  // 대화를 "닉네임: 메시지" 줄들로 직렬화 (멀티라인 메시지는 공백으로 합침)
  const serialized = messages
    .map((m) => `${m.user}: ${m.message.replace(/\s*\n\s*/g, " ")}`)
    .join("\n");

  try {
    const client = new OpenAI();
    const completion = await client.beta.chat.completions.parse({
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: serialized },
      ],
      response_format: zodResponseFormat(AnalysisSchema, "analysis"),
    });

    const choice = completion.choices[0].message;
    if (choice.refusal) {
      return NextResponse.json(
        { error: "모델이 분석을 거부했습니다." },
        { status: 500 }
      );
    }
    if (!choice.parsed) {
      return NextResponse.json(
        { error: "분석 결과를 파싱하지 못했습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json(choice.parsed);
  } catch (err) {
    if (err instanceof OpenAI.RateLimitError) {
      return NextResponse.json(
        { error: "요청이 많아 잠시 후 다시 시도해 주세요." },
        { status: 429 }
      );
    }
    if (err instanceof OpenAI.APIError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status ?? 500 }
      );
    }
    return NextResponse.json(
      { error: "분석 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
