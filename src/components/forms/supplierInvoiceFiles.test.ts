import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  deleteSupplierInvoice,
  isRejectedWrite,
  signSupplierInvoiceUrl,
  uploadSupplierInvoiceFile,
} from "./supplierInvoiceFiles";

describe("supplier invoice files", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.calls.length = 0;
  });

  test("an upload goes into the tenant's folder and returns its path", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1700000000000);

    const path = await uploadSupplierInvoiceFile(
      "tenant-1",
      "supplier-1",
      new File(["%PDF"], "חשבונית.pdf", { type: "application/pdf" }),
    );

    expect(path).toBe("tenant-1/supplier-1/1700000000000.pdf");
    expect(mocks.bucket).toHaveBeenCalledWith("supplier-invoices");
    expect(mocks.calls).toEqual([`upload ${path}`]);
  });

  test("a refused upload is an error, not a path", async () => {
    mocks.upload.mockResolvedValueOnce({ error: DENIED });

    await expect(
      uploadSupplierInvoiceFile(
        "tenant-1",
        "supplier-1",
        new File([], "a.pdf"),
      ),
    ).rejects.toEqual(DENIED);
  });

  test("a file opens through a one-minute link", async () => {
    const url = await signSupplierInvoiceUrl("tenant-1/supplier-1/1.pdf");

    expect(url).toBe("https://signed.example/invoice");
    expect(mocks.createSignedUrl).toHaveBeenCalledWith(
      "tenant-1/supplier-1/1.pdf",
      60,
    );
  });

  test("a link storage did not sign is an error", async () => {
    mocks.createSignedUrl.mockResolvedValueOnce({ data: null, error: null });

    await expect(signSupplierInvoiceUrl("tenant-1/x.pdf")).rejects.toThrow(
      "no signed URL",
    );
  });

  test("deleting an invoice removes its row, then its file", async () => {
    const deleted = await deleteSupplierInvoice({
      id: "invoice-1",
      file_path: "tenant-1/supplier-1/1.pdf",
    });

    expect(deleted).toEqual({ fileLeftInStorage: false });
    expect(mocks.calls).toEqual([
      "delete row invoice-1",
      "remove tenant-1/supplier-1/1.pdf",
    ]);
  });

  test("an invoice whose row was not deleted keeps its file", async () => {
    mocks.deleteRow.mockResolvedValueOnce({ data: null, error: DENIED });

    await expect(
      deleteSupplierInvoice({ id: "invoice-1", file_path: "tenant-1/1.pdf" }),
    ).rejects.toEqual(DENIED);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  test("a delete that removed no row is an error and keeps the file", async () => {
    mocks.deleteRow.mockResolvedValueOnce({ data: [], error: null });

    await expect(
      deleteSupplierInvoice({ id: "invoice-1", file_path: "tenant-1/1.pdf" }),
    ).rejects.toThrow("no row was deleted");
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  test("a file still stored after its removal is reported as left behind", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.exists.mockResolvedValueOnce({ data: true });

    const deleted = await deleteSupplierInvoice({
      id: "invoice-1",
      file_path: "tenant-1/1.pdf",
    });

    expect(deleted).toEqual({ fileLeftInStorage: true });
    expect(mocks.exists).toHaveBeenCalledWith("tenant-1/1.pdf");
  });

  test("an invoice without a file deletes only its row", async () => {
    const deleted = await deleteSupplierInvoice({
      id: "invoice-1",
      file_path: null,
    });

    expect(deleted).toEqual({ fileLeftInStorage: false });
    expect(mocks.calls).toEqual(["delete row invoice-1"]);
  });

  test("a file storage did not remove is logged and reported; the invoice is still deleted", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.remove.mockResolvedValueOnce({ error: DENIED });

    const deleted = await deleteSupplierInvoice({
      id: "invoice-1",
      file_path: "tenant-1/1.pdf",
    });

    expect(deleted).toEqual({ fileLeftInStorage: true });
    expect(logged).toHaveBeenCalledWith(
      "Supplier invoice file was not removed:",
      "tenant-1/1.pdf",
      DENIED,
    );
  });

  test("only a refusal from the server counts as a rejected write", () => {
    expect([0, 201, 403, 409, 500, 504].map(isRejectedWrite)).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
  });
});

const DENIED = { message: "denied" };

type StorageError = { message: string } | null;

type DeletedRows = {
  data: Array<{ id: string }> | null;
  error: StorageError;
};

type Signed = { data: { signedUrl: string } | null; error: StorageError };

const mocks = vi.hoisted(() => {
  const calls: Array<string> = [];
  const deleteRow = vi.fn(async (id: string): Promise<DeletedRows> => {
    calls.push(`delete row ${id}`);

    return { data: [{ id }], error: null };
  });
  const exists = vi.fn<(path: string) => Promise<{ data: boolean }>>(
    async () => ({ data: false }),
  );
  const upload = vi.fn(
    async (path: string): Promise<{ error: StorageError }> => {
      calls.push(`upload ${path}`);
      return { error: null };
    },
  );
  const remove = vi.fn(
    async (paths: Array<string>): Promise<{ error: StorageError }> => {
      calls.push(`remove ${paths.join(",")}`);
      return { error: null };
    },
  );
  const createSignedUrl = vi.fn(async (): Promise<Signed> => ({
    data: { signedUrl: "https://signed.example/invoice" },
    error: null,
  }));
  const bucket = vi.fn(() => ({ upload, remove, exists, createSignedUrl }));

  return {
    calls,
    deleteRow,
    upload,
    remove,
    exists,
    createSignedUrl,
    bucket,
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      delete: () => ({
        eq: (_column: string, id: string) => ({
          select: () => mocks.deleteRow(id),
        }),
      }),
    }),
    storage: { from: mocks.bucket },
  },
}));
