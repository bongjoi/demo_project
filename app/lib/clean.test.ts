import { describe, it, expect } from "vitest";
import { cleanMessages, type Row } from "@/app/lib/clean";

describe("cleanMessages", () => {
  it("정상 메시지를 통과시키고 입력 순서를 보존한다", () => {
    const rows: Row[] = [
      { User: "철수", Message: "안녕하세요" },
      { User: "영희", Message: "반갑습니다" },
    ];
    expect(cleanMessages(rows)).toEqual([
      { user: "철수", message: "안녕하세요" },
      { user: "영희", message: "반갑습니다" },
    ]);
  });

  it("User/Message의 앞뒤 공백을 trim 한다", () => {
    const rows: Row[] = [{ User: "  철수  ", Message: "  안녕  " }];
    expect(cleanMessages(rows)).toEqual([{ user: "철수", message: "안녕" }]);
  });

  it("trim 후 빈 user 또는 빈 message 행을 제거한다", () => {
    const rows: Row[] = [
      { User: "   ", Message: "내용 있음" },
      { User: "철수", Message: "   " },
      { User: "철수", Message: "정상" },
    ];
    expect(cleanMessages(rows)).toEqual([{ user: "철수", message: "정상" }]);
  });

  it("undefined User/Message도 안전하게 제거한다", () => {
    const rows: Row[] = [
      { Message: "유저 없음" },
      { User: "철수" },
      {},
      { User: "영희", Message: "정상" },
    ];
    expect(cleanMessages(rows)).toEqual([{ user: "영희", message: "정상" }]);
  });

  it("시스템 메시지(들어왔습니다/나갔습니다/내보냈습니다)를 제거한다", () => {
    const rows: Row[] = [
      { User: "철수", Message: "철수님이 들어왔습니다." },
      { User: "영희", Message: "영희님이 나갔습니다." },
      { User: "방장", Message: "민수님을 내보냈습니다." },
      { User: "철수", Message: "일반 대화" },
    ];
    expect(cleanMessages(rows)).toEqual([
      { user: "철수", message: "일반 대화" },
    ]);
  });

  it("플레이스홀더 정확 일치 행을 제거한다", () => {
    const rows: Row[] = [
      { User: "철수", Message: "사진" },
      { User: "철수", Message: "동영상" },
      { User: "철수", Message: "이모티콘" },
      { User: "철수", Message: "음성메시지" },
      { User: "철수", Message: "삭제된 메시지입니다." },
      { User: "철수", Message: "사진 잘 봤어요" },
    ];
    expect(cleanMessages(rows)).toEqual([
      { user: "철수", message: "사진 잘 봤어요" },
    ]);
  });

  it("URL-only 메시지는 제거하되, URL을 포함한 문장은 통과시킨다", () => {
    const rows: Row[] = [
      { User: "철수", Message: "https://example.com" },
      { User: "영희", Message: "이거 봐 https://example.com 좋더라" },
    ];
    expect(cleanMessages(rows)).toEqual([
      { user: "영희", message: "이거 봐 https://example.com 좋더라" },
    ]);
  });
});
