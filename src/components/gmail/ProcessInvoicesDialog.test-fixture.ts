import { vi } from "vitest";

/** One recorded backend call made by the dialog. */
export type RecordedCall = { target: string; args: Array<unknown> };

/** What `process-invoice-emails` answers for the first, reviewing call. */
export const PROCESSED = {
  results: [
    {
      messageId: "m1",
      partId: "p1",
      subject: "חשבונית נובמבר",
      from: "ספק א <a@vendor.co>",
      fromEmail: "a@vendor.co",
      filename: "nov.pdf",
      invoiceName: "חשבונית 1",
      invoiceAmount: 117,
      invoiceDate: "2026-11-30",
      invoiceMonth: "2026-11",
      aiExtracted: true,
      matchedSupplierId: "s1",
    },
    {
      messageId: "m2",
      partId: "p2",
      from: "b@vendor.co",
      filename: "dec.pdf",
      invoiceAmount: 0,
      matchedSupplierId: "s2",
    },
    { messageId: "m3", skipped: true },
    { messageId: "m4", error: "Gmail 500" },
  ],
};

/** A fake Supabase client for the dialog: suppliers list, both edge calls, invoice inserts. */
export function createDialogBackend() {
  const state = {
    calls: [] as Array<RecordedCall>,
    processError: null as { message: string } | null,
    storedParts: ["p1", "p2"],
  };

  function invoke(name: string, options: { body: { action?: string } }) {
    state.calls.push({ target: `function:${name}`, args: [options] });
    if (options.body.action !== "store") {
      return Promise.resolve(
        state.processError
          ? { data: null, error: state.processError }
          : { data: PROCESSED, error: null },
      );
    }
    const results = state.storedParts.map((partId, i) => ({
      messageId: `m${i + 1}`,
      partId,
      filePath: `tenant-1/${partId}.pdf`,
    }));
    return Promise.resolve({ data: { results }, error: null });
  }

  function from(table: string) {
    const steps: Array<unknown> = [];
    state.calls.push({ target: `from:${table}`, args: steps });
    const builder = {
      select: (...args: Array<unknown>) => record(["select", ...args]),
      eq: (...args: Array<unknown>) => record(["eq", ...args]),
      order: (...args: Array<unknown>) => record(["order", ...args]),
      insert: (row: unknown) => {
        steps.push(["insert", row]);
        return Promise.resolve({ error: null, status: 201 });
      },
      then: (resolve: (value: unknown) => unknown) =>
        Promise.resolve({
          data: [
            { id: "s1", name: "ספק א", email: "a@vendor.co" },
            { id: "s2", name: "ספק ב", email: null },
          ],
          error: null,
        }).then(resolve),
    };
    /** Appends one chained call and keeps the chain going. */
    function record(step: Array<unknown>) {
      steps.push(step);
      return builder;
    }
    return builder;
  }

  const supabase = {
    from: vi.fn(from),
    functions: { invoke: vi.fn(invoke) },
    storage: {
      from: () => ({ remove: () => Promise.resolve({ error: null }) }),
    },
  };

  function reset() {
    state.calls = [];
    state.processError = null;
    state.storedParts = ["p1", "p2"];
  }

  return { state, supabase, reset };
}
