/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { render, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import EditProductDialog from "./EditProductDialog";
import {
  fakeFrom,
  fakeGetUser,
  makeProductCase,
  pd,
} from "./products/productDb.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => fakeFrom(t),
    auth: { getUser: () => fakeGetUser() },
  },
}));
vi.mock("sonner", () => ({ toast: { success: () => {}, error: () => {} } }));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t-1" }),
}));

HTMLFormElement.prototype.checkValidity = () => true;
HTMLFormElement.prototype.reportValidity = () => true;

describe("EditProductDialog tenant", () => {
  it("uses the tenant the user works in, not their first membership", async () => {
    pd.c = {
      ...makeProductCase(1),
      user: true,
      membership: { tenant_id: "t-2" },
      agencies: [{ id: "ag-1", name: "סוכנות 1" }],
      agenciesError: false,
      writeError: false,
    };
    pd.log = [];
    const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
    const invalidated: Array<unknown> = [];
    vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
      async (f: any) => void invalidated.push(f.queryKey),
    );
    const { getByRole } = render(
      <Wrapper>
        <EditProductDialog
          product={pd.c.product}
          open
          onOpenChange={() => {}}
        />
      </Wrapper>,
    );
    await waitFor(() =>
      expect(pd.log.some((l) => l.startsWith("db:agencies"))).toBe(true),
    );
    const agencies = pd.log.find((l) => l.startsWith("db:agencies"));
    expect(agencies).toContain('["eq","tenant_id","t-1"]');
    expect(pd.log.some((l) => l.startsWith("db:tenant_users"))).toBe(false);

    await userEvent
      .setup()
      .click(getByRole("button", { name: "שמור שינויים" }));
    await waitFor(() => expect(invalidated).toEqual([["products", "t-1"]]));
  });
});
