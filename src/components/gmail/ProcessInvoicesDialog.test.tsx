import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ProcessInvoicesDialog } from "./ProcessInvoicesDialog";
import { createDialogBackend } from "./ProcessInvoicesDialog.test-fixture";

describe("ProcessInvoicesDialog", () => {
  it("reviews the chosen emails and lists what was found", async () => {
    const user = userEvent.setup();
    renderDialog();
    expect(screen.getByText(/4 אימיילים נבחרו לעיבוד/)).toBeInTheDocument();

    await user.click(screen.getByText("התחל עיבוד"));

    expect(await screen.findByDisplayValue("חשבונית 1")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith(
      "נמצאו 2 חשבוניות, 1 בלי קבצים מצורפים",
    );
    expect(screen.getByText("a@vendor.co")).toBeInTheDocument();
    expect(screen.getByText("nov.pdf")).toBeInTheDocument();
    expect(screen.getByText("AI")).toBeInTheDocument();
    expect(
      screen.getByText(/1 אימיילים בלי קבצים מצורפים/),
    ).toBeInTheDocument();
    expect(screen.getByText(/1 שגיאות בעיבוד/)).toBeInTheDocument();
    expect(screen.getByText(/שמור\s+2\s+חשבוניות/)).toBeInTheDocument();
    expect(backend.state.calls).toMatchSnapshot();
  });

  it("saves the reviewed rows with the edited values", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByText("התחל עיבוד"));
    const name = await screen.findByDisplayValue("חשבונית 1");

    await user.clear(name);
    await user.type(name, "שם חדש");
    backend.state.calls = [];
    await user.click(screen.getByText(/שמור\s+2\s+חשבוניות/));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("2 חשבוניות נשמרו בהצלחה!"),
    );
    expect(backend.state.calls).toMatchSnapshot();
    expect(screen.getByText("ספק א")).toBeInTheDocument();
    expect(screen.getByDisplayValue("שם חדש")).toBeDisabled();
    expect(
      screen.getByText(/שמור\s+0\s+חשבוניות/).closest("button"),
    ).toBeDisabled();
  });

  it("keeps a row whose file was not stored for another try", async () => {
    backend.state.storedParts = ["p1"];
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByText("התחל עיבוד"));
    await screen.findByDisplayValue("חשבונית 1");

    await user.click(screen.getByText(/שמור\s+2\s+חשבוניות/));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "1 חשבוניות לא נשמרו. אפשר לנסות שוב.",
      ),
    );
    expect(toast.success).toHaveBeenCalledWith("1 חשבוניות נשמרו בהצלחה!");
    expect(screen.getByText(/שמור\s+1\s+חשבוניות/)).toBeInTheDocument();
  });

  it("reports a failed review", async () => {
    backend.state.processError = { message: "boom" };
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByText("התחל עיבוד"));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("שגיאה בעיבוד: boom"),
    );
    expect(screen.getByText("התחל עיבוד")).toBeInTheDocument();
  });

  it("closes from the footer", async () => {
    const user = userEvent.setup();
    const onOpenChange = renderDialog();
    await user.click(screen.getByText("התחל עיבוד"));
    await screen.findByDisplayValue("חשבונית 1");

    await user.click(screen.getByText("סגור"));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

/** Opens the dialog for four chosen emails and returns its open-change spy. */
function renderDialog() {
  const onOpenChange = vi.fn();
  render(
    withTestQuery(
      <ProcessInvoicesDialog
        open
        onOpenChange={onOpenChange}
        messageIds={["m1", "m2", "m3", "m4"]}
      />,
    ),
  );
  return onOpenChange;
}

const backend = vi.hoisted(
  () => ({}) as ReturnType<typeof createDialogBackend>,
);
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { createDialogBackend } =
    await import("./ProcessInvoicesDialog.test-fixture");
  Object.assign(backend, createDialogBackend());
  return { supabase: backend.supabase };
});

vi.mock("sonner", () => ({ toast }));

let uuid = 0;

beforeEach(() => {
  backend.reset();
  toast.success.mockClear();
  toast.error.mockClear();
  uuid = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(
    () => `00000000-0000-0000-0000-00000000000${++uuid}` as const,
  );
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-11T10:00:00Z") });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
