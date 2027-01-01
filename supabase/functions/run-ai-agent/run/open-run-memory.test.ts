import { assertEquals } from "jsr:@std/assert@1";
import { openRunMemory, readRunMemory } from "./open-run-memory.ts";
import type { RunState } from "./state.ts";

Deno.test(
  "a group turn with partial delivery details stays in the group's scope",
  async () => {
    const { run } = runAskedBy(["c1", "c2"], {
      chat_id: "1@g.us",
      is_group: true,
    });
    assertEquals(await readRunMemory(run), {
      audiences: [],
      clientIds: ["c1"],
      ownerUserId: null,
    });
  },
);

Deno.test(
  "access taken away during an answer is gone at the next read",
  async () => {
    const { run, open } = runAskedBy(["c1", "c2"]);
    await openRunMemory(run);
    assertEquals((await run.memoryReader).clientIds, ["c1", "c2"]);
    open.clients = ["c2"];
    assertEquals((await readRunMemory(run)).clientIds, ["c2"]);
  },
);

/** A run of a campaigner who may open these clients; the group belongs to c1. */
function runAskedBy(clients: Array<string>, chatScope?: object) {
  const open = { clients };
  const run = {
    resolvedTenantId: "t1",
    callerUserId: "u1",
    wa_notify: null,
    input: { bodyJson: { wa_chat_scope: chatScope } },
    supabase: {
      rpc: async (name: string) => ({
        data:
          name === "carmen_group_memory_gate"
            ? { audiences: [], client_ids: ["c1"] }
            : { audiences: ["everyone"], client_ids: open.clients },
        error: null,
      }),
    },
  } as unknown as RunState;
  return { run, open };
}
