import { assert, assertEquals } from "jsr:@std/assert@1";
import { runFixture } from "./orchestrate.test-fixture.ts";

Deno.test(
  "connected completions are validated inside the permitted failover chain",
  async (t) => {
    for (const test of [
      {
        name: "invalid tool_calls",
        message: { content: "Hello", tool_calls: false },
        answer: "Recovered",
        requests: 2,
      },
      {
        name: "invalid tool function",
        message: {
          content: null,
          tool_calls: [{ function: { name: 7, arguments: "{}" } }],
        },
        answer: "Recovered",
        requests: 2,
      },
      {
        name: "invalid role",
        message: {
          role: 7,
          content: "Hello",
          tool_calls: [
            { function: { name: "search_agent_memory", arguments: "{}" } },
          ],
        },
        answer: "Recovered",
        requests: 2,
      },
      {
        name: "empty message",
        message: {},
        answer: "Recovered",
        requests: 2,
      },
      {
        name: "explicit null keeps the silent-turn policy",
        message: { content: null },
        answer: null,
        requests: 1,
      },
      {
        name: "empty text keeps the silent-turn policy",
        message: { content: "" },
        answer: null,
        requests: 1,
      },
      {
        name: "tool-only message",
        message: {
          tool_calls: [
            { function: { name: "search_agent_memory", arguments: "{}" } },
          ],
          provider_extra: "kept",
        },
        answer: null,
        requests: 1,
        tool: true,
      },
      {
        name: "null content with a tool",
        message: {
          content: null,
          tool_calls: [
            { function: { name: "search_agent_memory", arguments: "{}" } },
          ],
        },
        answer: null,
        requests: 1,
        tool: true,
      },
      {
        name: "valid message",
        message: { content: "Hello", tool_calls: null },
        answer: "Hello",
        requests: 1,
      },
    ]) {
      await t.step(test.name, async () => {
        const { result, calls, executed } = await runFixture({
          maxRounds: 1,
          body: { pin_skills_only: false },
          brainEngine: {
            kind: "connections",
            slug: "smart",
            fallbackInternal: false,
            targets: ["first", "second"].map((name) => ({
              url: `https://${name}.example/chat/completions`,
              key: "fake-key",
              model: "test-model",
              label: name,
              provider: "openai" as const,
              connectionId: name,
            })),
          },
          modelResponses: [
            { body: { choices: [{ message: test.message }] } },
            {
              body: {
                choices: [
                  { message: { role: "assistant", content: "Recovered" } },
                ],
              },
            },
          ],
        });

        assert(result instanceof Response);
        assertEquals(result.status, 200);
        const response = await result.json();
        assertEquals(response.success, true);
        if (test.requests === 2) {
          const alert = calls.find(
            (call) =>
              call.method === "POST" &&
              new URL(call.url).pathname.endsWith("/integration_alerts_log"),
          );
          assert(alert);
          assertEquals(messagesToDavid(calls), []);
          assert(JSON.stringify(alert.body).includes("לא תקינה"));
          assert(!JSON.stringify(alert.body).includes("קרדיט"));
        }

        if (test.answer !== null) {
          assertEquals(response.output, test.answer);
        } else {
          assert(response.output !== "Recovered");
        }
        assertEquals(
          executed.map((tool) => tool.name),
          "tool" in test && test.tool ? ["search_agent_memory"] : [],
        );
        assertEquals(
          calls
            .filter((call) =>
              new URL(call.url).pathname.endsWith("/chat/completions"),
            )
            .map((call) => new URL(call.url).hostname),
          ["first.example", "second.example"].slice(0, test.requests),
        );
      });
    }
  },
);

Deno.test(
  "non-connected empty and null completions retain the silent-turn path",
  async () => {
    for (const message of [{}, { content: null }]) {
      const { result, calls } = await runFixture({
        maxRounds: 1,
        modelResponses: [{ body: { choices: [{ message }] } }],
      });
      assert(result instanceof Response);
      assertEquals(result.status, 200);
      assertEquals((await result.json()).success, true);
      assertEquals(
        calls.filter((call) =>
          new URL(call.url).pathname.endsWith("/chat/completions"),
        ).length,
        1,
      );
    }
  },
);

const NO_CREDIT = { status: 402, body: { error: "credits are depleted" } };
const REFUSED = { status: 401, body: { error: "invalid key" } };
const ALL_KEYS = {
  google_api_key: "fake-google",
  anthropic_api_key: "fake-anthropic",
  openai_api_key: "fake-openai",
};

Deno.test("an org whose Gemini and Claude are out of credit", async (t) => {
  await t.step("is answered by its OpenAI key, with no alert", async () => {
    const { result, calls } = await runFixture({
      settings: ALL_KEYS,
      maxRounds: 1,
      modelResponses: [NO_CREDIT, NO_CREDIT],
    });
    assert(result instanceof Response);
    assertEquals((await result.json()).output, "Test response");
    assertEquals(
      calls
        .filter((call) => call.url.includes("/chat/completions"))
        .map((call) => new URL(call.url).hostname),
      [
        "generativelanguage.googleapis.com",
        "api.anthropic.com",
        "api.openai.com",
      ],
    );
    assertEquals(messagesToDavid(calls), []);
  });

  await t.step("alerts once when OpenAI is refused too", async () => {
    const { calls } = await runFixture({
      settings: ALL_KEYS,
      maxRounds: 1,
      modelResponses: Array.from({ length: 6 }, () => REFUSED),
    });
    assertEquals(messagesToDavid(calls).length, 1);
  });

  await t.step("stays quiet when a provider was only busy", async () => {
    const { calls } = await runFixture({
      settings: ALL_KEYS,
      maxRounds: 1,
      modelResponses: [
        { status: 429, body: { error: "slow down" } },
        ...Array.from({ length: 5 }, () => REFUSED),
      ],
    });
    assertEquals(messagesToDavid(calls), []);
  });
});

/** The WhatsApp messages to David among a run's calls. */
function messagesToDavid(calls: Array<{ url: string }>) {
  return calls.filter((call) => call.url.endsWith("/claude_notify_david"));
}
