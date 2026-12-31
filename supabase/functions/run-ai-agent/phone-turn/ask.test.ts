import { assertEquals } from "jsr:@std/assert@1";
import { choosePhoneStep, type PhoneQuestion } from "./ask.ts";

const target = { url: "https://model.test", key: "k", model: "m" };

function question(
  message: Record<string, unknown>,
  sent: Array<Record<string, unknown>> = [],
  finish_reason = "stop",
): PhoneQuestion {
  return {
    instructions: "כללים",
    history: [],
    message: "תזכירי לי בעוד דקה",
    tools: [{ name: "set_reminder", description: "", parameters: {} }],
    fetchImpl: (_url, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return Promise.resolve(
        Response.json({ choices: [{ message, finish_reason }] }),
      );
    },
  };
}

function toolCall(name: string) {
  return {
    tool_calls: [{ id: "1", function: { name, arguments: '{"text":"מים"}' } }],
  };
}

Deno.test("a tool the phone offered goes to the phone", async () => {
  const sent: Array<Record<string, unknown>> = [];
  assertEquals(
    await choosePhoneStep([target], question(toolCall("set_reminder"), sent)),
    {
      kind: "calls",
      calls: [{ name: "set_reminder", arguments: '{"text":"מים"}' }],
    },
  );
  assertEquals((sent[0].tools as Array<unknown>).length, 2);
});

Deno.test(
  "a tool nobody offered, and a hand-over, leave the message",
  async () => {
    for (const name of ["send_money", "not_for_phone"]) {
      const choice = await choosePhoneStep([target], question(toolCall(name)));
      assertEquals(choice.kind, "not_for_phone", name);
    }
  },
);

Deno.test("words are the answer", async () => {
  assertEquals(
    await choosePhoneStep([target], question({ content: "מתי להזכיר?" })),
    { kind: "answer", text: "מתי להזכיר?" },
  );
});

Deno.test("half an answer is nobody's answer", async () => {
  assertEquals(
    await choosePhoneStep(
      [target],
      question({ content: "מתי לה" }, [], "length"),
    ),
    { kind: "not_for_phone", reason: "cut_off_length" },
  );
});

Deno.test("no model that answers leaves the message to the chat", async () => {
  const refused = {
    ...question({}),
    fetchImpl: () => Promise.resolve(new Response("no", { status: 500 })),
  };
  assertEquals(await choosePhoneStep([target], refused), {
    kind: "not_for_phone",
    reason: "http_500",
  });
  assertEquals((await choosePhoneStep([], refused)).kind, "not_for_phone");
});
