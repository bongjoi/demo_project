import { describe, it, expect, vi, beforeEach } from "vitest";

// OpenAI SDK를 모킹한다. 생성자가 가벼운 stub이라 OPENAI_API_KEY 없이도 동작한다.
// 단, route.ts의 `instanceof OpenAI.RateLimitError / APIError` 분기가 살아 있어야 하므로
// 두 에러 클래스는 실제 구현을 그대로 정적 프로퍼티로 붙여 둔다.
const parseMock = vi.fn();

vi.mock("openai", async (importActual) => {
  const actual = await importActual<typeof import("openai")>();
  class MockOpenAI {
    beta = { chat: { completions: { parse: parseMock } } };
  }
  Object.assign(MockOpenAI, {
    RateLimitError: actual.default.RateLimitError,
    APIError: actual.default.APIError,
  });
  return { ...actual, default: MockOpenAI };
});

// route.ts는 위 mock이 등록된 뒤 import 되어야 한다.
import { POST } from "./route";
import OpenAI from "openai";

function postReq(body: unknown, rawBody?: string) {
  return new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: rawBody !== undefined ? rawBody : JSON.stringify(body),
  });
}

const VALID_ANALYSIS = {
  summary: "요약",
  actionItems: ["할 일 1"],
  topics: ["주제 1"],
  openQuestions: [],
};

beforeEach(() => {
  parseMock.mockReset();
});

describe("POST /api/analyze", () => {
  it("잘못된 JSON 본문이면 400을 반환한다", async () => {
    const res = await POST(postReq(undefined, "{ not json"));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "잘못된 요청 형식입니다." });
    expect(parseMock).not.toHaveBeenCalled();
  });

  it("messages가 빈 배열이면 400을 반환한다", async () => {
    const res = await POST(postReq({ messages: [] }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "분석할 메시지가 없습니다." });
    expect(parseMock).not.toHaveBeenCalled();
  });

  it("messages가 배열이 아니면 400을 반환한다", async () => {
    const res = await POST(postReq({ messages: "안녕" }));
    expect(res.status).toBe(400);
    expect(parseMock).not.toHaveBeenCalled();
  });

  it("정상 입력이면 parsed 결과를 그대로 200으로 반환한다", async () => {
    parseMock.mockResolvedValue({
      choices: [{ message: { parsed: VALID_ANALYSIS, refusal: null } }],
    });

    const res = await POST(
      postReq({
        messages: [
          { user: "철수", message: "안녕\n하세요" },
          { user: "영희", message: "반가워요" },
        ],
      })
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(VALID_ANALYSIS);

    // "닉네임: 메시지" 직렬화 + 멀티라인 공백 합침이 모델에 전달됐는지 확인
    const arg = parseMock.mock.calls[0][0];
    const userContent = arg.messages.find(
      (m: { role: string }) => m.role === "user"
    ).content;
    expect(userContent).toBe("철수: 안녕 하세요\n영희: 반가워요");
  });

  it("모델이 거부(refusal)하면 500을 반환한다", async () => {
    parseMock.mockResolvedValue({
      choices: [{ message: { refusal: "거부합니다", parsed: null } }],
    });
    const res = await POST(postReq({ messages: [{ user: "철수", message: "안녕" }] }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "모델이 분석을 거부했습니다." });
  });

  it("parsed가 없으면 500을 반환한다", async () => {
    parseMock.mockResolvedValue({
      choices: [{ message: { refusal: null, parsed: null } }],
    });
    const res = await POST(postReq({ messages: [{ user: "철수", message: "안녕" }] }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "분석 결과를 파싱하지 못했습니다." });
  });

  it("RateLimitError가 나면 429를 반환한다", async () => {
    parseMock.mockRejectedValue(
      new OpenAI.RateLimitError(429, undefined, "too many requests", undefined)
    );
    const res = await POST(postReq({ messages: [{ user: "철수", message: "안녕" }] }));
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({
      error: "요청이 많아 잠시 후 다시 시도해 주세요.",
    });
  });

  it("APIError가 나면 해당 status와 메시지를 전달한다", async () => {
    parseMock.mockRejectedValue(
      new OpenAI.APIError(503, undefined, "service unavailable", undefined)
    );
    const res = await POST(postReq({ messages: [{ user: "철수", message: "안녕" }] }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain("service unavailable");
  });

  it("그 밖의 예외는 500으로 처리한다", async () => {
    parseMock.mockRejectedValue(new Error("네트워크 끊김"));
    const res = await POST(postReq({ messages: [{ user: "철수", message: "안녕" }] }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "분석 중 오류가 발생했습니다." });
  });
});
