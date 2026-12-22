import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { parseLeadAnswer } from "./model.ts";

Deno.test("parseLeadAnswer", async (t) => {
  await t.step("reads fenced JSON and drops empty fields", () => {
    assertEquals(
      parseLeadAnswer(
        '```json\n{"reply":" היי ","note":"","status":"null"}\n```',
      ),
      { reply: "היי", note: null, status: null },
    );
  });

  for (const content of [null, "סתם טקסט", '{"note":"x"}', '{"reply":" "}']) {
    await t.step(`refuses ${content}`, () => {
      assertThrows(() => parseLeadAnswer(content));
    });
  }
});
