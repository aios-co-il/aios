import { assertEquals } from "jsr:@std/assert@1";
import type { FastLaneRequest } from "./request.ts";
import { askInOrder, handOverWords } from "./ask.ts";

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

/** What reaches the chat when the model writes these words and then hands over. */
async function shownBeforeHandOver(words: string, beforeClaude: boolean) {
  const shown: Array<unknown> = [];
  const chunks = [
    { content: words },
    {
      tool_calls: [
        {
          index: 0,
          id: "c1",
          function: { name: "full_brain", arguments: "{}" },
        },
      ],
    },
  ].map((delta) => `data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`);
  const realFetch = globalThis.fetch;
  globalThis.fetch = () =>
    Promise.resolve(new Response(`${chunks.join("")}data: [DONE]\n\n`));
  try {
    const { answer } = await askInOrder(
      [target("openai")],
      "",
      { ...turn, beforeClaude },
      (event) => shown.push(event),
    );
    assertEquals(answer.kind, "escalate");
    return answer.kind === "escalate"
      ? [...shown, handOverWords(answer, beforeClaude)]
      : shown;
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test("before a Claude, a hand-over leaves the chat empty", async () => {
  const sentence = "רגע, אני בודקת את הנתונים של הלקוח ומיד חוזרת אליך.";
  assertEquals(await shownBeforeHandOver("", true), [null]);
  assertEquals(await shownBeforeHandOver(sentence, true), [null]);
});

Deno.test("before the full brain, she says she is on it", async () => {
  assertEquals(await shownBeforeHandOver("", false), ["רגע, אני על זה.\n\n"]);
});
