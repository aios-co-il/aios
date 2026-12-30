import { assertEquals } from "jsr:@std/assert@1";
import { loadRunConversation } from "./load-run-conversation.ts";
import { persistRunCompletion } from "./persist-run-completion.ts";
import { originRun } from "./origin-context.test-fixture.ts";
import { routeRunToProject } from "./route-run-to-project.ts";
import { promoteSpotifyTools, spotifyOffered } from "./spotify-turn.ts";
import type { FastLaneRequest } from "../fast-lane/request.ts";
import type { ConversationTurn } from "./conversation-history.ts";
import type { RunState } from "./state.ts";

const defaultRoute = {
  id: "route-a",
  tenant_id: "tenant-a",
  owner_user_id: "user-a",
  trigger_word: "לילו",
  aliases: [],
  label: "לילו",
  cloud_session_id: "session-a",
  allowed_phones: [],
  is_default: true,
  engine: "claude",
};

/** Answers reads by table and records every table and function the turn touched. */
function fakeDb(
  touched: Array<string>,
  messages: Array<ConversationTurn> = [],
) {
  const rows: Record<string, unknown> = {
    carmen_project_routes: [defaultRoute],
    ai_conversations: { id: "conv-a", messages },
  };
  return {
    from: (table: string) => {
      touched.push(table);
      const result = { data: rows[table] ?? null, error: null };
      const query: unknown = new Proxy(
        {},
        {
          get: (_target, method) =>
            method === "then"
              ? (done: (value: unknown) => unknown) => done(result)
              : () => query,
        },
      );
      return query;
    },
    rpc: (name: string) => {
      touched.push(name);
      return Promise.resolve({ data: null, error: null });
    },
  };
}

/** An app turn of the default project's owner whose fast lane picks the Spotify tool. */
function spotifyRun(agent: Record<string, unknown> = {}) {
  const touched: Array<string> = [];
  const offered: Array<boolean> = [];
  const run = {
    command_text: "תעצרי",
    conversation_id: "conv-a",
    isCarmenAgent: true,
    resolvedTenantId: "tenant-a",
    callerUserId: "user-a",
    callerManagedAgencyIds: [],
    personaSource: null,
    agent_id: "agent-a",
    agent: { name: "לילו", ...agent },
    input: {
      emit: () => {},
      bodyJson: {},
      surface: "internal_chat",
      request: { authKind: "user" },
    },
    supabase: fakeDb(touched),
    dependencies: {
      corsHeaders: {},
      tryFastLane: (_db: unknown, _emit: unknown, turn: FastLaneRequest) => {
        offered.push(Boolean(turn.onSpotify));
        turn.onSpotify?.();
        return Promise.resolve(null);
      },
    },
  } as unknown as RunState;
  return { run, touched, offered };
}

/** Whether an agent with these settings is offered the Spotify turn. */
function offeredTo(settings: Record<string, unknown>): boolean {
  return spotifyOffered(spotifyRun(settings).run);
}

Deno.test("a Spotify request stays with Carmen's own brain", async () => {
  const { run, touched, offered } = spotifyRun();
  assertEquals(await routeRunToProject(run), undefined);
  assertEquals(offered, [true]);
  assertEquals(run.spotifyTurn, true);
  assertEquals(run.conversation_id, "conv-a");
  // Nothing was queued for the Claude and the chat was not moved to it.
  assertEquals([...new Set(touched)].sort(), [
    "ai_conversations",
    "carmen_project_focus",
    "carmen_project_routes",
  ]);
});

Deno.test("an agent with a Spotify tool off is not offered the turn", () => {
  assertEquals(offeredTo({}), true);
  assertEquals(offeredTo({ disabled_tools: ["spotify_player"] }), false);
  assertEquals(offeredTo({ allowed_tools: ["list_clients"] }), false);
});

Deno.test("a Spotify turn gets its tools whatever its words are", () => {
  const picked = new Set<string>();
  promoteSpotifyTools({ spotifyTurn: undefined }, picked);
  assertEquals([...picked], []);
  promoteSpotifyTools({ spotifyTurn: true }, picked);
  assertEquals([...picked].sort(), [
    "connect_spotify",
    "find_spotify_episode",
    "spotify_player",
  ]);
});

Deno.test("the fast lane is not asked twice about a Spotify turn", async () => {
  for (const spotifyTurn of [true, undefined]) {
    let asked = 0;
    const run = await originRun("972501234567@c.us", "hello", async () => {
      asked++;
      return null;
    });
    run.callerCampaignerId = "staff";
    run.spotifyTurn = spotifyTurn;
    await loadRunConversation(run);
    assertEquals(asked, spotifyTurn ? 0 : 1);
  }
});

Deno.test(
  "a Spotify turn in a long chat keeps its older messages",
  async () => {
    const stored = Array.from({ length: 40 }, (_, at): ConversationTurn => ({
      role: at % 2 ? "assistant" : "user",
      content: `message ${at}`,
    }));
    const saved: Array<Array<ConversationTurn>> = [];
    const { run } = spotifyRun();
    Object.assign(run, {
      supabase: fakeDb([], stored),
      toolLog: [],
      llm: { label: "test" },
      finalOutput: "עצרתי",
    });
    run.dependencies.saveConversationTurn = (_db, turn) => {
      saved.push(turn.history);
      return Promise.resolve();
    };
    await routeRunToProject(run);
    await loadRunConversation(run);
    assertEquals(run.serverConversationHistory, stored.slice(-24));
    await persistRunCompletion(run);
    assertEquals(saved, [stored]);
  },
);
