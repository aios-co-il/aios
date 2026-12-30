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
          const notification = calls.find((call) =>
            new URL(call.url).pathname.endsWith("/claude_notify_david"),
          );
          assert(alert);
          assert(notification);
          assert(JSON.stringify(alert.body).includes("לא תקינה"));
          assert(!JSON.stringify(alert.body).includes("קרדיט"));
          assert(!JSON.stringify(notification.body).includes("קרדיט"));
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

Deno.test("a turn whose every connection failed", async (t) => {
  const refused = { status: 401, body: { error: "invalid key" } };
  const noCredit = {
    status: 429,
    body: { error: { code: "insufficient_quota" } },
  };
  const rateLimited = { status: 429, body: { error: "slow down" } };

  const bothKeys = {
    google_api_key: "fake-google",
    openai_api_key: "fake-openai",
  };

  await t.step(
    "is told there is no active connection, not which key failed",
    async () => {
      for (const failure of [refused, noCredit]) {
        assertEquals(await turnError(failure), "אין שום חיבור פעיל");
      }
    },
  );

  await t.step(
    "is told to retry when a connection works but is over its rate",
    async () => {
      assertEquals(await turnError(rateLimited), "מגבלת קצב. נסה שוב.");
    },
  );

  await t.step("names the brain the user picked by itself", async () => {
    const error = await turnError(refused, {
      kind: "connections",
      slug: "mine",
      fallbackInternal: false,
      targets: [
        {
          url: "https://mine.example/chat/completions",
          key: "fake-key",
          model: "test-model",
          label: "mine",
          provider: "openai",
          connectionId: "mine",
        },
      ],
    });
    assert(error.startsWith("mine: 401"), error);
  });

  /** What the chat gets when every model call answers `failure`. */
  async function turnError(
    failure: { status: number; body: unknown },
    brainEngine?: NonNullable<Parameters<typeof runFixture>[0]>["brainEngine"],
  ): Promise<string> {
    const { result } = await runFixture({
      settings: bothKeys,
      maxRounds: 1,
      brainEngine,
      modelResponses: Array.from({ length: 12 }, () => failure),
    });
    return result instanceof Response
      ? String((await result.json()).error)
      : result instanceof Error
        ? result.message
        : String(result);
  }
});
