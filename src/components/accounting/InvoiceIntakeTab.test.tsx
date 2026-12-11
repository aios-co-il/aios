import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { InvoiceIntakeTab } from "./InvoiceIntakeTab";
import {
  createRecordingBackend,
  invoiceRow,
} from "./InvoiceIntakeTab.test-fixture";

describe("InvoiceIntakeTab tenant-scoped queries", () => {
  it("does not request invoices or lookup lists without a selected tenant", () => {
    session.tenantId = null;
    render(withTestQuery(<InvoiceIntakeTab />));

    expect(screen.getByText("עדיין לא נקלטו חשבוניות")).toBeInTheDocument();
    expect(backend.supabase.from).not.toHaveBeenCalled();
  });

  it("loads the selected tenant's invoices and lookup lists", async () => {
    render(withTestQuery(<InvoiceIntakeTab />));

    expect(
      await screen.findByText("עדיין לא נקלטו חשבוניות"),
    ).toBeInTheDocument();
    await waitFor(() => expect(backend.state.calls).toHaveLength(4));
    expect(backend.state.calls).toMatchSnapshot();
  });
});

describe("InvoiceIntakeTab invoice cards", () => {
  it("shows each status and locks linked invoices", async () => {
    backend.reset({
      invoice_uploads: [
        invoiceRow({ id: "a", status: "pending" }),
        invoiceRow({ id: "b", status: "linked" }),
        invoiceRow({ id: "c", status: "failed", error_message: "OCR נכשל" }),
        invoiceRow({ id: "d", status: "weird" }),
      ],
    });
    render(withTestQuery(<InvoiceIntakeTab />));

    expect(await screen.findByText("4 חשבוניות")).toBeInTheDocument();
    expect(screen.getByText("בעיבוד")).toBeInTheDocument();
    expect(screen.getByText("נשמר")).toBeInTheDocument();
    expect(screen.getByText("נכשל")).toBeInTheDocument();
    expect(screen.getByText("weird")).toBeInTheDocument();
    expect(screen.getByText("OCR נכשל")).toBeInTheDocument();
    expect(screen.getAllByText("שמור כהוצאה")).toHaveLength(3);
    expect(
      screen
        .getAllByDisplayValue("שירותי ענן")
        .filter((input) => input.hasAttribute("disabled")),
    ).toHaveLength(1);
  });

  it("saves an invoice as an expense, taking the agency from its client", async () => {
    backend.reset({
      invoice_uploads: [invoiceRow({ client_id: "client-1" })],
      clients: [{ id: "client-1", name: "לקוח", agency_id: "agency-1" }],
    });
    const user = userEvent.setup();
    render(withTestQuery(<InvoiceIntakeTab />));

    await user.click(await screen.findByText("שמור כהוצאה"));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("נשמר כהוצאה"),
    );
    expect(backend.writes()).toMatchSnapshot();
  });

  it("falls back to a client of the chosen agency", async () => {
    backend.reset({
      invoice_uploads: [
        invoiceRow({ agency_id: "agency-2", description: null }),
      ],
      clients: [{ id: "client-9", name: "ברירת מחדל", agency_id: "agency-2" }],
    });
    const user = userEvent.setup();
    render(withTestQuery(<InvoiceIntakeTab />));

    await user.click(await screen.findByText("שמור כהוצאה"));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("נשמר כהוצאה"),
    );
    expect(backend.writes()).toMatchSnapshot();
  });

  it("asks for a client when the agency has none", async () => {
    backend.reset({ invoice_uploads: [invoiceRow({ agency_id: "agency-2" })] });
    const user = userEvent.setup();
    render(withTestQuery(<InvoiceIntakeTab />));

    await user.click(await screen.findByText("שמור כהוצאה"));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "יש לבחור לקוח (אין לקוח ברירת מחדל לסוכנות)",
      ),
    );
    expect(backend.writes()).toMatchSnapshot();
  });

  it.each([
    [{ total_amount: null, client_id: "c" }, "חובה למלא תאריך וסכום"],
    [{}, "יש לבחור סוכנות או לקוח"],
    [{ client_id: "unknown" }, "חסרה סוכנות לשיוך ההוצאה"],
  ])("refuses to save %o", async (overrides, message) => {
    backend.reset({ invoice_uploads: [invoiceRow(overrides)] });
    const user = userEvent.setup();
    render(withTestQuery(<InvoiceIntakeTab />));

    await user.click(await screen.findByText("שמור כהוצאה"));

    expect(toast.error).toHaveBeenCalledWith(message);
    expect(backend.writes()).toEqual([]);
  });

  it("opens the stored file through a signed URL", async () => {
    backend.reset({ invoice_uploads: [invoiceRow()] });
    const user = userEvent.setup();
    render(withTestQuery(<InvoiceIntakeTab />));

    await user.click(await screen.findByText("פתח קובץ"));

    await waitFor(() =>
      expect(window.open).toHaveBeenCalledWith(
        "https://signed/tenant-1/file.pdf",
        "_blank",
      ),
    );
    await user.click(screen.getByText("פתח קובץ"));
    expect(backend.writes()).toMatchSnapshot();
  });

  it("deletes the file and the row after confirmation", async () => {
    backend.reset({ invoice_uploads: [invoiceRow()] });
    const user = userEvent.setup();
    render(withTestQuery(<InvoiceIntakeTab />));
    await screen.findByText("פתח קובץ");

    const buttons = screen.getAllByRole("button");
    await user.click(buttons[buttons.length - 2]);

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("נמחק"));
    expect(backend.writes()).toMatchSnapshot();
  });
});

describe("InvoiceIntakeTab upload", () => {
  it("stores each file, records it and asks for extraction", async () => {
    const { container } = render(withTestQuery(<InvoiceIntakeTab />));
    await screen.findByText("עדיין לא נקלטו חשבוניות");
    const input = container.querySelector("#invoice-file-input");
    if (!input) {
      throw new Error("file input missing");
    }

    // happy-dom lacks the click-in-progress guard, so user.upload loops through the dropzone's click relay.
    fireEvent.change(input, {
      target: {
        files: [new File(["x"], "bill.pdf", { type: "application/pdf" })],
      },
    });

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "החשבוניות הועלו ונשלחו לזיהוי",
      ),
    );
    expect(backend.writes()).toMatchSnapshot();
  });
});

const backend = vi.hoisted(
  () => ({}) as ReturnType<typeof createRecordingBackend>,
);
const session = vi.hoisted(() => ({ tenantId: "tenant-1" as string | null }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: session.tenantId }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { createRecordingBackend } =
    await import("./InvoiceIntakeTab.test-fixture");
  Object.assign(backend, createRecordingBackend());
  return { supabase: backend.supabase };
});

vi.mock("sonner", () => ({ toast }));

beforeEach(() => {
  session.tenantId = "tenant-1";
  backend.reset();
  toast.success.mockClear();
  toast.error.mockClear();
  vi.spyOn(window, "open").mockReturnValue(null);
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.spyOn(Date, "now").mockReturnValue(1765450000000);
  vi.spyOn(Math, "random").mockReturnValue(0.123456789);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});
