import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { buildTeamBrief } from "./team-brief.ts";
import {
  executeTeamMemoryTool,
  finishTeamMemory,
  readTeamMemory,
  resolveSourceTag,
  type TeamMemoryContext,
  writeTeamMemory,
} from "./team-memory.ts";
import { MAX_ANSWER_CHARS } from "./team-memory-fit.ts";
import {
  createFakeMemoryDb,
  FAKE_MAX_ITEMS,
  type StoredMemoryRow,
} from "./team-memory.test-fixture.ts";

const NOW = new Date("2026-12-15T12:00:00.000Z");

const TENANT_A_CTX: TeamMemoryContext = {
  tenantId: "tenant-a",
  userId: "user-1",
  caller: "cto",
};

const TENANT_B_CTX: TeamMemoryContext = {
  tenantId: "tenant-b",
  userId: "user-1",
  caller: "cursor",
};

Deno.test(
  "tenant scoping: writes and reads use trusted ctx and ignore caller args",
  async () => {
    const { db, rows } = createFakeMemoryDb([], NOW);

    await writeTeamMemory(db, TENANT_A_CTX, {
      scope: "long",
      key: "rule.no-prod-push",
      content: "Never push directly to main",
      tenant_id: "tenant-b",
      user_id: "user-999",
    });

    assertEquals(rows.length, 1);
    assertEquals(rows[0].tenant_id, "tenant-a");
    assertEquals(rows[0].user_id, "user-1");

    const tenantBRead = await readTeamMemory(db, TENANT_B_CTX, {
      tenant_id: "tenant-a",
      user_id: "user-1",
    });
    assertEquals(tenantBRead.count, 0);

    const tenantABrief = await buildTeamBrief(db, TENANT_A_CTX, NOW);
    assertEquals(tenantABrief.standing_rules.length, 1);

    const tenantBBrief = await buildTeamBrief(db, TENANT_B_CTX, NOW);
    assertEquals(tenantBBrief.standing_rules.length, 0);
  },
);

Deno.test(
  "a full memory refuses a new key by name, allows updates and purges expired",
  async () => {
    const initial: Array<StoredMemoryRow> = [];
    for (let i = 0; i < FAKE_MAX_ITEMS; i++) {
      initial.push({
        id: `row-${i}`,
        tenant_id: TENANT_A_CTX.tenantId,
        user_id: TENANT_A_CTX.userId,
        scope: "medium",
        key: `item.${i}`,
        content: `Content ${i}`,
        source_label: "lilo",
        source_route_id: null,
        expires_at: "2027-01-01T00:00:00.000Z",
        updated_at: "2026-12-15T10:00:00.000Z",
      });
    }
    const { db, rows } = createFakeMemoryDb(initial, NOW);

    await assertRejects(
      () =>
        writeTeamMemory(db, TENANT_A_CTX, {
          scope: "short",
          key: "item.overflow",
          content: "Too many",
        }),
      Error,
      `already has ${FAKE_MAX_ITEMS} items`,
    );

    const updated = await writeTeamMemory(db, TENANT_A_CTX, {
      scope: "long",
      key: "item.0",
      content: "Updated content 0",
    });
    assertEquals(updated.saved, true);
    assertEquals(rows.length, FAKE_MAX_ITEMS);

    rows[1].expires_at = "2026-12-15T11:00:00.000Z";
    const inserted = await writeTeamMemory(db, TENANT_A_CTX, {
      scope: "short",
      key: "item.new",
      content: "Fresh item",
    });
    assertEquals(inserted.saved, true);
    assertEquals(rows.length, FAKE_MAX_ITEMS);
  },
);

Deno.test(
  "source tag: maps all canonical projects and records source_label on write",
  async () => {
    assertEquals(resolveSourceTag("lilo"), "lilo");
    assertEquals(resolveSourceTag("claude"), "lilo");
    assertEquals(resolveSourceTag("cto"), "cto");
    assertEquals(resolveSourceTag("automator"), "automator");
    assertEquals(resolveSourceTag("marketing"), "marketing");
    assertEquals(resolveSourceTag("cursor"), "cursor");

    const { db, rows } = createFakeMemoryDb([], NOW);
    const sources = [
      "lilo",
      "cto",
      "automator",
      "marketing",
      "cursor",
    ] as const;

    for (const source of sources) {
      const res = await writeTeamMemory(
        db,
        { ...TENANT_A_CTX, caller: source },
        { scope: "medium", key: `note.${source}`, content: `From ${source}` },
      );
      assertEquals(res.source, source);
    }

    assertEquals(
      rows.map((r) => r.source_label),
      ["lilo", "cto", "automator", "marketing", "cursor"],
    );
  },
);

Deno.test(
  "team_memory_read filters by scope, key, and query; team_brief groups by scope",
  async () => {
    const { db } = createFakeMemoryDb([], NOW);

    await executeTeamMemoryTool(
      db,
      { ...TENANT_A_CTX, caller: "lilo" },
      "team_memory_write",
      { scope: "long", key: "rule.lang", content: "Reply in Hebrew" },
      NOW,
    );
    await executeTeamMemoryTool(
      db,
      { ...TENANT_A_CTX, caller: "cto" },
      "team_memory_write",
      { scope: "medium", key: "work.t3", content: "Shipping team memory MCP" },
      NOW,
    );
    await executeTeamMemoryTool(
      db,
      { ...TENANT_A_CTX, caller: "cursor" },
      "team_memory_write",
      { scope: "short", key: "today.focus", content: "Finish T3 PR" },
      NOW,
    );

    const byScope = await readTeamMemory(db, TENANT_A_CTX, { scope: "long" });
    assertEquals(byScope.count, 1);
    assertEquals(byScope.items[0].key, "rule.lang");

    const byQuery = await readTeamMemory(db, TENANT_A_CTX, {
      query: "memory mcp",
    });
    assertEquals(byQuery.count, 1);
    assertEquals(byQuery.items[0].source, "cto");

    const brief = await buildTeamBrief(db, TENANT_A_CTX, NOW);
    assertEquals(brief.standing_rules.length, 1);
    assertEquals(brief.medium.length, 1);
    assertEquals(brief.short.length, 1);
    assertEquals(brief.count, 3);
  },
);

Deno.test("team_brief shows the last release apart, own org only", async () => {
  const { db } = createFakeMemoryDb([], NOW);
  const release = { scope: "medium", key: "release.latest", content: "17" };
  await writeTeamMemory(db, TENANT_A_CTX, release);

  const mine = await buildTeamBrief(db, TENANT_A_CTX, NOW);
  assertEquals(mine.latest_release[0].content, "17");
  assertEquals(mine.medium.length, 0);
  const other = await buildTeamBrief(db, TENANT_B_CTX, NOW);
  assertEquals(other.latest_release.length, 0);
});

Deno.test(
  "team_memory_finish closes the caller's open item and keeps its outcome",
  async () => {
    const { db } = createFakeMemoryDb([], NOW);
    const open = { scope: "medium", key: "open.pr-12", content: "PR 12" };
    await writeTeamMemory(db, TENANT_A_CTX, open);
    await writeTeamMemory(db, TENANT_B_CTX, open);

    const result = await executeTeamMemoryTool(
      db,
      TENANT_A_CTX,
      "team_memory_finish",
      { key: "open.pr-12", outcome: "מוזג", tenant_id: "tenant-b" },
      NOW,
    );

    assertEquals(result, {
      finished: true,
      key: "done.pr-12",
      closed_open_item: true,
    });
    const mine = await buildTeamBrief(db, TENANT_A_CTX, NOW);
    assertEquals(mine.open.length, 0);
    assertEquals(mine.recently_done[0].content, "מוזג");
    assertEquals(mine.short.length, 0);
    const other = await buildTeamBrief(db, TENANT_B_CTX, NOW);
    assertEquals(other.open.length, 1);
  },
);

Deno.test("team_memory_finish refuses a missing outcome by name", async () => {
  const { db, rows } = createFakeMemoryDb([], NOW);

  await assertRejects(
    () => finishTeamMemory(db, TENANT_A_CTX, { key: "pr-12" }),
    Error,
    "team_memory_finish: outcome must be",
  );
  assertEquals(rows.length, 0);
});

Deno.test(
  "a memory longer than one answer stays valid JSON and says what is left out",
  async () => {
    const rows = Array.from({ length: 150 }, (_, i): StoredMemoryRow => ({
      id: `row-${i}`,
      tenant_id: TENANT_A_CTX.tenantId,
      user_id: TENANT_A_CTX.userId,
      scope: i === 149 ? "long" : "medium",
      key: i === 149 ? "rules.oldest" : `open.item-${i}`,
      content: "א".repeat(i === 149 ? 50 : 900),
      source_label: "lilo",
      source_route_id: null,
      expires_at: null,
      // The rule is the oldest item, so a plain cut would drop it first.
      updated_at: new Date(NOW.getTime() - i * 1000).toISOString(),
    }));
    const { db } = createFakeMemoryDb(rows, NOW);

    const brief = await buildTeamBrief(db, TENANT_A_CTX, NOW);
    const read = await readTeamMemory(db, TENANT_A_CTX, {});

    assertEquals(brief.standing_rules.length, 1);
    assertEquals(brief.count, 150);
    assertEquals(brief.open.length + 1 + brief.omitted, 150);
    assertEquals(JSON.stringify(brief).length <= MAX_ANSWER_CHARS, true);
    assertEquals(read.items.length + read.omitted, 150);
    assertEquals(JSON.stringify(read).length <= MAX_ANSWER_CHARS, true);
  },
);
