import { assertEquals } from "jsr:@std/assert@1";
import { EXTRAS_MARKER } from "./claude-answer.ts";
import { applyInlineExtrasSplit } from "./persist-reply.ts";

Deno.test(
  "applyInlineExtrasSplit strips inline extras marker from agent reply",
  () => {
    const body = `# סיכום פגישה
תוכן

${EXTRAS_MARKER}
{"short":"• קצר","tasks":[{"title":"מעקב","owner":"דוד","due_date":null,"due_text":null}]}`;

    const { summaryMd, resolvedExtras } = applyInlineExtrasSplit(body);
    assertEquals(
      summaryMd,
      `# סיכום פגישה
תוכן`,
    );
    assertEquals(resolvedExtras?.short, "• קצר");
    assertEquals(resolvedExtras?.tasks[0]?.title, "מעקב");
  },
);

Deno.test(
  "applyInlineExtrasSplit keeps explicit extras and full summary text",
  () => {
    const extras = {
      short: "• מפורש",
      tasks: [{ title: "x", owner: null, due_date: null, due_text: null }],
    };
    const summary = `# סיכום\n${EXTRAS_MARKER}\nignored`;

    const { summaryMd, resolvedExtras } = applyInlineExtrasSplit(
      summary,
      extras,
    );
    assertEquals(summaryMd, summary);
    assertEquals(resolvedExtras, extras);
  },
);
