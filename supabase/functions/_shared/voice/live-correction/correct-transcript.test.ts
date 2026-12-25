import { assert, assertEquals } from "jsr:@std/assert@1";
import type { ChatLink } from "../../ai-chain/chat-chain.ts";
import { correctTranscript } from "./correct-transcript.ts";

const links: Array<ChatLink> = [
  {
    provider: "openai",
    url: "https://model.test",
    model: "m",
    usdPerM: [0, 0],
    key: () => Promise.resolve("k"),
  },
];

function answering(text: string, prompts: Array<string> = []) {
  return {
    links,
    fetchImpl: (_url: unknown, init?: RequestInit) => {
      prompts.push(JSON.parse(String(init?.body)).messages[0].content);
      return Promise.resolve(
        Response.json({ choices: [{ message: { content: text } }] }),
      );
    },
  };
}

Deno.test("correctTranscript", async (t) => {
  await t.step("fixes with the org's names and the last messages", async () => {
    const prompts: Array<string> = [];
    const text = await correctTranscript(
      "מה קורה עם וילה סול",
      { knownNames: ["וילאסון"], recentMessages: ["דוח וילאסון מוכן"] },
      answering("מה קורה עם וילאסון", prompts),
    );
    assertEquals(text, "מה קורה עם וילאסון");
    assert(prompts[0].includes("<names>\nוילאסון\n</names>"));
    assert(prompts[0].includes("דוח וילאסון מוכן"));
    assert(
      prompts[0].endsWith("<transcript>\nמה קורה עם וילה סול\n</transcript>"),
    );
  });

  await t.step("keeps the transcript when the amount changed", async () => {
    assertEquals(
      await correctTranscript(
        "תעלי ל-500 שקל",
        {},
        answering("תעלי ל-5000 שקל"),
      ),
      "תעלי ל-500 שקל",
    );
  });

  await t.step("keeps the transcript when no provider answers", async () => {
    assertEquals(
      await correctTranscript(
        "שלום כרמן",
        {},
        {
          links,
          fetchImpl: () => Promise.resolve(new Response("", { status: 402 })),
        },
      ),
      "שלום כרמן",
    );
  });
});
