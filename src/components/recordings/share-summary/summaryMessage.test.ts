import { describe, expect, it } from "vitest";
import { summaryBody } from "./summaryMessage";

const LINK = "https://app.test/shared/summary/tok";

describe("summaryBody", () => {
  it("sends the link alone, without the summary text", () => {
    const body = summaryBody("link", "## סיכום סודי", LINK);

    expect(body).toContain(LINK);
    expect(body).not.toContain("סיכום סודי");
  });

  it("puts the link under the short or full summary", () => {
    expect(summaryBody("short", "קצר", LINK)).toMatch(/^קצר[\s\S]*tok$/);
    expect(summaryBody("full", "מלא", null)).toBe("מלא");
  });
});
