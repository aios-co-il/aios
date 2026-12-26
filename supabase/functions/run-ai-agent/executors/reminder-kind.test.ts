import { assertEquals } from "jsr:@std/assert@1";
import { reminderKind } from "./reminder-kind.ts";

Deno.test("reminderKind", async (t) => {
  await t.step("a plain reminder is sent as is", () => {
    assertEquals(reminderKind("תזכורת", "להתקשר לרונית מחר", []), "plain");
    assertEquals(reminderKind("reminder", "Call", []), "plain");
  });

  await t.step("a condition or a record id makes it agent work", () => {
    assertEquals(
      reminderKind("תזכורת", "אם המשימה עדיין פתוחה, להזכיר לדני", []),
      "agent_work",
    );
    assertEquals(
      reminderKind(
        "תזכורת לשאנאיה",
        "לבדוק משימה 9c3a0695-20fc-435b-abc9-5990a801ea7d ולהזכיר",
        [],
      ),
      "agent_work",
    );
  });

  await t.step("the reminder skill marks a plain reminder on purpose", () => {
    assertEquals(
      reminderKind("x", "אם היא עדיין פתוחה", ["reminder"]),
      "plain",
    );
  });

  await t.step("a task with no reminder wording is neither", () => {
    assertEquals(reminderKind("דוח שבועי", "להכין דוח", []), "none");
  });
});
