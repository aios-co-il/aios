import { vi } from "vitest";

/** Every call the tab makes at the Supabase boundary, in order. */
const approvalsDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  rows: [] as Array<Record<string, unknown>>,
  fail: "" as string,
  invokeResult: { success: true } as unknown,
}));

export { approvalsDb };

vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => approvalsDb.calls.push(["toast", "success", m]),
    error: (m: string) => approvalsDb.calls.push(["toast", "error", m]),
  },
}));
// The org's switch has its own test (approvals/OutboundApprovalCard.test.tsx).
vi.mock("./approvals/OutboundApprovalCard", () => ({
  OutboundApprovalCard: () => null,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    functions: {
      invoke: (name: string, opts: unknown) => {
        approvalsDb.calls.push(["invoke", name, opts]);
        return Promise.resolve({ data: approvalsDb.invokeResult, error: null });
      },
    },
  },
}));

/** A query chain that records each step and answers with the rows it matches. */
function chain(table: string) {
  let wanted: Array<unknown> | null = null;
  const q = {
    select: (a: unknown) => rec("select", a),
    eq: (c: string, v: unknown) => {
      if (c === "status") {
        wanted = [v];
      }
      return rec("eq", [c, v]);
    },
    in: (c: string, v: Array<unknown>) => {
      wanted = v;
      return rec("in", [c, v]);
    },
    order: (c: string, o: unknown) => rec("order", [c, o]),
    limit: (n: number) => rec("limit", n),
    then: (
      ok: (v: { data: unknown; error: unknown }) => unknown,
      bad?: (e: unknown) => unknown,
    ) =>
      Promise.resolve(
        approvalsDb.fail === "select"
          ? { data: null, error: new Error("select failed") }
          : {
              data: approvalsDb.rows.filter(
                (r) => !wanted || wanted.includes(r.status),
              ),
              error: null,
            },
      ).then(ok, bad),
  };
  function rec(step: string, args: unknown) {
    approvalsDb.calls.push([table, step, args]);
    return q;
  }
  return q;
}

/** Rows covering every card shape the tab renders. */
export const approvalRows = [
  {
    id: "a1",
    status: "pending",
    tool_name: "send_message",
    description: "שליחת הודעה ללקוח",
    tool_input: { to: "client-1", text: "שלום" },
    created_at: "2026-12-11T22:00:00Z",
    expires_at: "2026-12-13T10:00:00Z",
  },
  {
    id: "a2",
    status: "pending",
    action_type: "delete_lead",
    run_id: "run-9",
    proposed_changes: { lead: "l-1" },
    created_at: "2026-12-11T20:00:00Z",
    expires_at: "2026-12-11T21:00:00Z",
  },
  {
    id: "a3",
    status: "pending",
    title: "כותרת בלבד",
    run_id: "run-3",
    context: { why: "בדיקה" },
    created_at: "2026-12-10T08:00:00Z",
    expires_at: null,
  },
  {
    id: "h1",
    status: "failed",
    tool_name: "fb_pause",
    execution_result: { error: "token expired" },
    created_at: "2026-12-09T08:00:00Z",
  },
  {
    id: "h2",
    status: "executed",
    tool_name: "create_task",
    created_at: "2026-12-08T08:00:00Z",
  },
  {
    id: "h3",
    status: "weird",
    tool_name: "unknown_status",
    created_at: "2026-12-07T08:00:00Z",
  },
];

// Expiry times render the same on any machine: dates show in UTC.
const toLocale = Date.prototype.toLocaleString;
Date.prototype.toLocaleString = function (
  this: Date,
  locale?: Intl.LocalesArgument,
  options?: Intl.DateTimeFormatOptions,
) {
  return toLocale.call(this, locale, { timeZone: "UTC", ...options });
} as typeof toLocale;
