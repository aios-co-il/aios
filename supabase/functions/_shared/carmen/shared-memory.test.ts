import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  dailyItems,
  fitContent,
  loadSharedMemory,
  type SharedMemoryItem,
  sharedMemoryPromptSection,
} from "./shared-memory.ts";
import type { DbClient } from "../supabase-clients.ts";

const NOW = new Date("2026-12-08T20:00:00Z");

/** An item updated `minutes` before NOW. */
function item(
  scope: SharedMemoryItem["scope"],
  content: string,
  minutes = 0,
): SharedMemoryItem {
  return {
    scope,
    key: content,
    content,
    source_label: "לילו",
    updated_at: new Date(NOW.getTime() - minutes * 60000).toISOString(),
  };
}

/** A client whose carmen_shared_memory read records its filters and returns `result`. */
function fakeDb(result: { data: unknown; error: { message: string } | null }) {
  const filters: Array<string> = [];
  const query = {
    select: () => query,
    eq: (column: string, value: string) => {
      filters.push(`${column}=${value}`);
      return query;
    },
    or: (filter: string) => {
      filters.push(filter);
      return query;
    },
    order: () => query,
    limit: () => Promise.resolve(result),
  };
  const db = { from: () => query } as unknown as DbClient;
  return { db, filters };
}

Deno.test("sharedMemoryPromptSection", async (t) => {
  await t.step("is empty without items", () => {
    assertEquals(sharedMemoryPromptSection([], NOW), "");
  });

  await t.step("groups items by horizon and dates the short ones", () => {
    const text = sharedMemoryPromptSection(
      [item("long", "שורות קצרות בוואטסאפ"), item("short", "פגישה ב-10", 90)],
      NOW,
    );

    assertStringIncludes(text, "קבוע (העדפות, אנשים, כללים):");
    assertStringIncludes(text, "- [לילו] שורות קצרות בוואטסאפ");
    assertStringIncludes(text, "- [לילו] פגישה ב-10 (עודכן לפני 2 שע')");
    assertStringIncludes(text, "במקום להעביר לפרויקט");
  });

  await t.step("stops before the prompt grows too long", () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      item("medium", `${i}`.padEnd(900, "א")),
    );

    const text = sharedMemoryPromptSection(many, NOW);

    assertEquals(text.length < 7000, true);
  });
});

Deno.test("loadSharedMemory", async (t) => {
  await t.step("reads one user's live items, lasting ones first", async () => {
    const { db, filters } = fakeDb({
      data: [item("short", "א"), item("long", "ב"), item("medium", "ג")],
      error: null,
    });

    const items = await loadSharedMemory(db, "t1", "u1", NOW);

    assertEquals(
      items.map((i) => i.scope),
      ["long", "medium", "short"],
    );
    assertEquals(filters, [
      "tenant_id=t1",
      "user_id=u1",
      `expires_at.is.null,expires_at.gt.${NOW.toISOString()}`,
    ]);
  });

  await t.step("returns nothing when the read fails", async () => {
    const { db } = fakeDb({ data: null, error: { message: "boom" } });

    assertEquals(await loadSharedMemory(db, "t1", "u1", NOW), []);
  });
});

Deno.test("fitContent keeps whole lines under the table's limit", () => {
  const short = "שורה אחת";
  assertEquals(fitContent(`  ${short}  `), short);
  const long = Array.from(
    { length: 80 },
    (_, i) => `שורה ${i} ${"x".repeat(20)}`,
  ).join("\n");
  const fitted = fitContent(long);
  assertEquals(fitted.length <= 1000, true);
  assertEquals(fitted.endsWith("\n…"), true);
  assertEquals(long.startsWith(fitted.slice(0, -2)), true);
});

Deno.test("dailyItems keeps the daily keys, newest first", () => {
  const item = (key: string, updated_at: string) => ({
    scope: "short" as const,
    key,
    content: key,
    source_label: "כרמן",
    updated_at,
  });
  assertEquals(
    dailyItems([
      item("daily.pulse", "2026-12-10T05:00:00Z"),
      item("prefs.format", "2026-12-10T07:00:00Z"),
      item("daily.morning-brief", "2026-12-10T06:00:00Z"),
    ]).map((entry) => entry.key),
    ["daily.morning-brief", "daily.pulse"],
  );
});
