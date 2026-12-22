import { assertEquals } from "jsr:@std/assert@1";
import type { CardEntry } from "./card-entries.ts";
import { entry } from "./group-fixtures.ts";
import { dropKnownItems } from "./dedupe.ts";
import type { Digest } from "./digest.ts";

const digest: Digest = {
  material: true,
  update_text: "אישר תקציב 5000 לנובמבר; ביקש באנר חדש",
  items: [
    { type: "client_decision", text: "אישר תקציב 5000 לנובמבר" },
    { type: "client_decision", text: "ביקש באנר חדש עד יום שלישי" },
  ],
};

/** Today's entries, with no weekly update of a person. */
function card(today: Array<CardEntry>) {
  return { today, weeklyUpdateKnown: () => false };
}

Deno.test("dropKnownItems", async (t) => {
  await t.step(
    "drops an item already on today's card and keeps the new one",
    () => {
      const { digest: kept, dropped } = dropKnownItems(
        digest,
        card([
          entry("2026-11-01T08:00:00Z", "הלקוח אישר את התקציב: 5000 לנובמבר."),
        ]),
      );
      assertEquals(dropped, 1);
      assertEquals(kept.material, true);
      assertEquals(
        kept.items.map((i) => i.text),
        ["ביקש באנר חדש עד יום שלישי"],
      );
      assertEquals(kept.update_text, "ביקש באנר חדש עד יום שלישי");
    },
  );

  await t.step("nothing new left: not material", () => {
    const { digest: kept } = dropKnownItems(
      digest,
      card([
        entry("2026-11-01T08:00:00Z", "אישר תקציב 5000 לנובמבר"),
        entry("2026-11-01T08:10:00Z", "ביקש באנר חדש עד יום שלישי"),
      ]),
    );
    assertEquals(kept.material, false);
  });

  await t.step("only a request left: not material", () => {
    const { digest: kept } = dropKnownItems(
      {
        ...digest,
        items: [digest.items[0], { type: "request", text: "שאל על לוגו" }],
      },
      card([entry("2026-11-01T08:00:00Z", "אישר תקציב 5000 לנובמבר")]),
    );
    assertEquals([kept.material, kept.items.length], [false, 1]);
  });

  await t.step("a weekly update is dropped once a person wrote it", () => {
    const weekly: Digest = {
      ...digest,
      items: [
        { type: "weekly_update", text: "סיכום שבועי: 26 פניות" },
        digest.items[1],
      ],
    };
    assertEquals(dropKnownItems(weekly, card([])).dropped, 0);
    const { digest: kept } = dropKnownItems(weekly, {
      today: [],
      weeklyUpdateKnown: () => true,
    });
    assertEquals(kept.update_text, "ביקש באנר חדש עד יום שלישי");
  });

  await t.step("an empty card changes nothing", () => {
    assertEquals(dropKnownItems(digest, card([])), { digest, dropped: 0 });
  });
});
