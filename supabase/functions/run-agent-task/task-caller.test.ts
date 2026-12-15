import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { taskCallerDenied } from "./task-caller.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const MEMBER = "33333333-3333-4333-8333-333333333333";
const OUTSIDER = "44444444-4444-4444-8444-444444444444";
const ADMIN = "55555555-5555-4555-8555-555555555555";
const AGENT = "66666666-6666-4666-8666-666666666666";

/** Fake client: tenant_users rows, is_super_admin rpc, a non-Carmen agent. */
function fakeDb(calls: Array<string>) {
  return {
    from(table: string) {
      calls.push(table);
      const filters: Record<string, unknown> = {};
      const q = {
        select: () => q,
        limit: () => q,
        order: () => q,
        eq(col: string, val: unknown) {
          filters[col] = val;
          return q;
        },
        maybeSingle: async () => ({
          data:
            table === "ai_agents"
              ? {
                  id: AGENT,
                  name: "Helper",
                  tenant_id: TENANT,
                  is_carmen: false,
                }
              : null,
          error: null,
        }),
        then(resolve: (v: unknown) => void) {
          const member =
            table === "tenant_users" &&
            filters.tenant_id === TENANT &&
            filters.user_id === MEMBER;
          resolve({ data: member ? [{ user_id: MEMBER }] : [], error: null });
        },
      };
      return q;
    },
    rpc(name: string, args: { _user_id: string }) {
      calls.push(`rpc:${name}`);
      return Promise.resolve({ data: args._user_id === ADMIN, error: null });
    },
  };
}

async function run(
  auth: { kind: "user" | "service"; userId: string | null },
  tenant: string | null,
) {
  const calls: Array<string> = [];
  // deno-lint-ignore no-explicit-any
  const res = await taskCallerDenied(fakeDb(calls) as any, auth, {
    tenant_id: tenant,
    agent_id: AGENT,
  });
  return { res, calls };
}

Deno.test(
  "taskCallerDenied: tenant membership for signed-in users",
  async (t) => {
    await t.step("member of the task's tenant passes", async () => {
      const { res } = await run({ kind: "user", userId: MEMBER }, TENANT);
      assertStrictEquals(res, null);
    });
    await t.step("user of another tenant gets 403", async () => {
      const { res } = await run({ kind: "user", userId: OUTSIDER }, TENANT);
      assertEquals(res?.status, 403);
      assertEquals(
        (await res!.json()).error,
        "Not a member of this organization",
      );
    });
    await t.step(
      "member of a different tenant than the task's gets 403",
      async () => {
        const { res } = await run({ kind: "user", userId: MEMBER }, OTHER);
        assertEquals(res?.status, 403);
      },
    );
    await t.step("super admin passes", async () => {
      const { res } = await run({ kind: "user", userId: ADMIN }, OTHER);
      assertStrictEquals(res, null);
    });
    await t.step("user on a task without tenant gets 403", async () => {
      const { res, calls } = await run({ kind: "user", userId: ADMIN }, null);
      assertEquals(res?.status, 403);
      assertEquals(calls, []);
    });
    await t.step("service caller skips the membership check", async () => {
      const { res, calls } = await run(
        { kind: "service", userId: null },
        OTHER,
      );
      assertStrictEquals(res, null);
      assertEquals(calls.includes("tenant_users"), false);
    });
  },
);
