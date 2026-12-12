import { vi } from "vitest";

/** Every call the tab makes at the Supabase boundary, in order. */
const profilesDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: [] as Array<Record<string, unknown>>,
  tenantId: "tenant-a" as string | null,
  fail: "" as string,
}));

export { profilesDb };

vi.mock("@/contexts/TenantContext", () => ({
  useTenant: () => ({ currentTenantId: profilesDb.tenantId }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => profilesDb.calls.push(["toast", "success", m]),
    error: (m: string) => profilesDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => chain(table) },
}));

/** A query chain that records each step and answers with the profile rows. */
function chain(table: string) {
  let op = "select";
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    order: (c: string, o: unknown) => rec("order", [c, o]),
    limit: (n: number) => rec("limit", n),
    insert: (p: unknown) => write("insert", p),
    update: (p: unknown) => write("update", p),
    delete: () => write("delete", null),
    then: (
      ok: (v: { data: unknown; error: unknown }) => unknown,
      bad?: (e: unknown) => unknown,
    ) =>
      Promise.resolve({
        data: op === "select" ? profilesDb.rows : null,
        error: profilesDb.fail === op ? { message: `${op} rejected` } : null,
      }).then(ok, bad),
  };
  function write(step: string, args: unknown) {
    op = step;
    return rec(step, args);
  }
  function rec(step: string, args: unknown) {
    profilesDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

/** Profiles with and without a name and a last interaction. */
export const profileRows = [
  {
    id: "p1",
    tenant_id: "tenant-a",
    agent_id: "agent-a",
    contact_phone: "+972501111111",
    display_name: "דנה",
    profile: { traits: ["מהירה"] },
    last_interaction_at: "2026-12-10T12:00:00Z",
  },
  {
    id: "p2",
    tenant_id: "tenant-a",
    agent_id: "agent-a",
    contact_phone: "+972502222222",
    display_name: null,
    profile: {},
    last_interaction_at: null,
  },
];
