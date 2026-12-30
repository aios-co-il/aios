import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  routeRunToOrgClaude,
  withRecentTurns,
} from "./route-run-to-org-claude.ts";
import type { RunState } from "./state.ts";
import type { ProjectCaller } from "../project-routes/authorize.ts";

/** Answers every query of the turn: the member has a route, and the chat is new. */
function fakeDb() {
  const query: Record<string, unknown> = {};
  for (const method of ["select", "eq", "update", "insert"]) {
    query[method] = () => query;
  }
  query.limit = () => Promise.resolve({ data: [{ id: "route-a" }] });
  query.maybeSingle = () =>
    Promise.resolve({ data: { id: "conv-a", messages: [] } });
  query.then = (done: (result: unknown) => unknown) => done({ error: null });
  return {
    from: () => query,
    rpc: () =>
      Promise.resolve({ data: [{ request_id: "req-a", label: "זומי" }] }),
  };
}

Deno.test("the app is told of the hand-off before its line", async () => {
  const events: Array<{ type: string }> = [];
  const run = {
    command_text: "מה ביומן?",
    conversation_id: "conv-a",
    resolvedTenantId: "tenant-a",
    callerName: null,
    agent: { name: "זומי" },
    input: { emit: (event: { type: string }) => events.push(event) },
    supabase: fakeDb(),
    dependencies: { corsHeaders: {} },
  } as unknown as RunState;

  await routeRunToOrgClaude(run, {
    channel: "app",
    userId: "user-a",
  } as ProjectCaller);

  assertEquals(
    events.map((event) => event.type),
    ["conversation_id", "handoff", "token"],
  );
  assertEquals(events[1], { type: "handoff", label: "זומי", own: true } as {
    type: string;
  });
});

Deno.test("withRecentTurns sends a new chat's message as it is", () => {
  assertEquals(withRecentTurns([], "היו לידים היום?"), "היו לידים היום?");
});

Deno.test("withRecentTurns adds the chat's last six turns, cut short", () => {
  const history = Array.from({ length: 8 }, (_, i) => ({
    role: i % 2 ? ("assistant" as const) : ("user" as const),
    content: `turn ${i} ${"x".repeat(900)}`,
  }));
  const text = withRecentTurns(history, "ומה עכשיו?");
  assertEquals(text.includes("turn 1 "), false);
  assertStringIncludes(text, "turn 2 ");
  assertStringIncludes(text, "turn 7 ");
  assertEquals(text.includes("x".repeat(801)), false);
  assertEquals(text.endsWith("ההודעה החדשה:\nומה עכשיו?"), true);
});
