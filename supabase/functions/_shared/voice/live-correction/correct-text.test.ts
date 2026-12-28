import { assert, assertEquals } from "jsr:@std/assert@1";
import type { ChatLink } from "../../ai-chain/chat-chain.ts";
import { correctText } from "./correct-text.ts";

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

Deno.test("correctText", async (t) => {
  await t.step("fixes with the org's names and the last messages", async () => {
    const prompts: Array<string> = [];
    const text = await correctText(
      "מה קורה עם וילה סול",
      { knownNames: ["וילאסון"], recentMessages: ["דוח וילאסון מוכן"] },
      answering("מה קורה עם וילאסון", prompts),
    );
    assertEquals(text, "מה קורה עם וילאסון");
    assert(prompts[0].includes(", וילאסון\n</names>"));
    assert(prompts[0].includes("לילו"));
    assert(prompts[0].includes("דוח וילאסון מוכן"));
    assert(prompts[0].endsWith("<text>\nמה קורה עם וילה סול\n</text>"));
  });

  await t.step("asks for typing mistakes when the text is typed", async () => {
    const prompts: Array<string> = [];
    await correctText(
      "שלוח לי דוח",
      { source: "typed" },
      answering("שלח לי דוח", prompts),
    );
    assert(prompts[0].includes("שגיאות הקלדה"));
    assert(!prompts[0].includes("תמלול"));
  });

  await t.step("keeps the transcript when the amount changed", async () => {
    assertEquals(
      await correctText("תעלי ל-500 שקל", {}, answering("תעלי ל-5000 שקל")),
      "תעלי ל-500 שקל",
    );
  });

  await t.step("keeps a name that was heard right", async () => {
    assertEquals(
      await correctText(
        "מעולה זומי, תודה. תמסור לדני שהכול בעבודה",
        {},
        answering("מעולה זום, תודה. תמסור לדני שהכול בעבודה"),
      ),
      "מעולה זומי, תודה. תמסור לדני שהכול בעבודה",
    );
  });

  await t.step("keeps the transcript when no provider answers", async () => {
    assertEquals(
      await correctText(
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
