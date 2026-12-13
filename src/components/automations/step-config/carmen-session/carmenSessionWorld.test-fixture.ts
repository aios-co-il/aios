/**
 * Fake Supabase for the Carmen session characterization test: agents, groups
 * and WhatsApp connections (own, shared through integration_tenant_access and
 * the owner tenants' names). Every query is recorded in `calls`.
 */
export const calls: Array<string> = [];
export const world = { rows: 2, shared: true, fail: "" };

const own = [
  {
    id: "i-green",
    tenant_id: "tenant-1",
    integration_type: "green_api",
    settings: { display_name: "ראשי" },
    user_id: "u-1",
    instance_id: "71",
    display_name: null,
  },
  {
    id: "i-manus",
    tenant_id: "tenant-1",
    integration_type: "manus_wa",
    settings: null,
    user_id: "u-2",
    instance_id: "72",
    display_name: "מאנוס משרד",
  },
  {
    id: "i-meta",
    tenant_id: "tenant-1",
    integration_type: "meta_whatsapp",
    settings: { display_phone_number: "97250" },
    user_id: null,
    instance_id: null,
    display_name: null,
  },
];
const shared = [
  {
    id: "s-1",
    tenant_id: "tenant-2",
    integration_type: "green_api",
    settings: { phone_number: "9725" },
    user_id: null,
    instance_id: "91",
    display_name: null,
  },
  {
    id: "s-2",
    tenant_id: "tenant-3",
    integration_type: "manus_wa",
    settings: { instance_id: "88" },
    user_id: null,
    instance_id: "92",
    display_name: null,
  },
];
const tables: Record<string, Array<unknown>> = {
  ai_agents: [
    { id: "a-1", name: "כרמן" },
    { id: "a-2", name: "לילו" },
  ],
  whatsapp_groups: [
    { id: "g-1", group_name: "לקוחות", group_chat_id: "1@g.us" },
    { id: "g-2", group_name: "צוות", group_chat_id: null },
    { id: "g-3", group_name: "Alpha", group_chat_id: "3@g.us" },
  ],
  integration_tenant_access: [
    { integration_id: "s-1" },
    { integration_id: "s-2" },
  ],
  tenants: [{ id: "tenant-2", name: "שותף" }],
};

function rows(table: string, ops: Array<string>) {
  if (table === "integration_tenant_access" && !world.shared) {
    return [];
  }
  const all =
    table === "tenant_integrations"
      ? ops.some((op) => op.startsWith('in(["id"'))
        ? shared
        : own
      : (tables[table] ?? []);
  return world.rows === 0 ? [] : world.rows === 1 ? all.slice(0, 1) : all;
}

function chain(table: string) {
  const ops: Array<string> = [];
  const proxy: unknown = new Proxy(
    {},
    {
      get(_obj, prop: string) {
        if (prop === "then") {
          return (resolve: (value: unknown) => void) => {
            calls.push(`${table} ${ops.join(".")}`);
            resolve(
              world.fail === table
                ? { data: null, error: { message: "boom" } }
                : { data: rows(table, ops), error: null },
            );
          };
        }
        return (...args: Array<unknown>) => {
          ops.push(`${prop}(${JSON.stringify(args)})`);
          return proxy;
        };
      },
    },
  );
  return proxy;
}

export const fakeSupabase = { from: (table: string) => chain(table) };
