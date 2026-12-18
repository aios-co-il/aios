// Seeded cases for create-task's characterization test: the step settings,
// the automation data, what each table answers, and a logging fake client.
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

const maybe = <T>(r: () => number, value: T, p = 0.5) =>
  r() < p ? value : undefined;

export function config(r: () => number): Record<string, unknown> {
  return {
    task_title_template: pick(r, [undefined, "", "Call {{contact_name}}"]),
    task_notes_template: pick(r, [
      undefined,
      "",
      "Notes for {{phone}} {{tasks_link}}",
    ]),
    task_priority: pick(r, [undefined, 0, 3, 8]),
    task_due_days: pick(r, [undefined, 0, 1, 7, -2]),
    default_campaigner_id: maybe(r, "camp-default", 0.3),
    default_agency_id: maybe(r, "ag-default", 0.3),
  };
}

export function data(r: () => number): Record<string, unknown> {
  return {
    company_name: maybe(r, "Acme"),
    contact_name: maybe(r, "Dana"),
    phone: maybe(r, "0501234567"),
    agency_id: maybe(r, "ag-data", 0.2),
    campaigner_id: maybe(r, "camp-data", 0.2),
    campaigner_name: maybe(r, "Yuval"),
    sales_person_id: maybe(r, "sp-data", 0.2),
    sales_person_name: maybe(r, "Avi"),
    client_id: maybe(r, "c-data", 0.2),
    client_name: maybe(r, "Beta"),
    lead_id: maybe(r, "l-data", 0.2),
    lead_name: maybe(r, "Gamma"),
  };
}

type Answer = { data: unknown; error: unknown };

export function world(r: () => number): Record<string, Answer> {
  const row = (id: string) => pick(r, [{ id }, { id }, null]);
  return {
    tenants: {
      data: pick(r, [{ slug: "acme" }, { slug: "" }, null]),
      error: null,
    },
    agencies: { data: row("ag-first"), error: null },
    campaigners: { data: row("camp-found"), error: null },
    sales_people: { data: row("sp-found"), error: null },
    clients: { data: row("c-found"), error: null },
    leads: { data: row("l-found"), error: null },
    tasks: pick(r, [
      { data: { id: "task-new" }, error: null },
      { data: { id: "task-new" }, error: null },
      { data: null, error: { message: "denied", code: "42501" } },
    ]),
  };
}

export function fakeClient(
  tables: Record<string, Answer>,
  log: Array<unknown>,
) {
  return {
    from(table: string) {
      const ops: Array<unknown> = [];
      log.push({ table, ops });
      const answer = () => Promise.resolve(tables[table]);
      const chain: Record<string, unknown> = {};
      for (const op of ["select", "eq", "ilike", "limit", "insert"]) {
        chain[op] = (...args: Array<unknown>) => {
          ops.push([op, ...args]);
          return chain;
        };
      }
      for (const op of ["single", "maybeSingle"]) {
        chain[op] = () => {
          ops.push([op]);
          return answer();
        };
      }
      return chain;
    },
  };
}
