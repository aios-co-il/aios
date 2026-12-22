import type { Tables } from "@/integrations/supabase/types";

type Call = { op: string; args: Array<unknown> };

type RegistryRow = Pick<
  Tables<"agent_tools">,
  | "id"
  | "tenant_id"
  | "name"
  | "display_name"
  | "category"
  | "description"
  | "input_schema"
  | "handler_kind"
  | "handler_ref"
  | "requires_approval"
  | "enabled"
>;

const initialRows: Array<RegistryRow> = [
  {
    id: "g1",
    tenant_id: null,
    name: "global_tool",
    display_name: "כלי גלובלי",
    category: "core",
    description: "shared",
    input_schema: { type: "object", properties: {} },
    handler_kind: "internal",
    handler_ref: null,
    requires_approval: true,
    enabled: true,
  },
  {
    id: "t1",
    tenant_id: "tenant-1",
    name: "send_email",
    display_name: "שליחת אימייל",
    category: "comms",
    description: "sends mail",
    input_schema: { type: "object", properties: { to: { type: "string" } } },
    handler_kind: "edge",
    handler_ref: "send-email",
    requires_approval: false,
    enabled: true,
  },
];

const rows = structuredClone(initialRows);
export const calls: Array<Call> = [];
const delays: { update?: Promise<void>; read?: Promise<void> } = {};

/** Apply tenant-tool writes and return copies so only refetches update query state. */
export function chain() {
  type Row = (typeof rows)[number];
  const filters: Array<(row: Row) => boolean> = [];
  let operation = "select";
  let payload: Partial<Row> = {};
  const target = {
    select(...args: Array<unknown>) {
      calls.push({ op: "select", args });
      return target;
    },
    or(...args: Array<unknown>) {
      calls.push({ op: "or", args });
      return target;
    },
    order(...args: Array<unknown>) {
      calls.push({ op: "order", args });
      return target;
    },
    update(patch: Partial<Row>) {
      operation = "update";
      payload = patch;
      calls.push({ op: "update", args: [patch] });
      return target;
    },
    insert(patch: Partial<Row>) {
      operation = "insert";
      payload = patch;
      calls.push({ op: "insert", args: [patch] });
      return target;
    },
    delete() {
      operation = "delete";
      calls.push({ op: "delete", args: [] });
      return target;
    },
    eq(column: keyof Row, value: unknown) {
      filters.push((row) => row[column] === value);
      calls.push({ op: "eq", args: [column, value] });
      return target;
    },
    async then(resolve: (value: { data: Array<Row>; error: null }) => unknown) {
      if (operation === "update") {
        await delays.update;
      }
      if (operation === "select") {
        await delays.read;
      }
      const selected = rows.filter((row) =>
        filters.every((matches) => matches(row)),
      );
      if (operation === "update") {
        selected.forEach((row) => Object.assign(row, payload));
      }
      if (operation === "insert") {
        rows.push({
          ...initialRows[1],
          ...payload,
          id: payload.id ?? "created",
        });
      }
      if (operation === "delete") {
        selected.forEach((row) => rows.splice(rows.indexOf(row), 1));
      }
      return resolve({ data: structuredClone(rows), error: null });
    },
  };
  return target;
}

/** Add a malformed tenant-owned row that remains editable and removable. */
export function addInvalidTool() {
  rows.push({
    ...initialRows[1],
    id: "bad",
    name: "broken",
    display_name: "Broken tool",
    handler_ref: "broken",
    input_schema: {
      type: "not-a-type",
      properties: { to: { type: "string" } },
    },
  });
}

/** Reset stored rows and pending gates between independent workflow tests. */
export function resetRegistry() {
  rows.splice(0, rows.length, ...structuredClone(initialRows));
  calls.length = 0;
  delays.update = undefined;
  delays.read = undefined;
}

/** Keep a write or its following refetch pending until the test releases it. */
export function pauseRegistry(operation: "update" | "read") {
  let release!: () => void;
  delays[operation] = new Promise<void>((resolve) => {
    release = resolve;
  });
  return release;
}
