// Seeded cases for shabbat-hold's characterization test: the time, the
// request body, the caller's tenant decision, the task rows and how the
// queue insert ends, against a fake client that logs every call.
import type { DirectRunDecision } from "../_shared/automation-run-auth.ts";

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

const TIMES = [
  "2026-10-31T09:00:00Z", // Saturday 11:00 Israel
  "2026-10-31T12:00:00Z", // Saturday 14:00 Israel
  "2026-10-31T05:00:00Z", // Saturday 07:00 Israel
  "2026-10-30T15:30:00Z", // Friday evening
  "2026-10-31T18:00:00Z", // Saturday night
  "2026-11-01T06:30:00Z", // Sunday
  "2026-11-03T10:00:00Z", // Tuesday
];
const TENANTS = ["t-1", "t-2", "t-3", null, "", 5];
const TYPES = [
  "task_collaborator_added",
  "task_update_added",
  "task_assigned",
  "task_reminder",
  "",
  null,
];
const ODD = [undefined, null, 7, {}, "  "];

function str(r: () => number, options: ReadonlyArray<unknown>): unknown {
  return r() < 0.12 ? pick(r, ODD) : pick(r, options);
}

export function requestBody(r: () => number): unknown {
  if (r() < 0.05) {
    return pick(r, [null, "text", []]);
  }
  const data: Record<string, unknown> = {
    task_id: str(r, ["task-1", " task-2 ", "x".repeat(70)]),
    notify_campaigner_id: str(r, ["camp-1", "camp-2"]),
    user_id: str(r, ["user-1", "user-2"]),
    updater_name: str(r, ["Dana", "  Avi  "]),
    update_content: str(r, [
      "done",
      "Call the client tomorrow",
      "y".repeat(4100),
    ]),
  };
  return {
    trigger_type: str(r, TYPES),
    tenant_id: pick(r, TENANTS),
    data: r() < 0.1 ? pick(r, ODD) : data,
  };
}

export function now(r: () => number): Date {
  return new Date(pick(r, TIMES));
}

export function decision(r: () => number): DirectRunDecision {
  return pick(r, [
    { allowed: true },
    { allowed: true },
    { allowed: false, status: 403, error: "Not a member" },
    { allowed: false, status: 401, error: "Unauthorized" },
  ] as Array<DirectRunDecision>);
}

type Answer = { data?: unknown; error?: unknown };

/** The rows each table answers in this case. */
export function world(r: () => number): Record<string, () => Answer> {
  const task = pick(r, [
    { tenant_id: "t-1", client_id: null, agency_id: null },
    { tenant_id: "t-1", client_id: "c-1", agency_id: "ag-1" },
    { tenant_id: null, client_id: "c-1", agency_id: "ag-1" },
    { tenant_id: "t-2", client_id: null, agency_id: "ag-1" },
    null,
  ]);
  const taskError = r() < 0.05 ? { message: "tasks down" } : null;
  const client = pick(r, [{ tenant_id: "t-3" }, { tenant_id: "t-1" }, null]);
  const shared = pick(r, [{ id: "acc-1" }, null, null]);
  const insert = pick(r, [
    null,
    null,
    { code: "23505", message: "dup" },
    { code: "42501", message: "denied" },
  ]);
  return {
    tasks: () => ({ data: task, error: taskError }),
    clients: () => ({ data: client, error: null }),
    agency_tenant_access: () => ({ data: shared, error: null }),
    task_notification_holds: () => ({ data: null, error: insert }),
  };
}

/** A client whose every query and insert is logged and answered by `tables`. */
export function fakeClient(
  tables: Record<string, () => Answer>,
  log: Array<unknown>,
) {
  return {
    from(table: string) {
      const ops: Array<unknown> = [];
      log.push({ table, ops });
      const answer = () => Promise.resolve(tables[table]());
      const chain: Record<string, unknown> = {};
      for (const op of ["select", "eq", "limit"]) {
        chain[op] = (...args: Array<unknown>) => (
          ops.push([op, ...args]),
          chain
        );
      }
      chain.maybeSingle = () => (ops.push(["maybeSingle"]), answer());
      chain.insert = (row: unknown) => (ops.push(["insert", row]), answer());
      return chain;
    },
  };
}
