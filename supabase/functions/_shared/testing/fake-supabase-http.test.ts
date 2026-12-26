import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import { fakeSupabaseHttp } from "./fake-supabase-http.ts";

const SUPABASE_URL = "https://this-project.supabase.co";

/** GET /rest/v1/tasks with this query string, over three task rows. */
async function tasks(query: string) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tasks: [
        { id: "a", due: "2026-10-01", agent: null },
        { id: "b", due: "2026-10-20", agent: "carmen" },
        { id: "c", due: "2026-11-01", agent: "carmen" },
      ],
    },
  });
  const res = await http.fetch(`${SUPABASE_URL}/rest/v1/tasks?${query}`);
  const rows: Array<{ id: string }> = await res.json();
  return rows.map((row) => row.id);
}

Deno.test("fakeSupabaseHttp", async (t) => {
  await t.step("applies range filters and not. negation", async () => {
    assertEquals(await tasks("due=lt.2026-10-28"), ["a", "b"]);
    assertEquals(await tasks("due=gte.2026-10-20&agent=not.is.null"), [
      "b",
      "c",
    ]);
  });

  await t.step("applies like. patterns", async () => {
    assertEquals(await tasks("due=like.%25-10-%25"), ["a", "b"]);
    assertEquals(await tasks("agent=like.carm*"), ["b", "c"]);
  });

  await t.step(
    "stateful: inserts append over defaults, deletes remove and answer their rows",
    async () => {
      const tables = { notes: [{ id: "a", body: "old" }] };
      const http = fakeSupabaseHttp({
        supabaseUrl: SUPABASE_URL,
        tables,
        stateful: true,
        defaults: { notes: () => ({ kind: "default", body: "unset" }) },
      });
      const rows = { prefer: "return=representation" };
      await http.fetch(`${SUPABASE_URL}/rest/v1/notes`, {
        method: "POST",
        headers: rows,
        body: JSON.stringify({ id: "b", body: "new" }),
      });
      assertEquals(tables.notes, [
        { id: "a", body: "old" },
        { id: "b", body: "new", kind: "default" },
      ]);
      const deleted = await http.fetch(
        `${SUPABASE_URL}/rest/v1/notes?id=eq.a`,
        {
          method: "DELETE",
          headers: rows,
        },
      );
      assertEquals(await deleted.json(), [{ id: "a", body: "old" }]);
      assertEquals(
        tables.notes.map((row) => row.id),
        ["b"],
      );
    },
  );

  await t.step("an operator it does not model throws", async () => {
    await assertRejects(
      () => tasks("title=ilike.*report*"),
      Error,
      'unsupported filter "ilike.*report*"',
    );
  });

  await t.step(
    "a .single() read gets one object, or 406 when not exactly one row",
    async () => {
      const http = fakeSupabaseHttp({
        supabaseUrl: SUPABASE_URL,
        tables: { tasks: [{ id: "a" }, { id: "b" }] },
      });
      const single = { accept: "application/vnd.pgrst.object+json" };
      const one = await http.fetch(`${SUPABASE_URL}/rest/v1/tasks?id=eq.a`, {
        headers: single,
      });
      assertEquals(await one.json(), { id: "a" });
      const two = await http.fetch(`${SUPABASE_URL}/rest/v1/tasks`, {
        headers: single,
      });
      assertEquals(two.status, 406);
    },
  );
});

Deno.test(
  "REST fixture OR preserves tenant/global alternatives and conjunctive filters",
  async () => {
    const origin = "https://filters.test";
    const http = fakeSupabaseHttp({
      supabaseUrl: origin,
      tables: {
        tools: [
          { id: "own", tenant_id: "mine", enabled: true },
          { id: "global", tenant_id: null, enabled: true },
          { id: "foreign", tenant_id: "other", enabled: true },
          { id: "disabled", tenant_id: "mine", enabled: false },
        ],
      },
    });
    const url = new URL(`${origin}/rest/v1/tools`);
    url.searchParams.set("or", "(tenant_id.eq.mine,tenant_id.is.null)");
    url.searchParams.set("enabled", "eq.true");
    const response = await http.fetch(url);

    assertEquals(await response.json(), [
      { id: "own", tenant_id: "mine", enabled: true },
      { id: "global", tenant_id: null, enabled: true },
    ]);
    url.searchParams.set(
      "or",
      "(tenant_id.eq.mine,tenant_id.unsupported.other)",
    );

    await assertRejects(() => http.fetch(url), Error, "unsupported filter");
  },
);
