import { assert, assertEquals } from "jsr:@std/assert@1";
import { parkedAlert } from "./alert.ts";
import type { ProjectRoute } from "./route.ts";

const route = { label: "CTO" } as ProjectRoute;

Deno.test("parkedAlert", async (t) => {
  await t.step("says what was parked and how it gets through", () => {
    const lines = parkedAlert({ route, content: " תבדוק את ה-PR " }).split(
      "\n",
    );

    assertEquals(lines.length, 3);
    assert(lines[0].startsWith("שים לב: הודעה ל-CTO לא הגיעה עדיין"));
    assertEquals(lines[1], 'ההודעה: "תבדוק את ה-PR"');
    assert(lines[2].includes("תישלח ברגע שהחיבור לפרויקט יחזור"));
    assert(!lines.join("\n").includes("התחלף"));
  });

  await t.step("quotes a long message in part", () => {
    const alert = parkedAlert({ route, content: "א".repeat(500) });

    assert(alert.includes(`"${"א".repeat(200)}…"`));
  });
});
