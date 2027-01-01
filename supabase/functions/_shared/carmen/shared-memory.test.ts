import {
  assertEquals,
  assertMatch,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import {
  loadSharedMemory,
  type SharedMemoryItem,
  sharedMemoryPromptSection,
} from "./shared-memory.ts";
import { RELEASE_KEY } from "./shared-memory-groups.ts";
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
    order: () => Promise.resolve(result),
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

  await t.step("shows open and finished work first, each with its age", () => {
    const text = sharedMemoryPromptSection(
      [
        { ...item("medium", "סבב וואטסאפ", 60 * 48), key: "open.round" },
        { ...item("short", "PR 12 מוזג", 30), key: "done.pr-12" },
      ],
      NOW,
    );

    assertStringIncludes(text, "- [לילו] סבב וואטסאפ (עודכן לפני 2 ימים)");
    assertStringIncludes(text, "הסתיים ביממה וחצי האחרונות:");
    assertStringIncludes(text, "- [לילו] PR 12 מוזג (עודכן לפני 30 דק')");
  });

  await t.step("never lets a status question rest on memory alone", () => {
    const text = sharedMemoryPromptSection([item("short", "א")], NOW);

    assertStringIncludes(text, "על שאלה מה פתוח");
    assertStringIncludes(text, "בדקי את המצב החי לפני שאת עונה");
  });

  await t.step("stops before the prompt grows too long", () => {
    const many = Array.from({ length: 200 }, (_, i) =>
      item("medium", `${i}`.padEnd(900, "א")),
    );

    const text = sharedMemoryPromptSection(many, NOW);

    assertEquals(text.length < 9200, true);
    assertMatch(text, /ועוד \d+ פריטים שמורים שלא מופיעים כאן/);
  });

  await t.step("never shows open work nobody updated as open", () => {
    const text = sharedMemoryPromptSection(
      [
        { ...item("medium", "מחכה להילה", 60), key: "open.hila" },
        { ...item("medium", "כפתור חדש", 60 * 80), key: "open.button" },
      ],
      NOW,
    );

    const [open, stale] = text.split("אולי כבר נסגר (לבדוק");
    assertStringIncludes(open, "מחכה להילה");
    assertEquals(open.includes("כפתור חדש"), false);
    assertStringIncludes(stale, "כפתור חדש");
    assertStringIncludes(stale, "לפני שבדקת");
  });

  await t.step(
    "gives each open item a line before any gets its full text",
    () => {
      const open = Array.from({ length: 30 }, (_, i) => ({
        ...item("medium", `עבודה ${i}.`.padEnd(450, "א"), 60),
        key: `open.work-${i}`,
      }));

      const text = sharedMemoryPromptSection(open, NOW);

      for (const { content } of open) {
        assertStringIncludes(text, content.slice(0, 9));
      }
      assertEquals(text.length < 9200, true);
    },
  );

  await t.step(
    "keeps the lasting rules when open work fills the prompt",
    () => {
      const open = Array.from({ length: 30 }, (_, i) => ({
        ...item("medium", `עבודה ${i}`.padEnd(450, "א")),
        key: `open.work-${i}`,
      }));

      const text = sharedMemoryPromptSection(
        [...open, { ...item("long", "לקחת יוזמה"), key: "rules.initiative" }],
        NOW,
      );

      assertStringIncludes(text, "לקחת יוזמה");
      assertStringIncludes(text, "עבודה 0");
      assertEquals(text.length < 9200, true);
    },
  );

  await t.step("always shows the last release, answered on the spot", () => {
    const open = Array.from({ length: 30 }, (_, i) => ({
      ...item("medium", `עבודה ${i}`.padEnd(450, "א")),
      key: `open.work-${i}`,
    }));
    const release = {
      ...item("medium", "שחרור 17: חיוג חסוי", 60 * 72),
      key: RELEASE_KEY,
    };

    const text = sharedMemoryPromptSection([...open, release], NOW);

    assertStringIncludes(text, "- [לילו] שחרור 17: חיוג חסוי (עודכן לפני 3");
    assertStringIncludes(text, "עני מיד מפריט השחרור האחרון");
    assertEquals(text.length < 9200, true);
  });

  await t.step("answers from a fresh WhatsApp round, past open work", () => {
    const open = Array.from({ length: 30 }, (_, i) => ({
      ...item("medium", `עבודה ${i}`.padEnd(450, "א")),
      key: `open.work-${i}`,
    }));
    /** The prompt with a WhatsApp round saved `minutes` ago. */
    function promptWithRound(minutes: number): string {
      const round = {
        ...item("short", "נבדק עד 21:20. הילה מחכה", minutes),
        key: "daily.whatsapp",
      };
      return sharedMemoryPromptSection([...open, round], NOW);
    }

    assertStringIncludes(promptWithRound(40), "הילה מחכה (עודכן לפני 40 דק'");
    assertStringIncludes(promptWithRound(40), "עני ממנו מיד");
    assertStringIncludes(promptWithRound(180), "הילה מחכה (עודכן לפני 3 שע'");
    assertEquals(promptWithRound(180).includes("עני ממנו מיד"), false);
  });

  await t.step("says nothing about a release when none is saved", () => {
    const text = sharedMemoryPromptSection([item("short", "א")], NOW);

    assertEquals(text.includes("פריט השחרור האחרון"), false);
  });
});

Deno.test("loadSharedMemory", async (t) => {
  await t.step("reads one user's live items, open work first", async () => {
    const { db, filters } = fakeDb({
      data: [
        item("short", "א"),
        item("long", "ב"),
        { ...item("medium", "ג"), key: "open.x" },
        { ...item("short", "ד"), key: "done.y" },
        { ...item("medium", "ה"), key: RELEASE_KEY },
      ],
      error: null,
    });

    const items = await loadSharedMemory(db, "t1", "u1", NOW);

    assertEquals(
      items.map((i) => i.content),
      ["ה", "ג", "ד", "ב", "א"],
    );
    assertEquals(filters, [
      "tenant_id=t1",
      "user_id=u1",
      `expires_at.is.null,expires_at.gt.${NOW.toISOString()}`,
    ]);
  });

  await t.step("puts rules and people before other lasting notes", async () => {
    const { db } = fakeDb({
      data: [
        { ...item("long", "מחקר"), key: "research.video" },
        { ...item("long", "כלל"), key: "rules.initiative" },
      ],
      error: null,
    });

    const items = await loadSharedMemory(db, "t1", "u1", NOW);

    assertEquals(
      items.map((i) => i.content),
      ["כלל", "מחקר"],
    );
  });

  await t.step("returns nothing when the read fails", async () => {
    const { db } = fakeDb({ data: null, error: { message: "boom" } });

    assertEquals(await loadSharedMemory(db, "t1", "u1", NOW), []);
  });
});
