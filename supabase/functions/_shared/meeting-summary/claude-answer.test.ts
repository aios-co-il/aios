import { assertEquals } from "jsr:@std/assert@1";
import { EXTRAS_MARKER, splitClaudeSummaryAnswer } from "./claude-answer.ts";

const VALID_EXTRAS = JSON.stringify({
  short: "• נקודה",
  tasks: [
    { title: "לשלוח הצעה", owner: "דנה", due_date: null, due_text: null },
  ],
});

Deno.test(
  "an answer with extras gives the summary, the short version and the tasks",
  () => {
    const answer = `# סיכום\nתוכן\n${EXTRAS_MARKER}\n\`\`\`json\n${VALID_EXTRAS}\n\`\`\``;
    const { summary, extras } = splitClaudeSummaryAnswer(answer);
    assertEquals(summary, "# סיכום\nתוכן");
    assertEquals(extras?.short, "• נקודה");
    assertEquals(extras?.tasks.length, 1);
  },
);

Deno.test(
  "split uses the last valid extras block when several markers appear",
  () => {
    const answer = `# סיכום\nלפני\n${EXTRAS_MARKER}\n{broken}\nאמצע\n${EXTRAS_MARKER}\n${VALID_EXTRAS}`;
    const { summary, extras } = splitClaudeSummaryAnswer(answer);
    assertEquals(summary, `# סיכום\nלפני\n${EXTRAS_MARKER}\n{broken}\nאמצע`);
    assertEquals(extras?.tasks[0].title, "לשלוח הצעה");
  },
);

Deno.test(
  "a marker only in the body without valid JSON keeps the full answer",
  () => {
    const answer = `## נושא\nהזכירו ${EXTRAS_MARKER} בדיון אבל לא סיימו`;
    const split = splitClaudeSummaryAnswer(answer);
    assertEquals(split.summary, answer);
    assertEquals(split.extras, null);
  },
);

Deno.test(
  "an answer that starts with the marker keeps the full text when summary would be empty",
  () => {
    const answer = `${EXTRAS_MARKER}\n${VALID_EXTRAS}`;
    const split = splitClaudeSummaryAnswer(answer);
    assertEquals(split.summary, answer);
    assertEquals(split.extras, null);
  },
);

Deno.test(
  "an answer without extras, or with broken trailing extras, keeps the summary",
  () => {
    assertEquals(splitClaudeSummaryAnswer("סיכום").extras, null);
    const broken = splitClaudeSummaryAnswer(
      `סיכום\n${EXTRAS_MARKER}\n{not json`,
    );
    assertEquals(broken, { summary: "סיכום", extras: null });
  },
);
