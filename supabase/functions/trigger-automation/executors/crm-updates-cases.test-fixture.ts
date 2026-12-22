// Seeded cases for crm-updates' characterization test: the step settings,
// the automation data, what each table and the client-card RPC answer, and
// a logging fake client.
export function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

export function config(r: () => number): Record<string, unknown> {
  return {
    update_template: pick(r, [
      undefined,
      "",
      "{{company_name}} {{name}}: {{status}} {{leads_link}}",
      "Lead {{company_name}} moved to {{status}}",
      "Lead {{company_name}} moved to {{status}}",
      "Client {{name}} – {{phone}} {{clients_link}}",
    ]),
  };
}

export function data(r: () => number): Record<string, unknown> {
  return {
    lead_id: pick(r, [undefined, "lead-1"]),
    id: pick(r, [undefined, "lead-2"]),
    client_id: pick(r, [undefined, CLIENT, CLIENT, "not-a-uuid"]),
    user_id: pick(r, [undefined, "user-data"]),
    status: pick(r, [undefined, "won"]),
    company_name: pick(r, [undefined, "Data Co"]),
    name: pick(r, [undefined, "Data Name"]),
  };
}

export const TENANT = "11111111-1111-4111-8111-111111111111";
const CLIENT = "22222222-2222-4222-8222-222222222222";

type Answer = { data: unknown; error: unknown };

export function world(r: () => number): Record<string, Answer> {
  return {
    tenants: { data: pick(r, [{ slug: "acme" }, null]), error: null },
    leads: {
      data: pick(r, [
        {
          id: "lead-x",
          company_name: "Acme",
          phone: "050",
          status: "contacted",
        },
        null,
      ]),
      error: null,
    },
    clients: {
      data: pick(r, [
        { id: CLIENT, name: "Beta", phone: "052", status: "active" },
        null,
      ]),
      error: null,
    },
    user_roles: { data: pick(r, [{ user_id: "owner-1" }, null]), error: null },
    lead_updates: pick(r, [
      { data: { id: "upd-1" }, error: null },
      { data: null, error: { message: "denied" } },
    ]),
    rpc: pick(r, [
      {
        data: [
          {
            entry_id: "entry-1",
            inserted: true,
            attributed_user_id: "camp-user",
            attribution: "campaigner",
          },
        ],
        error: null,
      },
      {
        data: {
          entry_id: "entry-3",
          inserted: false,
          attributed_user_id: "owner-1",
          attribution: "owner",
        },
        error: null,
      },
      { data: { id: "entry-2" }, error: null },
      { data: null, error: { code: "42501", message: "not in tenant" } },
      { data: null, error: { code: "P0001", message: "" } },
    ]),
  };
}

export function fakeClient(
  tables: Record<string, Answer>,
  log: Array<unknown>,
) {
  return {
    rpc(name: string, args: unknown) {
      log.push({ rpc: name, args });
      return Promise.resolve(tables.rpc);
    },
    from(table: string) {
      const ops: Array<unknown> = [];
      log.push({ table, ops });
      const chain: Record<string, unknown> = {};
      for (const op of ["select", "eq", "limit", "insert"]) {
        chain[op] = (...args: Array<unknown>) => {
          ops.push([op, ...args]);
          return chain;
        };
      }
      for (const op of ["single", "maybeSingle"]) {
        chain[op] = () => {
          ops.push([op]);
          return Promise.resolve(tables[table]);
        };
      }
      return chain;
    },
  };
}
