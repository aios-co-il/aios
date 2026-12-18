import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { EditUserAgenciesDialog } from "./EditUserAgenciesDialog";

const backend = vi.hoisted(() => ({
  rpc: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { error: backend.error, success: vi.fn() },
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ isOwner: true, userId: "owner-1" }),
}));

vi.mock("@/contexts/TenantContext", () => ({
  useTenant: () => ({
    currentTenant: { id: "tenant-1", name: "T" },
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "sales_person_agencies") {
        return { delete: backend.delete };
      }
      return {
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: { sales_person_id: "sp-1", campaigner_id: null },
              error: null,
            }),
            order: async () => ({ data: [], error: null }),
          }),
          order: async () => ({
            data: [{ id: "ag-1", name: "Alpha" }],
            error: null,
          }),
        }),
        eq: () => ({
          single: async () => ({
            data: { campaigner_id: null, sales_person_id: "sp-1" },
            error: null,
          }),
        }),
      };
    },
    rpc: backend.rpc,
    functions: { invoke: vi.fn() },
    auth: { getSession: async () => ({ data: { session: null } }) },
  },
}));

describe("EditUserAgenciesDialog sales person save", () => {
  it("uses replace_sales_person_agencies instead of deleting links first", async () => {
    backend.rpc.mockResolvedValue({ error: null });
    render(
      <EditUserAgenciesDialog
        open
        onOpenChange={vi.fn()}
        userId="user-1"
        userEmail="user@example.invalid"
      />,
      { wrapper: createTestQueryHarness().wrapper },
    );

    await userEvent.click(screen.getByRole("button", { name: "שמור שינויים" }));

    await waitFor(() =>
      expect(backend.rpc).toHaveBeenCalledWith(
        "replace_sales_person_agencies",
        {
          p_sales_person_id: "sp-1",
          p_agency_ids: [],
        },
      ),
    );
    expect(backend.delete).not.toHaveBeenCalled();
  });

  it("shows an error toast when the replace RPC fails", async () => {
    backend.rpc.mockResolvedValue({
      error: { message: "agency not accessible to sales person tenant" },
    });
    render(
      <EditUserAgenciesDialog
        open
        onOpenChange={vi.fn()}
        userId="user-1"
        userEmail="user@example.invalid"
      />,
      { wrapper: createTestQueryHarness().wrapper },
    );

    await userEvent.click(screen.getByRole("button", { name: "שמור שינויים" }));

    await waitFor(() =>
      expect(backend.error).toHaveBeenCalledWith(
        expect.stringContaining("agency not accessible"),
      ),
    );
  });
});

beforeEach(() => {
  backend.rpc.mockReset();
  backend.delete.mockReset();
  backend.error.mockClear();
});
