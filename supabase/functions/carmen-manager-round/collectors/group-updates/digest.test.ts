import { assertEquals } from "jsr:@std/assert@1";
import { MAX_ITEM_CHARS, parseDigest } from "./digest.ts";

/** Whether an answer the model calls material stays so with one item of `type`. */
function material(type: string) {
  const raw = {
    material: true,
    update_text: "x",
    items: [{ type, text: "x" }],
  };
  return parseDigest(JSON.stringify(raw))?.material;
}

Deno.test("parseDigest", async (t) => {
  await t.step("reads a material digest with known items", () => {
    const raw = JSON.stringify({
      material: true,
      update_text: "  אישר תקציב ₪5,000\nלנובמבר ",
      items: [
        { type: "client_decision", text: "תקציב ₪5,000", line: 2 },
        { type: "work_done", text: "עלה באנר", line: "3" },
        { type: "gossip", text: "x" },
        { type: "request", text: "" },
      ],
    });
    assertEquals(parseDigest(raw), {
      material: true,
      update_text: "אישר תקציב ₪5,000 לנובמבר",
      items: [
        { type: "client_decision", text: "תקציב ₪5,000", line: 2 },
        { type: "work_done", text: "עלה באנר" },
      ],
    });
  });

  await t.step("material needs a card line; long text is clamped", () => {
    const long = "א".repeat(400);
    const digest = parseDigest(
      JSON.stringify({
        material: true,
        update_text: "",
        items: [{ type: "client_decision", text: long }],
      }),
    );
    assertEquals(digest?.material, false);
    assertEquals(digest?.items[0].text.length, MAX_ITEM_CHARS);
  });

  await t.step("without a card event nothing is material", () => {
    for (const type of ["request", "complaint", "approval", "budget_change"]) {
      assertEquals(material(type), false, type);
    }
    for (const type of [
      "meeting",
      "work_done",
      "client_decision",
      "weekly_update",
    ]) {
      assertEquals(material(type), true, type);
    }
  });

  await t.step("many requests never push a card event out", () => {
    const request = { type: "request", text: "ביקש לוגו" };
    const raw = JSON.stringify({
      material: true,
      update_text: "עלה באנר חדש",
      items: [
        ...Array.from({ length: 8 }, () => request),
        { type: "work_done", text: "עלה באנר חדש" },
      ],
    });
    const digest = parseDigest(raw);
    assertEquals(
      [digest?.material, digest?.items.length, digest?.items[0].type],
      [true, 8, "work_done"],
    );
  });

  await t.step(
    "anything but a JSON object with a boolean material is no digest",
    () => {
      for (const raw of [null, "", "not json", "[]", '{"material":"yes"}']) {
        assertEquals(parseDigest(raw), null, String(raw));
      }
    },
  );
});
