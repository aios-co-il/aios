import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import EditManagedAgenciesDialog from "./EditManagedAgenciesDialog";

const backend = vi.hoisted(() => ({
  rpc: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { error: backend.error, success: vi.fn() },
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));

vi.mock("@/hooks/useEntityLists", () => ({
  useAgencies: () => ({
    data: [{ id: "ag-1", name: "Alpha" }],
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: backend.rpc,
    from: () => ({ delete: backend.delete }),
  },
}));

describe("EditManagedAgenciesDialog save", () => {
  it("uses replace_user_managed_agencies instead of deleting links first", async () => {
    backend.rpc.mockResolvedValue({ error: null });
    render(
      <EditManagedAgenciesDialog
        open
        onOpenChange={vi.fn()}
        user={{
          id: "user-1",
          full_name: "Manager",
          managed_agencies: [{ id: "ag-1", name: "Alpha" }],
        }}
      />,
      { wrapper: createTestQueryHarness().wrapper },
    );

    await userEvent.click(screen.getByRole("button", { name: "שמור שינויים" }));

    await waitFor(() =>
      expect(backend.rpc).toHaveBeenCalledWith(
        "replace_user_managed_agencies",
        {
          p_user_id: "user-1",
          p_agency_ids: ["ag-1"],
        },
      ),
    );
    expect(backend.delete).not.toHaveBeenCalled();
  });

  it("shows an error toast when the replace RPC fails", async () => {
    backend.rpc.mockResolvedValue({
      error: { message: "agency not accessible to tenant" },
    });
    render(
      <EditManagedAgenciesDialog
        open
        onOpenChange={vi.fn()}
        user={{
          id: "user-1",
          full_name: "Manager",
          managed_agencies: [],
        }}
      />,
      { wrapper: createTestQueryHarness().wrapper },
    );

    await userEvent.click(screen.getByRole("button", { name: "שמור שינויים" }));

    await waitFor(() => expect(backend.error).toHaveBeenCalled());
  });
});

beforeEach(() => {
  backend.rpc.mockReset();
  backend.delete.mockReset();
  backend.error.mockClear();
});
