import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { DEFAULT_OPENAI_SUMMARY_MODEL, summarizeWithOpenAI } from "./openai.ts";

type Call = { url: string; body: Record<string, unknown> };

const input = {
  apiKey: "oa-key",
  tenantId: "tenant",
  transcript: "[00:01] דני: נשלח את ההצעה ביום רביעי",
  recordingInfo: "",
  focusPrompt: "",
};

function fakeFetch(response: Response, calls: Array<Call>): typeof fetch {
  return (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return Promise.resolve(response);
  };
}

function reply(content: string, finishReason = "stop"): Response {
  return Response.json({
    choices: [{ finish_reason: finishReason, message: { content } }],
  });
}

Deno.test("summarizeWithOpenAI", async (t) => {
  await t.step("sends the transcript to the summary model", async () => {
    const calls: Array<Call> = [];

    const summary = await summarizeWithOpenAI(
      input,
      fakeFetch(reply("## תקציר מנהלים\nסיכום"), calls),
    );

    assertEquals(summary, "## תקציר מנהלים\nסיכום");
    assertEquals(calls[0].body.model, DEFAULT_OPENAI_SUMMARY_MODEL);
    const messages = calls[0].body.messages as Array<{ content: string }>;
    assertEquals(messages[1].content.includes(input.transcript), true);
  });

  await t.step("a reply cut at the token cap is an error", async () => {
    await assertRejects(
      () => summarizeWithOpenAI(input, fakeFetch(reply("חצי", "length"), [])),
      Error,
      "token cap",
    );
  });

  await t.step("a provider error names the model and status", async () => {
    await assertRejects(
      () =>
        summarizeWithOpenAI(
          input,
          fakeFetch(new Response("no such model", { status: 404 }), []),
        ),
      Error,
      `${DEFAULT_OPENAI_SUMMARY_MODEL} returned 404`,
    );
  });
});
