import { assertEquals } from "jsr:@std/assert@1";
import type { FastLaneRequest } from "./request.ts";
import { askInOrder } from "./ask.ts";

const target = (label: string) => ({
  url: `https://${label}.test/v1/chat/completions`,
  key: "k",
  model: label,
  label,
});
const turn = { history: [], message: "היי" } as unknown as FastLaneRequest;

Deno.test("a model that refuses the call gives way to the next", async () => {
  const asked: Array<string> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input: RequestInfo | URL) => {
    asked.push(new URL(String(input)).host);
    return Promise.resolve(new Response("no credit", { status: 402 }));
  };
  try {
    const { target: last, answer } = await askInOrder(
      [target("openai"), target("router")],
      "",
      turn,
      undefined,
    );
    assertEquals(asked, ["openai.test", "router.test"]);
    assertEquals(last.label, "router");
    assertEquals(answer, {
      kind: "escalate",
      reason: "http_402",
      shown: false,
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});
