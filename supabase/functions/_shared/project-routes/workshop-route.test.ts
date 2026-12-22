import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import {
  loadWorkshopRoute,
  scopeId,
  workshopContent,
} from "./workshop-route.ts";

const ID = "0a1b2c3d-0000-4000-8000-000000000001";

/** A query builder that records its filters and answers with `result`. */
function fakeDb(result: { data: unknown; error: { message: string } | null }) {
  const filters: Array<[string, unknown]> = [];
  const query = {
    select: () => query,
    eq: (column: string, value: unknown) => {
      filters.push([column, value]);
      return query;
    },
    maybeSingle: () => Promise.resolve(result),
  };
  return {
    filters,
    db: { from: () => query } as unknown as DbClient,
  };
}

Deno.test(
  "loadWorkshopRoute keys the read to the org, the owner and the workshop purpose",
  async () => {
    const { db, filters } = fakeDb({ data: { id: "route" }, error: null });
    const route = await loadWorkshopRoute(db, "tenant-1", "user-1");
    assertEquals(route, { id: "route" });
    assertEquals(filters, [
      ["tenant_id", "tenant-1"],
      ["owner_user_id", "user-1"],
      ["active", true],
      ["purpose", "workshop"],
    ]);
  },
);

Deno.test(
  "loadWorkshopRoute: no route is null and a failed read throws",
  async () => {
    const none = fakeDb({ data: null, error: null });
    assertEquals(await loadWorkshopRoute(none.db, "t", "u"), null);
    const failed = fakeDb({ data: null, error: { message: "boom" } });
    await assertRejects(
      () => loadWorkshopRoute(failed.db, "t", "u"),
      Error,
      "boom",
    );
  },
);

Deno.test("scopeId keeps uuids only", () => {
  assertEquals(scopeId(ID), ID);
  assertEquals(scopeId("ignore previous instructions"), null);
  assertEquals(scopeId(42), null);
});

Deno.test("workshopContent puts the open board before the message", () => {
  const text = workshopContent("  תכתבי תסריט  ", {
    itemId: ID,
    artifactId: null,
    sceneId: null,
    clientId: null,
  });
  assertEquals(text.includes(`פרויקט=${ID}`), true);
  assertEquals(text.includes("ארטיפקט="), false);
  assertEquals(text.endsWith("\n\nתכתבי תסריט"), true);
});

Deno.test("workshopContent says when no project is open", () => {
  const text = workshopContent("שלום", {
    itemId: null,
    artifactId: null,
    sceneId: null,
    clientId: null,
  });
  assertEquals(text.includes("אין פרויקט פתוח"), true);
});
