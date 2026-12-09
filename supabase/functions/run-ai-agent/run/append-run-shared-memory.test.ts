import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { appendRunSharedMemory } from "./append-run-shared-memory.ts";
import type { RunState } from "./state.ts";

/** A run whose memory read returns one long item and counts the reads. */
function fakeRun(projectRoutes: Array<unknown>) {
  const reads = { count: 0 };
  const query = {
    select: () => query,
    eq: () => query,
    or: () => query,
    order: () => query,
    limit: () => {
      reads.count += 1;
      return Promise.resolve({
        data: [
          {
            scope: "long",
            key: "prefs.format",
            content: "שורות קצרות",
            source_label: "לילו",
            updated_at: "2026-12-08T20:00:00Z",
          },
        ],
        error: null,
      });
    },
  };
  const run = {
    projectRoutes,
    callerUserId: "u1",
    resolvedTenantId: "t1",
    systemPrompt: "base",
    supabase: { from: () => query },
  } as unknown as RunState;
  return { run, reads };
}

Deno.test("appendRunSharedMemory", async (t) => {
  await t.step(
    "reads nothing on a turn that may not reach a project",
    async () => {
      const { run, reads } = fakeRun([]);

      await appendRunSharedMemory(run);

      assertEquals(reads.count, 0);
      assertEquals(run.systemPrompt, "base");
    },
  );

  await t.step("adds the owner's memory to the prompt", async () => {
    const { run, reads } = fakeRun([{ id: "r1" }]);

    await appendRunSharedMemory(run);

    assertEquals(reads.count, 1);
    assertStringIncludes(run.systemPrompt, "- [לילו] שורות קצרות");
  });
});
