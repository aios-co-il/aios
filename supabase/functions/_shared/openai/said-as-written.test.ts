import { assertEquals } from "jsr:@std/assert@1";

import { saidAsWritten } from "./said-as-written.ts";

Deno.test("saidAsWritten", async (t) => {
  await t.step("accepts nikud, punctuation and digits that differ", () => {
    assertEquals(
      saidAsWritten(
        "דָּוִד, נכנסו 3 לידים חדשים היום!",
        "דוד נכנסו 3 לידים חדשים היום",
      ),
      true,
    );
  });

  await t.step("refuses an answer in place of a reading", () => {
    assertEquals(
      saidAsWritten("כמה לידים נכנסו היום?", "אין לי גישה לנתונים"),
      false,
    );
  });

  await t.step("refuses a reading that dropped the second sentence", () => {
    assertEquals(
      saidAsWritten(
        "הפגישה נקבעה למחר בעשר. צריך להביא חוזה חתום.",
        "הפגישה נקבעה למחר בעשר.",
      ),
      false,
    );
  });

  await t.step("accepts a text with no letters to compare", () => {
    assertEquals(saidAsWritten("100", "מאה"), true);
  });
});
