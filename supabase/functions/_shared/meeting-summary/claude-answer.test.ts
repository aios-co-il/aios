import { assertEquals } from "jsr:@std/assert@1";
import { EXTRAS_MARKER, splitClaudeSummaryAnswer } from "./claude-answer.ts";

Deno.test(
  "an answer with extras gives the summary, the short version and the tasks",
  () => {
    const answer = `# סיכום\nתוכן\n${EXTRAS_MARKER}\n\`\`\`json\n${JSON.stringify(
      {
        short: "• נקודה",
        tasks: [
          { title: "לשלוח הצעה", owner: "דנה", due_date: null, due_text: null },
        ],
      },
    )}\n\`\`\``;
    const { summary, extras } = splitClaudeSummaryAnswer(answer);
    assertEquals(summary, "# סיכום\nתוכן");
    assertEquals(extras?.short, "• נקודה");
    assertEquals(extras?.tasks.length, 1);
  },
);

Deno.test(
  "an answer without extras, or with broken extras, keeps the summary",
  () => {
    assertEquals(splitClaudeSummaryAnswer("סיכום").extras, null);
    const broken = splitClaudeSummaryAnswer(
      `סיכום\n${EXTRAS_MARKER}\n{not json`,
    );
    assertEquals(broken, { summary: "סיכום", extras: null });
  },
);
