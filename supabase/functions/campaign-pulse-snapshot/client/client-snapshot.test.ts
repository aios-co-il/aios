import { assertEquals } from "jsr:@std/assert@1";
import { buildClientSnapshot } from "./client-snapshot.ts";
import { NOW, scenario } from "./client-scenarios.test-fixture.ts";
import { digestOf, runScenarios } from "./scenario-runner.test-fixture.ts";
import expected from "./client-snapshot.test-fixture.json" with { type: "json" };

// The digest was taken on the per-client loop body of develop's index.ts
// (before the split), run over the same scenarios: rows, off-report spend,
// Meta budget, record reads, logs and Meta URLs all hash the same.
Deno.test("client snapshots match the pre-split pulse loop", async () => {
  const seen = await runScenarios(
    scenario,
    buildClientSnapshot,
    expected.scenarios,
    NOW.getTime(),
  );
  assertEquals(await digestOf(seen), expected.digest);
});

Deno.test(
  "the scenarios reach every status, Meta reads and off-report spend",
  async () => {
    const seen = (await runScenarios(
      scenario,
      buildClientSnapshot,
      expected.scenarios,
      NOW.getTime(),
    )) as Array<{
      row: { status: string };
      off: Array<[string, Array<unknown>]>;
      out: Array<[string]>;
    }>;
    const statuses = new Set(seen.map((s) => s.row.status));
    assertEquals([...statuses].sort(), [
      "critical",
      "healthy",
      "no_data",
      "warning",
    ]);
    assertEquals(
      seen.some((s) => s.out.some((o) => o[0] === "fetch")),
      true,
    );
    assertEquals(
      seen.some((s) => (s.off[0]?.[1] || []).length > 0),
      true,
    );
  },
);
