import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import type { DbClient } from "../../supabase-clients.ts";
import {
  formatGrokSharedMemory,
  grokSharedMemoryContext,
} from "./grok-memory.ts";

function fakeDb(
  rows: Array<Record<string, unknown>>,
  error: { message: string } | null = null,
) {
  const filters: Array<[string, unknown]> = [];
  const chain = {
    select() {
      return chain;
    },
    eq(col: string, val: unknown) {
      filters.push([col, val]);
      return chain;
    },
    or() {
      return chain;
    },
    order() {
      return chain;
    },
    limit() {
      return Promise.resolve({ data: rows, error });
    },
  };
  return {
    filters,
    client: {
      from() {
        return chain;
      },
    } as unknown as DbClient,
  };
}

Deno.test("formatGrokSharedMemory returns empty string for no items", () => {
  assertEquals(formatGrokSharedMemory([]), "");
});

Deno.test(
  "formatGrokSharedMemory formats items with scope, source, key and content",
  () => {
    const out = formatGrokSharedMemory([
      {
        scope: "long",
        key: "pref.lang",
        content: "Hebrew first",
        source_label: "lilo",
        updated_at: "2026-12-16T05:00:00Z",
      },
      {
        scope: "short",
        key: "today.focus",
        content: "Ship shared memory",
        source_label: "cursor",
        updated_at: "2026-12-16T05:30:00Z",
      },
    ]);
    assertStringIncludes(out, "Shared Team Memory");
    assertStringIncludes(out, "- [long][lilo] pref.lang: Hebrew first");
    assertStringIncludes(
      out,
      "- [short][cursor] today.focus: Ship shared memory",
    );
  },
);

Deno.test("formatGrokSharedMemory caps output length", () => {
  const items = Array.from({ length: 30 }, (_, i) => ({
    scope: "medium" as const,
    key: `item.${i}`,
    content: "x".repeat(300),
    source_label: "lilo",
    updated_at: "2026-12-16T05:00:00Z",
  }));
  const out = formatGrokSharedMemory(items);
  assertEquals(out.length <= 4000, true);
  assertStringIncludes(out, "item.0");
});

Deno.test(
  "grokSharedMemoryContext scopes query to tenantId and userId",
  async () => {
    const db = fakeDb([
      {
        scope: "long",
        key: "team.rule",
        content: "Always verify on Staging",
        source_label: "cto",
        updated_at: "2026-12-16T05:00:00Z",
      },
    ]);
    const out = await grokSharedMemoryContext(db.client, "tenant-1", "user-1");
    assertEquals(db.filters, [
      ["tenant_id", "tenant-1"],
      ["user_id", "user-1"],
    ]);
    assertStringIncludes(out, "Always verify on Staging");
  },
);

Deno.test(
  "grokSharedMemoryContext returns empty string when tenantId or userId is missing",
  async () => {
    const db = fakeDb([]);
    assertEquals(await grokSharedMemoryContext(db.client, "", "user-1"), "");
    assertEquals(await grokSharedMemoryContext(db.client, "tenant-1", ""), "");
    assertEquals(db.filters.length, 0);
  },
);

Deno.test("grokSharedMemoryContext fails open on DB error", async () => {
  const db = fakeDb([], { message: "connection reset" });
  const out = await grokSharedMemoryContext(db.client, "tenant-1", "user-1");
  assertEquals(out, "");
});
