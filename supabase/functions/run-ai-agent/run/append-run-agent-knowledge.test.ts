import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  appendRunAgentKnowledge,
  KNOWLEDGE_CHAR_LIMIT,
  knowledgePromptSection,
} from "./append-run-agent-knowledge.ts";
import type { RunState } from "./state.ts";

/** A run whose knowledge read returns `rows` (or `error`) and records its filters. */
function fakeRun(
  rows: Array<Record<string, unknown>>,
  error: { message: string } | null = null,
) {
  const filters: Array<[string, unknown]> = [];
  const tables: Array<string> = [];
  const query = {
    select: () => query,
    eq: (column: string, value: unknown) => {
      filters.push([column, value]);
      return query;
    },
    order: () => query,
    limit: () => Promise.resolve({ data: error ? null : rows, error }),
  };
  const run = {
    resolvedTenantId: "t1",
    agent: { id: "a1" },
    systemPrompt: "base",
    supabase: {
      from: (table: string) => {
        tables.push(table);
        return query;
      },
    },
  } as unknown as RunState;
  return { run, filters, tables };
}

Deno.test("appendRunAgentKnowledge", async (t) => {
  await t.step(
    "reads only this tenant's items for this agent and adds them",
    async () => {
      const { run, filters, tables } = fakeRun([
        {
          title: "שעות פעילות",
          content: "א-ה 9:00-18:00",
          kind: "note",
          url: null,
        },
      ]);

      await appendRunAgentKnowledge(run);

      assertEquals(tables, ["agent_knowledge_items"]);
      assertEquals(filters, [
        ["tenant_id", "t1"],
        ["agent_id", "a1"],
      ]);
      assertStringIncludes(run.systemPrompt, "### שעות פעילות\nא-ה 9:00-18:00");
    },
  );

  await t.step(
    "leaves the prompt as it was when there is nothing",
    async () => {
      const { run } = fakeRun([]);

      await appendRunAgentKnowledge(run);

      assertEquals(run.systemPrompt, "base");
    },
  );

  await t.step("goes on without knowledge when the read fails", async () => {
    const { run } = fakeRun([], { message: "boom" });

    await appendRunAgentKnowledge(run);

    assertEquals(run.systemPrompt, "base");
  });
});

Deno.test("knowledgePromptSection", async (t) => {
  await t.step("keeps a link's URL and skips an empty item", () => {
    const section = knowledgePromptSection([
      { title: "מחירון", content: null, kind: "link", url: "https://x.co.il" },
      { title: "ריק", content: "  ", kind: "note", url: null },
    ]);

    assertStringIncludes(section, "### מחירון\nקישור: https://x.co.il");
    assertEquals(section.includes("ריק"), false);
  });

  await t.step(
    "skips an item past the limit and keeps smaller older ones",
    () => {
      const section = knowledgePromptSection([
        {
          title: "גדול",
          content: "א".repeat(KNOWLEDGE_CHAR_LIMIT),
          kind: "note",
          url: null,
        },
        { title: "קטן", content: "שעות פעילות", kind: "note", url: null },
      ]);

      assertEquals(section.includes("### גדול"), false);
      assertStringIncludes(section, "### קטן");
    },
  );

  await t.step("counts the heading in the limit", () => {
    const section = knowledgePromptSection([
      {
        title: "ראשון",
        content: "א".repeat(KNOWLEDGE_CHAR_LIMIT - 20),
        kind: "note",
        url: null,
      },
    ]);

    assertEquals(section, "");
  });
});
