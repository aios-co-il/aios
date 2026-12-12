import { assertEquals } from "jsr:@std/assert@1";
import { calendarTokenCandidates } from "./token-candidates.ts";

type Row = Record<string, unknown>;

/** A small admin fake: answers each table from rows, honouring eq/in/ilike filters. */
function fakeAdmin(tables: Record<string, Array<Row>>) {
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      const chain = {
        select: () => chain,
        limit(n: number) {
          rows = rows.slice(0, n);
          return chain;
        },
        eq(col: string, v: unknown) {
          rows = rows.filter((r) => r[col] === v);
          return chain;
        },
        in(col: string, vs: Array<unknown>) {
          rows = rows.filter((r) => vs.includes(r[col]));
          return chain;
        },
        ilike(col: string, pattern: string) {
          const re = new RegExp(
            `^${pattern
              .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
              .replace(/%/g, ".*")
              .replace(/_/g, ".")}$`,
            "i",
          );
          rows = rows.filter((r) => re.test(String(r[col] ?? "")));
          return chain;
        },
        maybeSingle: () =>
          Promise.resolve({
            data: rows.length === 1 ? rows[0] : null,
            error: null,
          }),
        then: (ok: (v: unknown) => unknown) =>
          Promise.resolve({ data: rows, error: null }).then(ok),
      };
      return chain;
    },
  };
}

function token(userId: string, email: string): Row {
  return {
    user_id: userId,
    access_token: `at-${userId}`,
    refresh_token: null,
    expires_at: "2099-01-01T00:00:00Z",
    google_email: email,
    needs_reconnect: false,
  };
}

const tables = {
  tenant_users: [{ user_id: "own", tenant_id: "ten1" }],
  campaigners: [],
  profiles: [],
  calendar_tokens: [token("own", "Own@Team.co"), token("other", "host@x.co")],
};

Deno.test(
  "a host email of a user outside the tenant adds no token",
  async () => {
    const tokens = await calendarTokenCandidates(fakeAdmin(tables), {
      tenantId: "ten1",
      hostEmail: "host@x.co",
    });
    assertEquals(
      tokens.map((t) => t.user_id),
      ["own"],
    );
  },
);

Deno.test("a host email with wildcards matches no token", async () => {
  const tokens = await calendarTokenCandidates(fakeAdmin(tables), {
    tenantId: "ten1",
    hostEmail: "%@x.co",
  });
  assertEquals(
    tokens.map((t) => t.user_id),
    ["own"],
  );
});

Deno.test(
  "the tenant user's own host token still matches, case-insensitively",
  async () => {
    const many = Array.from({ length: 31 }, (_, i) => ({
      user_id: `u${i}`,
      tenant_id: "ten1",
    }));
    const tokens = await calendarTokenCandidates(
      fakeAdmin({
        ...tables,
        tenant_users: many,
        calendar_tokens: [token("u30", "own@team.co")],
      }),
      { tenantId: "ten1", hostEmail: " OWN@team.co " },
    );
    assertEquals(
      tokens.map((t) => t.user_id),
      ["u30"],
    );
  },
);
