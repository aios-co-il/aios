import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { parseSummaryExtras } from "./extras-parse.ts";

Deno.test("parseSummaryExtras", async (t) => {
  await t.step("keeps valid tasks and only ISO due dates", () => {
    const extras = parseSummaryExtras({
      short: "  • נקודה  ",
      tasks: [
        {
          title: "לשלוח הצעה",
          owner: "דני",
          due_date: "2026-12-16",
          due_text: "יום רביעי",
        },
        {
          title: "לבדוק מלאי",
          owner: null,
          due_date: "השבוע",
          due_text: "השבוע",
        },
        { title: "  ", owner: "רוני", due_date: null, due_text: null },
        "not a task",
      ],
    });

    assertEquals(extras.short, "• נקודה");
    assertEquals(extras.tasks, [
      {
        title: "לשלוח הצעה",
        owner: "דני",
        due_date: "2026-12-16",
        due_text: "יום רביעי",
      },
      { title: "לבדוק מלאי", owner: null, due_date: null, due_text: "השבוע" },
    ]);
  });

  await t.step("extras without a short summary are an error", () => {
    assertThrows(
      () => parseSummaryExtras({ tasks: [] }),
      Error,
      "no short summary",
    );
  });
});
