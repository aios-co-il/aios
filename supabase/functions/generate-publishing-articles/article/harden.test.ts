import { assertEquals } from "jsr:@std/assert@1";
import { hardenArticle } from "./harden.ts";
import { FALLBACK_LIST, FALLBACK_TIP } from "./fallbacks.ts";
import { countPhrase } from "./text.ts";

/** A body paragraph long enough to hold the keyword. */
function paragraph(n: number) {
  return `פסקה מספר ${n} שמסבירה את התהליך בפירוט מספיק כדי לעבור את הסף.`;
}

Deno.test("hardenArticle", async (t) => {
  await t.step("adds the missing LIST and TIP, FAQ and infographic", () => {
    const hardened = hardenArticle(
      { title: " כותרת ", content: [paragraph(1), paragraph(2)] },
      "",
    );

    assertEquals(hardened.title, "כותרת");
    assertEquals(hardened.content, [
      paragraph(1),
      paragraph(2),
      FALLBACK_LIST,
      FALLBACK_TIP,
    ]);
    assertEquals((hardened.faq as Array<unknown>).length, 4);
    assertEquals(hardened.infographic, {
      title: "הדברים החשובים בקצרה",
      items: [
        {
          value: "01",
          label: "הגדרת הצורך",
          description: "מבהירים מה רוצים להשיג ומה חשוב במיוחד.",
        },
        {
          value: "02",
          label: "בדיקת אפשרויות",
          description: "משווים גישות, תהליכים ומה כלול בפועל.",
        },
        {
          value: "03",
          label: "החלטה מושכלת",
          description: "בוחרים לפי התאמה, שקיפות ויכולת ליווי.",
        },
      ],
    });
  });

  await t.step("replaces clichés and drops repeated parts", () => {
    const hardened = hardenArticle(
      {
        content: ["במאמר זה   נסביר", "LIST: א | ב", "TIP: טיפ", "כאן נסביר"],
      },
      "",
    );

    assertEquals(hardened.content, ["LIST: א | ב", "TIP: טיפ", "כאן נסביר"]);
  });

  await t.step("writes the keyword exactly once into a body paragraph", () => {
    const keyword = "שיווק דיגיטלי";
    const hardened = hardenArticle(
      {
        content: [
          `## ${keyword}`,
          `${paragraph(1)} ${keyword}`,
          `${paragraph(2)} ${keyword} ו${keyword}`,
          "LIST: א | ב",
          "TIP: טיפ",
        ],
      },
      keyword,
    );
    const content = hardened.content as Array<string>;

    assertEquals(countPhrase(content.join(" "), keyword), 1);
    assertEquals(content[0], "## הנושא");
    assertEquals(
      content[2],
      `${paragraph(2)} הנושא והנושא. כשבוחנים ${keyword}, חשוב להסתכל על התהליך ולא רק על השורה התחתונה.`,
    );
  });
});
