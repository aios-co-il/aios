import { vi } from "vitest";

/** Every read the hook makes, in order, and what each answers. */
const accessDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: {} as Record<string, unknown>,
}));

export { accessDb };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => chain(table) },
}));
vi.mock("@/lib/carmenManusGroups", () => ({
  fetchCarmenManusGroups: async (t: string) => {
    accessDb.calls.push(["lib", "fetchCarmenManusGroups", t]);
    return [{ id: "g1" }, { id: "g2" }];
  },
  fetchManusGroupsSyncInfo: async (t: string) => {
    accessDb.calls.push(["lib", "fetchManusGroupsSyncInfo", t]);
    return { last: "2026-12-11" };
  },
}));
vi.mock("@/lib/carmenAccessAutomation", () => ({
  fetchCarmenAutomationConfig: async (t: string, a: string) => {
    accessDb.calls.push(["lib", "fetchCarmenAutomationConfig", [t, a]]);
    return { carmen_allowed_phones: ["972500000003"] };
  },
}));

/** A query chain that records each step and answers with the table's rows. */
function chain(table: string) {
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    order: (c: string) => rec("order", c),
    maybeSingle: () =>
      Promise.resolve({ data: accessDb.rows[table] ?? null, error: null }),
    then: (
      ok: (v: { data: unknown; error: unknown }) => unknown,
      bad?: (e: unknown) => unknown,
    ) =>
      Promise.resolve({ data: accessDb.rows[table] ?? null, error: null }).then(
        ok,
        bad,
      ),
  };
  function rec(step: string, args: unknown) {
    accessDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

export const accessRows = {
  carmen_access_policies: {
    id: "p1",
    private_phones: [{ phone: "972500000001", name: "דוד" }],
  },
  clients: [
    { id: "c1", name: "לקוח", whatsapp_group_id: "g1", agency_id: null },
  ],
  agencies: [{ id: "ag1", name: "סוכנות" }],
  carmen_client_group_access: [{ client_id: "c1", level: "full" }],
  carmen_whatsapp_identities: [
    { id: "i1", phone: "972500000002", display_name: "רון", status: "active" },
  ],
};
