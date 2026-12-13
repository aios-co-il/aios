import { vi } from "vitest";

/** One recorded backend call: a table query chain, a storage call or a function invoke. */
export type RecordedCall = {
  target: string;
  steps: Array<[string, ...Array<unknown>]>;
};

type Rows = Record<string, Array<Record<string, unknown>>>;

/** A fake Supabase client that records every call the invoice intake tab makes. */
export function createRecordingBackend() {
  const state = { rows: {} as Rows, calls: [] as Array<RecordedCall> };

  function query(table: string) {
    const call: RecordedCall = { target: `from:${table}`, steps: [] };
    state.calls.push(call);
    const builder: Record<string, unknown> = {};
    for (const step of [
      "select",
      "eq",
      "order",
      "insert",
      "update",
      "delete",
      "limit",
    ]) {
      builder[step] = (...args: Array<unknown>) => {
        call.steps.push([step, ...args]);
        return builder;
      };
    }
    builder.single = () => {
      call.steps.push(["single"]);
      return Promise.resolve({ data: { id: `${table}-new` }, error: null });
    };
    builder.maybeSingle = () => {
      call.steps.push(["maybeSingle"]);
      return Promise.resolve({
        data: (state.rows[table] ?? [])[0] ?? null,
        error: null,
      });
    };
    builder.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data: state.rows[table] ?? [], error: null }).then(
        resolve,
      );
    return builder;
  }

  function bucket(name: string) {
    function record(step: string, ...args: Array<unknown>) {
      state.calls.push({ target: `storage:${name}`, steps: [[step, ...args]] });
    }
    return {
      upload: (path: string, _file: unknown, options: unknown) => {
        record("upload", path, options);
        return Promise.resolve({ error: null });
      },
      createSignedUrl: (path: string, expiresIn: number) => {
        record("createSignedUrl", path, expiresIn);
        return Promise.resolve({
          data: { signedUrl: `https://signed/${path}` },
        });
      },
      remove: (paths: Array<string>) => {
        record("remove", paths);
        return Promise.resolve({ error: null });
      },
    };
  }

  const supabase = {
    from: vi.fn(query),
    storage: { from: bucket },
    functions: {
      invoke: (name: string, options: unknown) => {
        state.calls.push({
          target: `function:${name}`,
          steps: [["invoke", options]],
        });
        return Promise.resolve({ error: null });
      },
    },
  };

  function reset(rows: Rows = {}) {
    state.rows = rows;
    state.calls = [];
    supabase.from.mockClear();
  }

  /** Calls other than the list reads the tab makes on every render. */
  function writes() {
    return state.calls.filter((call) => !isListRead(call));
  }

  return { state, supabase, reset, writes };
}

function isListRead(call: RecordedCall) {
  const [first] = call.steps;
  return (
    call.target.startsWith("from:") &&
    first?.[0] === "select" &&
    !call.steps.some(([s]) => s === "maybeSingle")
  );
}

/** A stored invoice row as the tab reads it from `invoice_uploads`. */
export function invoiceRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "inv-1",
    tenant_id: "tenant-1",
    file_path: "tenant-1/file.pdf",
    mime_type: "application/pdf",
    status: "processed",
    created_at: "2026-12-01T10:30:00Z",
    vendor_name: 'ספק בע"מ',
    invoice_date: "2026-11-30",
    total_amount: 117,
    vat_amount: 17,
    description: "שירותי ענן",
    supplier_id: null,
    client_id: null,
    agency_id: null,
    error_message: null,
    ...overrides,
  };
}
