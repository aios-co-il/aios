import { describe, expect, it } from "vitest";
import { whatsAppTextToMarkdown } from "./whatsAppTextToMarkdown";

describe("whatsAppTextToMarkdown", () => {
  it("turns bullets into a list and keeps the next heading out of it", () => {
    const text = "*החלטות:*\n• ראשונה\n• שנייה\n*משימות:*\n• שלישית";

    expect(whatsAppTextToMarkdown(text)).toBe(
      "**החלטות:**\n- ראשונה\n- שנייה\n\n**משימות:**\n- שלישית",
    );
  });

  it("leaves Markdown bold, plain text and lone stars as they are", () => {
    const text = "**מודגש** וטקסט\n\n- פריט\n3 * 4 * 5";

    expect(whatsAppTextToMarkdown(text)).toBe(text);
  });
});
