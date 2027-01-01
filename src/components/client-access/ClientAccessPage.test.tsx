import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ClientAccessPage } from "./ClientAccessPage";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  rows: [] as Array<unknown>,
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/integrations/supabase/client", () => {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => Promise.resolve({ data: mocks.rows, error: null }),
  };
  return {
    supabase: { from: () => query, functions: { invoke: mocks.invoke } },
  };
});

describe("ClientAccessPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rows = [
      {
        id: "r1",
        requested_name: "Typed name",
        created_at: "2027-01-01T08:00:00Z",
        client: { name: "Real name", agency: { name: "Agency" } },
        campaigner: { full_name: "Requester" },
      },
    ];
  });

  it("shows who asks for which client, and approves through the server", async () => {
    mocks.invoke.mockResolvedValue({ data: { decided: true }, error: null });
    const user = userEvent.setup();
    render(withTestQuery(<ClientAccessPage />));

    expect(await screen.findByText("Real name (Agency)")).toBeInTheDocument();
    expect(screen.getByText("שיוך עבור: Requester")).toBeInTheDocument();
    mocks.rows = [];
    await user.click(screen.getByRole("button", { name: "אישור ושיוך" }));

    expect(mocks.invoke).toHaveBeenCalledWith("client-access-request", {
      body: { action: "decide", request_id: "r1", approve: true },
    });
    expect(
      await screen.findByText("אין בקשות שמחכות לאישור שלך"),
    ).toBeInTheDocument();
  });

  it("keeps the request and says so when the decision fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("down") });
    const user = userEvent.setup();
    render(withTestQuery(<ClientAccessPage />));

    await user.click(await screen.findByRole("button", { name: "דחייה" }));

    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "ההחלטה לא נשמרה. אפשר לנסות שוב.",
      ),
    );
    expect(screen.getByText("Real name (Agency)")).toBeInTheDocument();
  });
});
