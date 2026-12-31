import { assertEquals } from "jsr:@std/assert@1";
import { NO_PICTURES } from "../attachments/turn-pictures.ts";
import type { KeptKind } from "../fast-lane/kept-kinds.ts";
import { buildRoundPayload } from "./model-round-payload.ts";
import { requestModelRound } from "./request-model-round.ts";
import type { RunState } from "./state.ts";

const OFFERED = ["list_clients", "find_spotify_music", "spotify_player"];

/** A turn that is ready for its model rounds, with one tool besides the Spotify ones. */
function readyTurn(keptTurn: KeptKind | undefined): RunState {
  return {
    keptTurn,
    messages: [],
    turnPictures: NO_PICTURES,
    input: {},
    command_text: "תשימי שיר של הביטלס",
    pulseRefreshRoute: { forceRefresh: false, digestShortcut: false },
    llm: { provider: "google", model: "gemini", url: "https://model.test" },
    toolsForAPI: OFFERED.map((name) => ({
      type: "function",
      function: { name },
    })),
  } as unknown as RunState;
}

/** The tool choice and tools that a round sends. */
function toolsSent(payload: ReturnType<typeof buildRoundPayload>) {
  return [
    payload.tool_choice,
    payload.tools?.map((tool) => tool.function?.name),
  ];
}

Deno.test("a Spotify turn must call a Spotify tool before it answers", () => {
  assertEquals(toolsSent(buildRoundPayload(readyTurn("spotify"), 0)), [
    "required",
    OFFERED.slice(1),
  ]);
  assertEquals(toolsSent(buildRoundPayload(readyTurn("spotify"), 1)), [
    undefined,
    OFFERED,
  ]);
  assertEquals(toolsSent(buildRoundPayload(readyTurn(undefined), 0)), [
    undefined,
    OFFERED,
  ]);
});

Deno.test("a reminder turn must call a reminder tool before it answers", () => {
  const run = readyTurn("reminder");
  run.toolsForAPI = ["list_clients", "create_agent_task"].map((name) => ({
    type: "function",
    function: { name },
  })) as unknown as RunState["toolsForAPI"];
  assertEquals(toolsSent(buildRoundPayload(run, 0)), [
    "required",
    ["create_agent_task"],
  ]);
});

Deno.test(
  "a model that refuses a forced tool is asked again without it",
  async () => {
    const sent: Array<ReturnType<typeof buildRoundPayload>> = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (_input, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return Promise.resolve(
        sent.length === 1
          ? new Response("tool_choice is not supported", { status: 400 })
          : Response.json({ choices: [{ message: { content: "ok" } }] }),
      );
    };
    try {
      const chain = { llmChain: [], activeIdx: 0 } as unknown as Parameters<
        typeof requestModelRound
      >[1];
      const response = await requestModelRound(readyTurn("spotify"), chain, 0);
      assertEquals(response.status, 200);
    } finally {
      globalThis.fetch = realFetch;
    }
    assertEquals(sent.map(toolsSent), [
      ["required", OFFERED.slice(1)],
      [undefined, OFFERED.slice(1)],
    ]);
  },
);

Deno.test(
  "a key with no credit does not let the next model skip the tool",
  async () => {
    const sent: Array<ReturnType<typeof buildRoundPayload>> = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (_input, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return Promise.resolve(
        sent.length === 1
          ? new Response("Your credit balance is too low", { status: 400 })
          : Response.json({ choices: [{ message: { content: "ok" } }] }),
      );
    };
    try {
      const run = readyTurn("spotify");
      run.agent = { tenant_id: "tenant-a" } as RunState["agent"];
      run.supabase = {} as RunState["supabase"];
      const next = { ...run.llm, provider: "openai", model: "gpt" };
      const chain = {
        llmChain: [run.llm, next],
        activeIdx: 0,
      } as unknown as Parameters<typeof requestModelRound>[1];
      assertEquals((await requestModelRound(run, chain, 0)).status, 200);
    } finally {
      globalThis.fetch = realFetch;
    }
    assertEquals(sent.map(toolsSent), [
      ["required", OFFERED.slice(1)],
      ["required", OFFERED.slice(1)],
    ]);
  },
);
