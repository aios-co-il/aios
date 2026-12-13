import { vi } from "vitest";

/** Every call the editor makes at the Supabase boundary, in order. */
const identityDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  tenantId: "tenant-a" as string | null,
  latest: { metadata: { other: 1 } } as unknown,
  invoke: { data: null, error: null } as { data: unknown; error: unknown },
  fail: "" as string,
}));

export { identityDb };

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: identityDb.tenantId }),
}));
vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({ image: "https://cdn/identity.png" }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => identityDb.calls.push(["toast", "success", m]),
    error: (m: string) => identityDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    functions: {
      invoke: (name: string, opts: unknown) => {
        identityDb.calls.push(["invoke", name, opts]);
        return Promise.resolve(identityDb.invoke);
      },
    },
  },
}));

/** A query chain that records each step; single() answers per operation. */
function chain(table: string) {
  let op = "select";
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    update: (p: unknown) => {
      op = "update";
      return rec("update", p);
    },
    single: () => {
      rec("single", null);
      const error = identityDb.fail === op ? new Error(`${op} failed`) : null;
      return Promise.resolve({
        data: op === "select" ? identityDb.latest : { id: "agent-a" },
        error,
      });
    },
  };
  function rec(step: string, args: unknown) {
    identityDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

export const identityAgent = {
  id: "agent-a",
  tenant_id: "tenant-a",
  name: "כרמן",
  metadata: {
    visual_identity: {
      displayName: "כרמנית",
      avatarUrl: "https://cdn/a.png",
      prompt: "דמות",
    },
  },
};
