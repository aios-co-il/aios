import { assert, assertEquals } from "jsr:@std/assert@1";
import { type FixtureOptions, runFixture } from "./orchestrate.test-fixture.ts";

Deno.test(
  "search_agent_tools does not return or offer a tool that is turned off",
  async () => {
    const enabled = await runDiscovery([]);
    assert(enabled.discovered.includes("recall_memory"));
    assert(enabled.offeredNext.includes("recall_memory"));

    const disabled = await runDiscovery(["recall_memory"]);
    assert(disabled.discovered.includes("save_memory"));
    assert(!disabled.discovered.includes("recall_memory"));
    assert(!disabled.offeredNext.includes("recall_memory"));
  },
);

Deno.test(
  "search_agent_tools keeps to the tools the caller's role allows",
  async () => {
    const { discovered } = await runDiscovery([], "query_system_graph");
    assert(discovered.length > 0);
    assert(!discovered.includes("query_system_graph"));
  },
);

Deno.test("a call to a tool that is turned off is refused", async () => {
  const { payload, executed } = await runTurn({
    disabledTools: ["recall_memory"],
    maxRounds: 2,
    modelResponses: [toolCallResponse("recall_memory", {})],
  });
  assertEquals(payload.tool_log[0].result.error, "tool_disabled");
  assertEquals(executed, []);
});

for (const shortcut of [
  {
    tool: "join_meeting_for_client",
    options: { body: { command_text: "https://meet.google.com/abc-defg-hij" } },
  },
  {
    tool: "get_latest_campaign_pulse",
    options: {
      surface: "whatsapp" as const,
      body: { command_text: "בדיקת דופק" },
    },
  },
]) {
  Deno.test(
    `the ${shortcut.tool} shortcut runs only while the tool is on`,
    async () => {
      const on = await runTurn(shortcut.options);
      assertEquals(
        on.executed.map((call) => call.name),
        [shortcut.tool],
      );
      const off = await runTurn({
        ...shortcut.options,
        disabledTools: [shortcut.tool],
      });
      assertEquals(off.executed, []);
      assertEquals(off.payload.output, "Test response");
    },
  );
}

/** Runs a turn whose first round searches for tools; returns its matches and round two's tools. */
async function runDiscovery(
  disabledTools: Array<string>,
  query = "recall_memory",
) {
  const { payload, calls } = await runTurn({
    disabledTools,
    maxRounds: 2,
    modelResponses: [toolCallResponse("search_agent_tools", { query })],
  });
  const rounds = calls.filter((call) =>
    new URL(call.url).pathname.endsWith("/chat/completions"),
  );
  const { tools } = rounds[1].body as {
    tools: Array<{ function: { name: string } }>;
  };
  return {
    discovered: payload.tool_log[0].result.tools.map(
      (tool: { name: string }) => tool.name,
    ) as Array<string>,
    offeredNext: tools.map((tool) => tool.function.name),
  };
}

/** Runs one full chat turn with tools on and reads its reply. */
async function runTurn(options: FixtureOptions) {
  const { result, calls, executed } = await runFixture({
    ...options,
    body: { pin_skills_only: false, task_skills: [], ...options.body },
  });
  assert(result instanceof Response);
  return { payload: await result.json(), calls, executed };
}

/** A model round that calls one tool. */
function toolCallResponse(name: string, args: Record<string, unknown>) {
  const call = {
    id: "call1",
    type: "function",
    function: { name, arguments: JSON.stringify(args) },
  };
  return {
    body: {
      choices: [
        { message: { role: "assistant", content: null, tool_calls: [call] } },
      ],
    },
  };
}
