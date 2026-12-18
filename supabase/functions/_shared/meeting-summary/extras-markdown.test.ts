import { assertEquals } from "jsr:@std/assert@1";
import {
  buildExtrasFromSummaryMarkdown,
  parseTasksFromMarkdownTable,
} from "./extras-markdown.ts";

Deno.test("parseTasksFromMarkdownTable reads owner and deadline cells", () => {
  const md = `## משימות לביצוע
| משימה | אחראי | דדליין |
| --- | --- | --- |
| לשלוח הצעה | דוד | יום חמישי |
| לבדוק מלאי | לא צוין | לא צוין |`;

  const tasks = parseTasksFromMarkdownTable(md);

  assertEquals(tasks.length, 2);
  assertEquals(tasks[0].title, "לשלוח הצעה");
  assertEquals(tasks[0].owner, "דוד");
  assertEquals(tasks[0].due_text, "יום חמישי");
});

Deno.test(
  "buildExtrasFromSummaryMarkdown uses the executive summary for short",
  () => {
    const md = `## תקציר מנהלים
• נקודה אחת
• נקודה שנייה

## משימות לביצוע
| משימה | אחראי | דדליין |
| --- | --- | --- |
| להתקשר | יוסי | לא צוין |`;

    const extras = buildExtrasFromSummaryMarkdown(md);

    assertEquals(extras?.tasks.length, 1);
    assertEquals(extras?.short.includes("נקודה אחת"), true);
  },
);
