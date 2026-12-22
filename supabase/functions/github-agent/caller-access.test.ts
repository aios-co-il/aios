// Who may use github-agent for a tenant (caller-access.ts).
import { assertEquals } from "jsr:@std/assert@1";
import { callerDenied } from "./caller-access.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

type World = { member: boolean; owner: boolean; superAdmin: boolean };

function fakeDb(w: World) {
  const query = (rows: Array<unknown>) => {
    const q = {
      select: () => q,
      eq: () => q,
      in: () => q,
      limit: () => Promise.resolve({ data: rows, error: null }),
    };
    return q;
  };
  return {
    from: (table: string) =>
      query(
        table === "tenant_users"
          ? w.member
            ? [{ user_id: USER }]
            : []
          : w.owner
            ? [{ role: "owner" }]
            : [],
      ),
    rpc: () => Promise.resolve({ data: w.superAdmin, error: null }),
  };
}

async function status(w: World, action: string, user: string | null = USER) {
  const res = await callerDenied(fakeDb(w) as never, TENANT, user, action);
  return res?.status ?? 200;
}

const NONE = { member: false, owner: false, superAdmin: false };
const MEMBER = { member: true, owner: false, superAdmin: false };
const OWNER = { member: true, owner: true, superAdmin: false };
const SUPER = { member: false, owner: false, superAdmin: true };

Deno.test("an internal call carries no user and is allowed", async () => {
  assertEquals(await status(NONE, "approve_action", null), 200);
});

Deno.test("service-role admin actions are logged at info", async () => {
  const orig = console.log;
  const lines: Array<string> = [];
  console.log = (...a: Array<unknown>) => lines.push(String(a[0]));
  try {
    assertEquals(await status(NONE, "approve_action", null), 200);
    assertEquals(
      lines.some((l) => l.includes("service-role")),
      true,
    );
  } finally {
    console.log = orig;
  }
});

Deno.test("a user outside the tenant is refused every action", async () => {
  for (const a of ["chat_support", "check_permissions", "approve_action"]) {
    assertEquals(await status(NONE, a), 403);
  }
});

Deno.test("a member may chat and analyze but not approve or fix", async () => {
  assertEquals(await status(MEMBER, "chat_support"), 200);
  assertEquals(await status(MEMBER, "analyze_error"), 200);
  for (const a of ["approve_action", "reject_action", "fix_code"]) {
    assertEquals(await status(MEMBER, a), 403);
  }
});

Deno.test("the tenant's owner and a super admin may approve", async () => {
  assertEquals(await status(OWNER, "approve_action"), 200);
  assertEquals(await status(OWNER, "fix_code"), 200);
  assertEquals(await status(SUPER, "reject_action"), 200);
});
