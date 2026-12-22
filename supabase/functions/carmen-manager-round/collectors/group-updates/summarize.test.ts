import { assertEquals } from "jsr:@std/assert@1";
import { RoundBudget } from "../../budget.ts";
import { entry, window } from "./group-fixtures.ts";
import type { AskModel } from "./ask-model.ts";
import type { CardEntry } from "./card-entries.ts";
import { digestWindows } from "./summarize.ts";

const now = new Date("2026-11-01T17:30:00Z");
const marked = window([
  { text: "הולכים על הבאנר החדש" },
  { text: "מתי עולה?" },
  { text: "מחר בבוקר", speaker: "staff" },
]);
const answer = JSON.stringify({
  material: true,
  update_text: "הלקוח אישר את הבאנר; עולה מחר",
  items: [{ type: "client_decision", text: "אישר את הבאנר" }],
});

/** Ports with a scripted model. */
function ports(text: string | null) {
  const prompts: Array<string> = [];
  const ask: AskModel = (prompt) => {
    prompts.push(prompt);
    return Promise.resolve({ text, costUsd: 0.002 });
  };
  return { ports: { ask }, prompts };
}

const run = (apiCalls = 10) => ({
  budget: RoundBudget.create(60_000, apiCalls),
  now,
});

/** A weekly update a person wrote on the card. */
function weeklyEntry(at: string) {
  return entry(at, "סיכום השבוע", "human", null, "weekly_update");
}

Deno.test("digestWindows", async (t) => {
  await t.step("one counted model call per window", async () => {
    const { ports: p, prompts } = ports(answer);
    const { digests, llm } = await digestWindows([marked], [], p, run());
    assertEquals(
      digests[0].digest.update_text,
      "הלקוח אישר את הבאנר; עולה מחר",
    );
    assertEquals([llm.calls, prompts.length], [1, 1]);
    assertEquals(llm.costUsd, 0.002);
  });

  await t.step(
    "the model's quiet verdict stands, whatever the words",
    async () => {
      // The Production noise: numbers during the week and bare approvals.
      const routine = window([
        { text: "עד עכשיו 82 לידים, עלות לליד 10.4 ₪", speaker: "staff" },
        { text: "מאושר" },
        { text: "הכל מאושר" },
      ]);
      const quiet = JSON.stringify({
        material: false,
        update_text: "",
        items: [],
      });
      const [found] = (
        await digestWindows([routine], [], ports(quiet).ports, run())
      ).digests;
      assertEquals(found.digest.material, false);
    },
  );

  await t.step("a request alone is not card news", async () => {
    const request = JSON.stringify({
      material: true,
      update_text: "ביקש תאריכים",
      items: [{ type: "request", text: "ביקש תאריכים" }],
    });
    const [found] = (
      await digestWindows([marked], [], ports(request).ports, run())
    ).digests;
    assertEquals(found.digest.material, false);
  });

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
          [marked],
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
    // Named by its line, else (none, or one not shown) by the last message.
    const cases: Array<[number | undefined, boolean]> = [
      [1, false],
      [undefined, true],
      [9, true],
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

  await t.step(
    "no digest in a preview, with no API call left, or on an unusable answer",
    async () => {
      const preview = await digestWindows([marked], [], { ask: null }, run());
      assertEquals([preview.digests, preview.llm.calls], [[], 0]);
      const { ports: p, prompts } = ports(answer);
      const spent = await digestWindows([marked], [], p, run(0));
      assertEquals([spent.digests, prompts.length], [[], 0]);
      const broken = await digestWindows(
        [marked],
        [],
        ports("not json").ports,
        run(),
      );
      assertEquals([broken.digests, broken.llm.calls], [[], 1]);
    },
  );

  await t.step("items already on today's card are dropped", async () => {
    const { ports: p } = ports(answer);
    const { digests } = await digestWindows(
      [marked],
      [entry("2026-11-01T12:00:00Z", "הלקוח אישר את הבאנר")],
      p,
      run(),
    );
    assertEquals([digests[0].dropped, digests[0].digest.material], [1, false]);
  });

  await t.step(
    "after a drop the card line holds only the items kept",
    async () => {
      const two = JSON.stringify({
        material: true,
        update_text: "הלקוח אישר את הבאנר; ביקש להעלות מחר בבוקר",
        items: [
          { type: "client_decision", text: "אישר את הבאנר" },
          { type: "client_decision", text: "ביקש להעלות מחר בבוקר" },
        ],
      });
      const { ports: p } = ports(two);
      const [kept] = (
        await digestWindows(
          [marked],
          [entry("2026-11-01T12:00:00Z", "הלקוח אישר את הבאנר")],
          p,
          run(),
        )
      ).digests;
      assertEquals(
        [kept.dropped, kept.digest.material, kept.digest.update_text],
        [1, true, "ביקש להעלות מחר בבוקר"],
      );
    },
  );

  await t.step(
    "a held call the model names makes a quiet window material",
    async () => {
      const called = window([
        { text: "מה שלומכם?" },
        { text: "דיברנו בטלפון עם הלקוח", speaker: "staff" },
        { text: "תודה" },
      ]);
      const quiet = (tense: string) =>
        JSON.stringify({
          material: false,
          update_text: "",
          items: [],
          contact: { line: 2, kind: "call", tense, text: "שיחה עם הלקוח" },
        });
      const { ports: held } = ports(quiet("past"));
      const [d] = (await digestWindows([called], [], held, run())).digests;
      assertEquals(
        [d.contact?.kind, d.contact?.message.id, d.digest.material],
        ["call", "m2", true],
      );
      // The card line only names it; the call entry carries the description.
      assertEquals(d.digest.update_text, "דווח בקבוצה על שיחה עם הלקוח");
      const later = window([
        { text: "מה שלומכם?" },
        { text: "נדבר מחר בטלפון", speaker: "staff" },
      ]);
      const { ports: planned } = ports(quiet("planned"));
      const [p] = (await digestWindows([later], [], planned, run())).digests;
      assertEquals([p.contact, p.digest.material], [null, false]);
    },
  );

  await t.step(
    "without the model's claim there is no contact, whatever the words",
    async () => {
      const called = window([
        { text: "מה שלומכם?" },
        { text: "בהמשך לשיחתנו בטלפון, הכל מאושר", speaker: "staff" },
        { text: "תודה" },
      ]);
      const none = JSON.stringify({
        material: false,
        update_text: "",
        items: [],
        contact: null,
      });
      const [answered] = (
        await digestWindows([called], [], ports(none).ports, run())
      ).digests;
      assertEquals(answered.contact, null);
    },
  );

  await t.step("no window: no call", async () => {
    const { ports: p, prompts } = ports(answer);
    const { llm } = await digestWindows([], [], p, run());
    assertEquals([llm.calls, prompts.length], [0, 0]);
  });
});
