import { assertEquals } from "jsr:@std/assert@1";
import { type Ctx, memoryTool } from "./store.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const DANI: Ctx = { tenantId: TENANT, userId: "user-dani", scope: "write" };
const RAYA: Ctx = { tenantId: TENANT, userId: "user-raya", scope: "write" };

type Note = {
  tenant_id: string;
  user_id: string;
  key: string;
  content: string;
};

/** Runs the test against a tenant_pa_memory that filters and upserts as PostgREST does. */
async function withMemoryTable(
  run: (notes: Array<Note>) => Promise<void>,
): Promise<void> {
  const notes: Array<Note> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const params = new URL(String(input), "http://db.test").searchParams;
    if (init?.method === "POST") {
      const row = JSON.parse(String(init.body)) as Note;
      const unique = (params.get("on_conflict") ?? "").split(",") as Array<
        keyof Note
      >;
      const at = notes.findIndex((n) => unique.every((c) => n[c] === row[c]));
      notes.splice(at < 0 ? notes.length : at, 1, row);
      return Promise.resolve(new Response(null, { status: 201 }));
    }
    const columns = ["tenant_id", "user_id", "key"] as const;
    const rows = notes.filter((n) =>
      columns.every((c) => !params.has(c) || params.get(c) === `eq.${n[c]}`),
    );
    return Promise.resolve(Response.json(rows));
  };
  try {
    await run(notes);
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test(
  "a member's memory is not read by another member's Claude",
  async () => {
    await withMemoryTable(async () => {
      await memoryTool(DANI, "pa_memory_write", {
        key: "prefs",
        content: "dani",
      });
      assertEquals(await memoryTool(RAYA, "pa_memory_read", {}), []);
      assertEquals(
        await memoryTool(RAYA, "pa_memory_read", { key: "prefs" }),
        [],
      );
    });
  },
);

Deno.test("two members keep their own note under the same key", async () => {
  await withMemoryTable(async (notes) => {
    await memoryTool(DANI, "pa_memory_write", {
      key: "prefs",
      content: "dani",
    });
    await memoryTool(RAYA, "pa_memory_write", {
      key: "prefs",
      content: "raya",
    });
    await memoryTool(DANI, "pa_memory_write", { key: "prefs", content: "new" });
    assertEquals(
      notes.map((n) => [n.user_id, n.content]),
      [
        ["user-dani", "new"],
        ["user-raya", "raya"],
      ],
    );
  });
});
