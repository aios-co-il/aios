import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { readHistoryEntry, readHistory } from "./history-entry.ts";

Deno.test("readHistoryEntry keeps the entry fields of object entries", () => {
  const entry = { role: "user", content: "hi", text: 3 };
  assertEquals(readHistoryEntry(entry), {
    role: "user",
    content: "hi",
    text: undefined,
  });
  assertEquals(readHistoryEntry({ direction: "in", extra: 1 }), {
    direction: "in",
  });
});

Deno.test("readHistoryEntry rejects non-object entries before learning", () => {
  for (const raw of [null, undefined, "text", 3, true, ["user"]]) {
    assertThrows(() => readHistoryEntry(raw));
  }
});

Deno.test(
  "stored history is parsed into explicit entries before session analysis",
  () => {
    assertEquals(
      readHistory([
        { role: "user", content: "Question" },
        { direction: "out", message: "Answer" },
      ]),
      [
        { role: "user", content: "Question" },
        { direction: "out", message: "Answer" },
      ],
    );
    assertThrows(() => readHistory({ content: "not an array" }));
    assertThrows(() =>
      readHistory([{ role: "user", content: "Private" }, null]),
    );
  },
);
