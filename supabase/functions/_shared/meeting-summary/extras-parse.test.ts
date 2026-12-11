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

  await t.step("a due date that is not a real day becomes null", () => {
    const tasks = ["2026-02-30", "2026-13-01", "2028-02-29"].map((due) => ({
      title: "משימה",
      owner: null,
      due_date: due,
      due_text: "מועד",
    }));

    const extras = parseSummaryExtras({ short: "• נקודה", tasks });

    assertEquals(
      extras.tasks.map((task) => task.due_date),
      [null, null, "2028-02-29"],
    );
    assertEquals(extras.tasks[0].due_text, "מועד");
  });

  await t.step("extras without a short summary are an error", () => {
    assertThrows(
      () => parseSummaryExtras({ tasks: [] }),
      Error,
      "no short summary",
    );
  });
});
