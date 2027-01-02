import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  routeRunToOrgClaude,
  withRecentTurns,
} from "./route-run-to-org-claude.ts";
import type { RunState } from "./state.ts";
import type { ProjectCaller } from "../project-routes/authorize.ts";

/** Answers every query of the turn: the member has a route, and the chat is new. */
function fakeDb(thread: Array<Record<string, string>> = []) {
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
    rpc: (name: string) =>
      Promise.resolve({
        data:
          name === "own_claude_thread_for_message"
            ? thread
            : [{ request_id: "req-a", label: "זומי" }],
      }),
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

Deno.test(
  "Lilo's wake word still reaches the own Claude; Carmen's name does not",
  async () => {
    const fires: Array<Record<string, unknown>> = [];
    const db = fakeDb([
      { surface: "whatsapp", role: "user", content: "החוזה נחתם" },
    ]);
    function turn(message: string): RunState {
      return {
        command_text: message,
        conversation_id: "conv-a",
        resolvedTenantId: "tenant-a",
        callerName: "שם מהאפליקציה",
        agent: { name: "זומי" },
        input: {},
        supabase: {
          ...db,
          rpc: (name: string, args: Record<string, unknown>) => {
            if (name === "tenant_claude_app_fire") {
              fires.push(args);
            }
            return db.rpc(name);
          },
        },
        dependencies: { corsHeaders: {} },
      } as unknown as RunState;
    }
    const caller = { channel: "app", userId: "user-a" } as ProjectCaller;

    assertEquals(
      await routeRunToOrgClaude(turn("כרמן, מה ביומן?"), caller),
      undefined,
    );
    assertEquals(fires.length, 0);

    await routeRunToOrgClaude(turn("לילו מה ביומן?"), caller);
    assertEquals(fires.length, 1);
    // What they said on WhatsApp goes along.
    assertStringIncludes(
      String(fires[0].p_message),
      "המשתמש (בוואטסאפ): החוזה נחתם",
    );
    assertEquals(fires[0].p_user_id, "user-a");
    assertEquals(fires[0].p_tenant_id, "tenant-a");
    // The database names the sender from the signed-in user, not from a name the app sent.
    assertEquals("p_sender_name" in fires[0], false);
  },
);
