import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { readHistory, readParliamentRequest } from "./request.ts";

Deno.test(
  "parliament request rejects invalid field types without silently defaulting routing",
  () => {
    assertEquals(
      readParliamentRequest({
        tenant_id: " t1 ",
        action: "clarify",
        brain_route_id: "route",
        extra: true,
      }),
      { tenant_id: " t1 ", action: "clarify", brain_route_id: "route" },
    );
    assertEquals(
      readParliamentRequest({ brain_route_id: null }).brain_route_id,
      undefined,
    );

    for (const raw of [
      null,
      "x",
      3,
      ["a"],
      { tenant_id: "t1", brain_route_id: 7 },
    ]) {
      assertThrows(() => readParliamentRequest(raw));
    }
  },
);

Deno.test("readHistory keeps object entries as role/content text", () => {
  assertEquals(
    readHistory([
      { role: "user", content: "hi" },
      { role: "assistant" },
      { role: "assistant", content: null },
      { role: 1, content: 2 },
    ]),
    [
      { role: "user", content: "hi" },
      { role: "assistant", content: "" },
      { role: "assistant", content: "" },
    ],
  );
});

Deno.test("readHistory skips non-object entries and non-arrays", () => {
  assertEquals(readHistory([null, "s", 3, ["user"]]), []);
  assertEquals(readHistory("not-an-array"), []);
  assertEquals(readHistory(undefined), []);
});

Deno.test(
  "parliament request content rejects object coercion and bounds history",
  () => {
    assertThrows(() => readParliamentRequest({ content: { bad: true } }));
    const messages = Array.from({ length: 30 }, (_, i) => ({
      role: "user",
      content: String(i),
    }));

    assertEquals(
      readHistory(messages).map((m) => m.content),
      messages.slice(-12).map((m) => m.content),
    );
  },
);
