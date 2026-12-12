// The table's stored Facebook connection is used only when the table's
// tenant may use it (own or shared); otherwise the tenant's own connection.
import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import { resolveFacebookToken } from "./table-token.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const STORED = "22222222-2222-4222-8222-222222222222";
const SOURCE = "33333333-3333-4333-8333-333333333333";

type Rows = {
  stored?: unknown;
  org?: unknown;
  any?: unknown;
  source?: unknown;
};

/** A fake admin client: rpc answers `canUse`, reads answer by query shape. */
function fakeDb(rows: Rows, canUse: boolean | "error") {
  const reads: Array<string> = [];
  const query = () => {
    const filters: Record<string, unknown> = {};
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => ((filters[k] = v), q),
      in: (k: string, v: unknown) => ((filters[k] = v), q),
      order: () => q,
      limit: () => q,
      maybeSingle: () => {
        const kind =
          filters.id === STORED
            ? "stored"
            : filters.id === SOURCE
              ? "source"
              : filters.connection_visibility
                ? "org"
                : "any";
        reads.push(kind);
        return Promise.resolve({
          data: rows[kind as keyof Rows] ?? null,
          error: null,
        });
      },
    };
    return q;
  };
  const db = {
    from: () => query(),
    rpc: () =>
      Promise.resolve(
        canUse === "error"
          ? { data: null, error: { message: "boom" } }
          : { data: canUse, error: null },
      ),
  } as unknown as DbClient;
  return { db, reads };
}

Deno.test("a stored connection the tenant may use is used", async () => {
  const { db, reads } = fakeDb({ stored: { api_key: "stored-token" } }, true);
  const token = await resolveFacebookToken(
    db,
    TENANT,
    {
      integration_id: STORED,
    },
    "test",
  );
  assertEquals([token, reads], ["stored-token", ["stored"]]);
});

Deno.test("another tenant's stored connection is never read", async () => {
  const { db, reads } = fakeDb(
    { stored: { api_key: "foreign-token" }, org: { api_key: "own-token" } },
    false,
  );
  const token = await resolveFacebookToken(
    db,
    TENANT,
    {
      integrationId: STORED,
    },
    "test",
  );
  assertEquals([token, reads], ["own-token", ["org"]]);
});

Deno.test(
  "a failed access check falls back to the tenant's connections",
  async () => {
    const { db, reads } = fakeDb({ any: { api_key: "any-token" } }, "error");
    const token = await resolveFacebookToken(
      db,
      TENANT,
      {
        integration_id: STORED,
      },
      "test",
    );
    assertEquals([token, reads], ["any-token", ["org", "any"]]);
  },
);

Deno.test(
  "a shared row without a token borrows its source's token",
  async () => {
    const { db } = fakeDb(
      {
        org: { api_key: null, shared_from_integration_id: SOURCE },
        any: { api_key: null, shared_from_integration_id: SOURCE },
        source: { api_key: "src" },
      },
      true,
    );
    assertEquals(await resolveFacebookToken(db, TENANT, {}, "test"), "src");
  },
);

Deno.test("no connection is null", async () => {
  const { db } = fakeDb({}, true);
  assertEquals(await resolveFacebookToken(db, TENANT, {}, "test"), null);
});
