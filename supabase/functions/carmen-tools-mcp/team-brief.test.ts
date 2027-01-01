import { assertEquals } from "jsr:@std/assert@1";
import { buildTeamBrief } from "./team-brief.ts";
import { readTeamMemory, writeTeamMemory } from "./team-memory.ts";
import { createFakeMemoryDb } from "./team-memory.test-fixture.ts";

const NOW = new Date("2026-12-15T12:00:00.000Z");
const CTX = { tenantId: "tenant-a", userId: "user-1", caller: "cto" };

Deno.test("team_brief sets aside open work nobody updated", async () => {
  const { db, rows } = createFakeMemoryDb([], NOW);
  for (const key of ["open.fresh", "open.old"]) {
    await writeTeamMemory(db, CTX, {
      scope: "medium",
      key,
      content: "עבודה ".repeat(50),
    });
  }
  rows[1].updated_at = "2026-12-10T12:00:00.000Z";

  const brief = await buildTeamBrief(db, CTX, NOW);

  assertEquals(
    brief.open.map((i) => i.key),
    ["open.fresh"],
  );
  assertEquals(
    brief.stale_open.map((i) => i.key),
    ["open.old"],
  );
  assertEquals(brief.stale_open[0].content.endsWith("…"), true);
  const whole = await readTeamMemory(db, CTX, { key: "open.old" });
  assertEquals(whole.items[0].content.endsWith("…"), false);
});
