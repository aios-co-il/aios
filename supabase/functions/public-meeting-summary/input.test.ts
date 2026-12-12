import { assertEquals } from "jsr:@std/assert@1";

import { isShareToken, parseTaskAction } from "./input.ts";

Deno.test("parseTaskAction", async (t) => {
  await t.step("keeps a real due date and drops an impossible one", () => {
    const valid = parseTaskAction({
      action: "add_task",
      title: " לשלוח הצעה ",
      due_date: "2026-12-16",
    });
    const impossible = parseTaskAction({
      action: "add_task",
      title: "x",
      due_date: "2026-02-30",
    });

    assertEquals(valid, {
      action: "add_task",
      title: "לשלוח הצעה",
      owner: null,
      due_date: "2026-12-16",
    });
    assertEquals(
      impossible && "due_date" in impossible ? impossible.due_date : "?",
      null,
    );
  });

  await t.step(
    "refuses a title over 300 characters and unknown actions",
    () => {
      assertEquals(
        parseTaskAction({ action: "add_task", title: "א".repeat(301) }),
        null,
      );
      assertEquals(parseTaskAction({ action: "delete", task_id: "x" }), null);
    },
  );
});

Deno.test("isShareToken accepts only 48 hex characters", () => {
  assertEquals(
    [
      isShareToken("a".repeat(48)),
      isShareToken("A".repeat(48)),
      isShareToken("a".repeat(47)),
    ],
    [true, false, false],
  );
});
