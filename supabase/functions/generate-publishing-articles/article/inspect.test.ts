import { assertEquals } from "jsr:@std/assert@1";
import { inspectArticle } from "./inspect.ts";

const sentence =
  "משפט ארוך שמתאר צעד מעשי בתהליך הבחירה של שירות מקצועי ומתאים";

Deno.test("inspectArticle", async (t) => {
  await t.step("lists the checks an empty article fails", () => {
    const inspected = inspectArticle({}, "");

    assertEquals(inspected.failures, [
      "title_missing",
      "excerpt_missing",
      "content_parts:2",
      "word_count:41",
      "heading_count:0",
    ]);
    assertEquals(inspected.faq.length, 4);
    assertEquals(inspected.infographic.items.length, 3);
  });

  await t.step("passes a complete article with the keyword once", () => {
    const content = [
      ...[1, 2, 3, 4].flatMap((n) => [
        `## חלק ${n}`,
        `${sentence} ${n}. ${sentence.repeat(12)} ${n}`,
      ]),
      "LIST: א | ב",
      "TIP: טיפ",
    ];
    const inspected = inspectArticle(
      { title: "כותרת", excerpt: "תקציר", content },
      "בחירה נכונה",
    );

    assertEquals(inspected.failures, []);
    assertEquals(inspected.title, "כותרת");
  });
});
