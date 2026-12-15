import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  saveGmailInvoices,
  type GmailInvoiceToSave,
} from "./saveGmailInvoices";

const TENANT = "tenant-1";

function invoice(partId: string): GmailInvoiceToSave {
  return {
    invoiceId: `invoice-${partId}`,
    messageId: "m1",
    partId,
    supplierId: "supplier-1",
    invoiceName: `חשבונית ${partId}`,
    invoiceAmount: 100,
    invoiceDate: "2026-11-20",
    invoiceMonth: "2026-11",
    fileName: `${partId}.pdf`,
    aiExtracted: true,
    notes: "מקור: a@b.co | נושא: חשבונית",
  };
}

/** The reviewed values of invoice("1"), as its row holds them. */
const REVIEWED = {
  supplier_id: "supplier-1",
  invoice_name: "חשבונית 1",
  invoice_amount: 100,
  invoice_date: "2026-11-20",
  invoice_month: "2026-11",
  file_name: "1.pdf",
  ai_extracted: true,
  notes: "מקור: a@b.co | נושא: חשבונית",
};

describe("saveGmailInvoices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.insert.mockResolvedValue({ error: null });
    mocks.removeFile.mockResolvedValue({ error: null });
  });

  test("files are stored for the saved rows only, then each invoice gets its path and Gmail ids", async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        results: [{ messageId: "m1", partId: "1", filePath: "tenant-1/a.pdf" }],
      },
      error: null,
    });

    const saved = await saveGmailInvoices(TENANT, [invoice("1")]);

    expect(mocks.invoke).toHaveBeenCalledWith("process-invoice-emails", {
      body: {
        action: "store",
        tenantId: TENANT,
        files: [{ messageId: "m1", partId: "1" }],
      },
    });
    expect(mocks.insert).toHaveBeenCalledWith({
      ...REVIEWED,
      id: "invoice-1",
      tenant_id: TENANT,
      file_path: "tenant-1/a.pdf",
      gmail_message_id: "m1",
      gmail_part_id: "1",
    });
    expect(saved).toEqual(["m1:1"]);
  });

  test("a row whose file was not stored is not saved", async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        results: [
          {
            messageId: "m1",
            partId: "1",
            error: "The file could not be stored",
          },
          { messageId: "m1", partId: "2", filePath: "tenant-1/b.pdf" },
        ],
      },
      error: null,
    });

    const saved = await saveGmailInvoices(TENANT, [invoice("1"), invoice("2")]);

    expect(mocks.insert).toHaveBeenCalledTimes(1);
    expect(saved).toEqual(["m1:2"]);
  });

  test("a row that could not be written loses its stored file", async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        results: [{ messageId: "m1", partId: "1", filePath: "tenant-1/a.pdf" }],
      },
      error: null,
    });
    mocks.insert.mockResolvedValue({
      error: { message: "denied" },
      status: 403,
    });

    const saved = await saveGmailInvoices(TENANT, [invoice("1")]);

    expect(mocks.removeFile).toHaveBeenCalledWith(["tenant-1/a.pdf"]);
    expect(saved).toEqual([]);
  });

  test("a row whose answer was lost keeps its file", async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        results: [{ messageId: "m1", partId: "1", filePath: "tenant-1/a.pdf" }],
      },
      error: null,
    });
    mocks.insert.mockResolvedValue({
      error: { message: "Failed to fetch" },
      status: 0,
    });

    const saved = await saveGmailInvoices(TENANT, [invoice("1")]);

    expect(mocks.removeFile).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  test("a second try after a lost answer does not write the invoice twice", async () => {
    mocks.invoke
      .mockResolvedValueOnce({
        data: {
          results: [
            { messageId: "m1", partId: "1", filePath: "tenant-1/first.pdf" },
          ],
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          results: [
            { messageId: "m1", partId: "1", filePath: "tenant-1/second.pdf" },
          ],
        },
        error: null,
      });
    mocks.insert
      .mockResolvedValueOnce({
        error: { message: "Failed to fetch" },
        status: 0,
      })
      .mockResolvedValueOnce({
        error: { message: "duplicate key", code: "23505" },
        status: 409,
      });

    const firstTry = await saveGmailInvoices(TENANT, [invoice("1")]);
    const secondTry = await saveGmailInvoices(TENANT, [
      { ...invoice("1"), invoiceAmount: 200 },
    ]);

    expect(firstTry).toEqual([]);
    expect(secondTry).toEqual(["m1:1"]);
    expect(mocks.insert.mock.calls.map(([row]) => row.id)).toEqual([
      "invoice-1",
      "invoice-1",
    ]);
    expect(mocks.removeFile.mock.calls).toEqual([[["tenant-1/second.pdf"]]]);
    expect(mocks.update).toHaveBeenCalledWith(
      { ...REVIEWED, invoice_amount: 200 },
      { id: "invoice-1", tenant_id: TENANT },
    );
  });

  test("an id already taken by a row that is not this tenant's is not saved", async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        results: [{ messageId: "m1", partId: "1", filePath: "tenant-1/a.pdf" }],
      },
      error: null,
    });
    mocks.insert.mockResolvedValue({
      error: { message: "duplicate key", code: "23505" },
      status: 409,
    });
    mocks.update.mockResolvedValueOnce({ data: [], error: null });

    const saved = await saveGmailInvoices(TENANT, [invoice("1")]);

    expect(saved).toEqual([]);
    expect(mocks.removeFile).toHaveBeenCalledWith(["tenant-1/a.pdf"]);
  });

  test("a failed store call saves nothing", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("offline") });

    await expect(saveGmailInvoices(TENANT, [invoice("1")])).rejects.toThrow(
      "offline",
    );
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});

type UpdatedRows = {
  data: Array<{ id: string }> | null;
  error: { message: string } | null;
};

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(
    async (
      _values: object,
      row: { id: string; tenant_id: string },
    ): Promise<UpdatedRows> => ({ data: [{ id: row.id }], error: null }),
  ),
  removeFile: vi.fn(),
  fileExists: vi.fn(async () => ({ data: false })),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: mocks.invoke },
    from: () => ({
      insert: mocks.insert,
      update: (values: object) => ({
        eq: (_id: string, id: string) => ({
          eq: (_tenant: string, tenantId: string) => ({
            select: () => mocks.update(values, { id, tenant_id: tenantId }),
          }),
        }),
      }),
    }),
    storage: {
      from: () => ({ remove: mocks.removeFile, exists: mocks.fileExists }),
    },
  },
}));
