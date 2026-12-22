import {
  assertEquals,
  assertRejects,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import {
  DEFAULT_MEETING_SUMMARY_MODEL,
  summarizeWithOpenRouter,
} from "./meeting-summary-openrouter.ts";
import { generateMeetingSummary } from "./meeting-summary/generate.ts";
import { openAISummaryModel } from "./meeting-summary/openai.ts";
import { LONG_TRANSCRIPT_THRESHOLD } from "./meeting-summary-prompts.ts";

type Call = { url: string; body: Record<string, unknown> };

function fakeFetch(
  respond: (url: string) => Response,
  calls: Array<Call>,
): typeof fetch {
  return (input, init) => {
    const url = String(input);
    calls.push({ url, body: JSON.parse(String(init?.body ?? "{}")) });
    return Promise.resolve(respond(url));
  };
}

function completion(content: string): Response {
  return Response.json({ choices: [{ message: { content } }] });
}

const longTranscript = Array.from(
  { length: 1200 },
  (_, i) => `[${i}] דובר: פרט ${i}`,
).join("\n");

Deno.test(
  "OpenRouter gets the whole long transcript in one request",
  async () => {
    const calls: Array<Call> = [];
    const summary = await summarizeWithOpenRouter(
      {
        apiKey: "or-key",
        tenantId: "tenant",
        transcript: longTranscript,
        recordingInfo: "",
        focusPrompt: "",
      },
      fakeFetch(() => completion("## תקציר מנהלים\nסיכום"), calls),
    );

    assertEquals(summary, "## תקציר מנהלים\nסיכום");
    assertEquals(calls.length, 1);
    assertEquals(calls[0].body.model, DEFAULT_MEETING_SUMMARY_MODEL);
    const messages = calls[0].body.messages as Array<{ content: string }>;
    assertStringIncludes(messages[1].content, "[1199] דובר: פרט 1199");
  },
);

Deno.test("an OpenRouter error names the model and status", async () => {
  await assertRejects(
    () =>
      summarizeWithOpenRouter(
        {
          apiKey: "or-key",
          tenantId: "tenant",
          transcript: "short",
          recordingInfo: "",
          focusPrompt: "",
        },
        fakeFetch(() => new Response("overloaded", { status: 529 }), []),
      ),
    Error,
    `${DEFAULT_MEETING_SUMMARY_MODEL} returned 529`,
  );
});

// Production keeps AIOS's key on its system org, not in the OPENAI_API_KEY secret: reading only the
// secret sent every summary to gpt-4o-mini.
Deno.test(
  "the strong OpenAI model runs without the OPENAI_API_KEY secret",
  async () => {
    const calls: Array<Call> = [];
    const realFetch = globalThis.fetch;
    const secret = Deno.env.get("OPENAI_API_KEY");
    globalThis.fetch = fakeFetch(() => completion("סיכום"), calls);
    Deno.env.delete("OPENAI_API_KEY");
    try {
      const summary = await generateMeetingSummary(
        { openaiKey: "system-org-key", openRouterKey: "", tenantId: "tenant" },
        "short transcript",
        "",
        "",
      );

      assertEquals(summary.model, openAISummaryModel());
      assertEquals(
        calls.map((c) => c.body.model),
        [openAISummaryModel()],
      );
    } finally {
      if (secret !== undefined) {
        Deno.env.set("OPENAI_API_KEY", secret);
      }
      globalThis.fetch = realFetch;
    }
  },
);

Deno.test(
  "a failed OpenRouter call falls back to the OpenAI path",
  async () => {
    const calls: Array<Call> = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = fakeFetch(
      (url) =>
        url.includes("openrouter.ai")
          ? new Response("down", { status: 503 })
          : completion("סיכום מ-OpenAI"),
      calls,
    );
    try {
      const summary = await generateMeetingSummary(
        { openaiKey: "oa-key", openRouterKey: "or-key", tenantId: "tenant" },
        "short transcript",
        "",
        "",
      );
      assertEquals(summary, {
        markdown: "סיכום מ-OpenAI",
        model: openAISummaryModel(),
      });
      assertEquals(
        calls.map((c) => new URL(c.url).hostname),
        ["openrouter.ai", "api.openai.com"],
      );
    } finally {
      globalThis.fetch = realFetch;
    }
  },
);

Deno.test(
  "without an OpenRouter key the whole long transcript goes to OpenAI in one request",
  async () => {
    const calls: Array<Call> = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = fakeFetch(() => completion("סיכום"), calls);
    try {
      const summary = await generateMeetingSummary(
        { openaiKey: "oa-key", openRouterKey: "", tenantId: "tenant" },
        longTranscript.padEnd(LONG_TRANSCRIPT_THRESHOLD + 1, "\n"),
        "",
        "",
      );
      assertEquals(summary.model, openAISummaryModel());
      assertEquals(calls.length, 1);
      assertEquals(calls[0].body.model, openAISummaryModel());
    } finally {
      globalThis.fetch = realFetch;
    }
  },
);

Deno.test(
  "when the OpenAI model fails too, the chunked gpt-4o-mini path writes the summary",
  async () => {
    const calls: Array<Call> = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = fakeFetch(() => {
      const isFirst = calls.length === 1;
      return isFirst
        ? new Response("no such model", { status: 404 })
        : completion("ממצאים");
    }, calls);
    try {
      const summary = await generateMeetingSummary(
        { openaiKey: "oa-key", openRouterKey: "", tenantId: "tenant" },
        longTranscript.padEnd(LONG_TRANSCRIPT_THRESHOLD + 1, "\n"),
        "",
        "",
      );
      assertEquals(summary.model, "gpt-4o-mini");
      assertEquals(calls[0].body.model, openAISummaryModel());
      assertEquals(
        calls.slice(1).every((c) => c.body.model === "gpt-4o-mini"),
        true,
      );
      assertEquals(calls.length > 3, true);
    } finally {
      globalThis.fetch = realFetch;
    }
  },
);

Deno.test(
  "a summary cut off at the token cap continues and is joined",
  async () => {
    const calls: Array<Call> = [];
    const replies = [
      { finish_reason: "length", content: "## תקציר מנהלים\nמשפט שנק" },
      { finish_reason: "stop", content: "טע ונמשך עד הסוף." },
    ];
    const summary = await summarizeWithOpenRouter(
      {
        apiKey: "or-key",
        tenantId: "tenant",
        transcript: "short",
        recordingInfo: "",
        focusPrompt: "",
      },
      fakeFetch(() => {
        const reply = replies[calls.length - 1];
        return Response.json({
          choices: [
            {
              finish_reason: reply.finish_reason,
              message: { content: reply.content },
            },
          ],
        });
      }, calls),
    );

    assertEquals(summary, "## תקציר מנהלים\nמשפט שנקטע ונמשך עד הסוף.");
    assertEquals(calls.length, 2);
    const followUp = calls[1].body.messages as Array<{
      role: string;
      content: string;
    }>;
    assertEquals(followUp.at(-2), {
      role: "assistant",
      content: "## תקציר מנהלים\nמשפט שנק",
    });
    assertEquals(followUp.at(-1)?.role, "user");
  },
);

Deno.test(
  "a summary that never finishes is an error, not a cut-off save",
  async () => {
    await assertRejects(
      () =>
        summarizeWithOpenRouter(
          {
            apiKey: "or-key",
            tenantId: "tenant",
            transcript: "short",
            recordingInfo: "",
            focusPrompt: "",
          },
          fakeFetch(
            () =>
              Response.json({
                choices: [
                  { finish_reason: "length", message: { content: "עוד" } },
                ],
              }),
            [],
          ),
        ),
      Error,
      "did not finish the summary",
    );
  },
);
