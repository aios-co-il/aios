import { vi } from "vitest";

/** Every call the tab makes at the Supabase boundary, in order. */
const accessDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: {} as Record<string, Array<Record<string, unknown>>>,
  tenantId: "tenant-a" as string | null,
  failUpdate: false,
}));

export { accessDb };

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: accessDb.tenantId }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => accessDb.calls.push(["toast", "success", m]),
    error: (m: string) => accessDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("@/lib/agentToolsCatalog", () => ({
  AGENT_TOOLS_CATALOG: [
    { name: "create_lead", label: "יצירת ליד", group: "לידים" },
    { name: "list_leads", label: "צפייה בלידים", group: "לידים" },
    { name: "create_task", label: "יצירת משימה", group: "משימות" },
    { name: "update_lead_status", label: "סטטוס ליד", group: "לידים" },
  ],
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => chain(table) },
}));

/** A query chain that records each step and answers with the table's rows. */
function chain(table: string) {
  let op = "select";
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => rec("eq", [c, v]),
    or: (f: string) => rec("or", f),
    update: (p: unknown) => {
      op = "update";
      return rec("update", p);
    },
    then: (
      ok: (v: { data: unknown; error: unknown }) => unknown,
      bad?: (e: unknown) => unknown,
    ) =>
      Promise.resolve(
        op === "update"
          ? {
              data: null,
              error: accessDb.failUpdate ? { message: "denied" } : null,
            }
          : { data: accessDb.rows[table] ?? null, error: null },
      ).then(ok, bad),
  };
  function rec(step: string, args: unknown) {
    accessDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

/** Skins with a tenant override of a global slug, a row without slug, and MCP rows. */
export const accessRows = {
  ai_skills: [
    { slug: "sales", name: "מכירות", scope: "global", is_active: true },
    { slug: "sales", name: "מכירות שלנו", scope: "tenant", is_active: true },
    { slug: null, name: "בלי מזהה", scope: "global", is_active: true },
    { slug: "ads", name: "אדס", scope: "global", is_active: true },
    { slug: "ads", name: "אדס כפול", scope: "global", is_active: true },
  ],
  agent_mcp_connections: [
    { id: "m1", name: "github", state: "connected", agent_id: "agent-a" },
    { id: "m2", name: "drive", state: "error", agent_id: null },
  ],
};

/** An agent row with some items already switched off. */
export const accessAgent = {
  id: "agent-a",
  disabled_tools: ["list_leads"],
  disabled_skins: ["ads"],
  disabled_integrations: null,
} as never;
