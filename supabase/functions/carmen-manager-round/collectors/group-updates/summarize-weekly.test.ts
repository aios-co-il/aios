import { assertEquals } from "jsr:@std/assert@1";
import type { CardEntry } from "./card-entries.ts";
import { entry, window } from "./group-fixtures.ts";
import { digestWindows } from "./summarize.ts";
import { ports, run } from "./summarize-fixtures.ts";

/** A weekly update a person wrote on the card. */
function weeklyEntry(at: string) {
  return entry(at, "סיכום השבוע", "human", null, "weekly_update");
}

Deno.test("a weekly report against the card", async (t) => {
  await t.step(
    "a weekly update is news unless a person put it on the card",
    async () => {
      const weekly = JSON.stringify({
        material: true,
        update_text: "עדכון שבועי: 26 פניות",
        items: [{ type: "weekly_update", text: "עדכון שבועי: 26 פניות" }],
      });
      const cases: Array<[Array<CardEntry>, boolean]> = [
        [[], true],
        [[weeklyEntry("2026-10-31T09:00:00Z")], false],
        [[weeklyEntry("2026-10-25T09:00:00Z")], true],
      ];
      for (const [entries, expected] of cases) {
        const { digests } = await digestWindows(
          [window([{ text: "סיכום השבוע: 26 פניות" }])],
          entries,
          ports(weekly).ports,
          run(),
        );
        assertEquals(digests[0].digest.material, expected);
      }
    },
  );

  await t.step("last week's entry never hides this week's report", async () => {
    const weekly = JSON.stringify({
      material: true,
      update_text: "עדכון שבועי: 26 פניות",
      items: [{ type: "weekly_update", text: "עדכון שבועי: 26 פניות" }],
    });
    // Waited for days: opened a day after the entry, the report came last.
    const waited = window([
      { text: "מתי עולה הקמפיין?", at: "2026-10-26T09:00:00Z" },
      { text: "סיכום השבוע: 26 פניות", at: "2026-11-01T10:00:00Z" },
    ]);
    const { digests } = await digestWindows(
      [waited],
      [weeklyEntry("2026-10-25T09:00:00Z")],
      ports(weekly).ports,
      run(),
    );
    assertEquals(digests[0].digest.material, true);
  });

  await t.step("a report is compared at its own time", async () => {
    // The campaigner wrote the week, sent it, and the talk went on for days.
    const talkedOn = window([
      { text: "סיכום השבוע: 26 פניות", at: "2026-10-26T09:00:00Z" },
      { text: "תודה, נראה טוב", at: "2026-10-31T10:00:00Z" },
    ]);
    // Named by its line, else (none, not shown, or other words) the last message.
    const cases: Array<[number | undefined, boolean]> = [
      [1, false],
      [undefined, true],
      [9, true],
      [2, true],
    ];
    for (const [line, expected] of cases) {
      const weekly = JSON.stringify({
        material: true,
        update_text: "עדכון שבועי: 26 פניות",
        items: [{ type: "weekly_update", text: "26 פניות", line }],
      });
      const { digests } = await digestWindows(
        [talkedOn],
        [weeklyEntry("2026-10-25T09:00:00Z")],
        ports(weekly).ports,
        run(),
      );
      assertEquals(digests[0].digest.material, expected, String(line));
    }
  });

  await t.step("a wrong line never hides a new report", async () => {
    const mixed = window([
      { text: "מתי עולה הקמפיין?", at: "2026-10-26T12:00:00Z" },
      { text: "סיכום השבוע: 26 פניות", at: "2026-10-30T09:00:00Z" },
    ]);
    const weekly = JSON.stringify({
      material: true,
      update_text: "עדכון שבועי: 26 פניות",
      items: [{ type: "weekly_update", text: "26 פניות", line: 1 }],
    });
    const { digests } = await digestWindows(
      [mixed],
      [weeklyEntry("2026-10-26T10:00:00Z")],
      ports(weekly).ports,
      run(),
    );
    assertEquals(digests[0].digest.material, true);
  });
});
