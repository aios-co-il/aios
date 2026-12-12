/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import AddProductForm from "./AddProductForm";
import EditProductDialog from "./EditProductDialog";
import {
  fakeFrom,
  fakeGetUser,
  makeProductCase,
  pd,
  rec,
} from "./products/productDb.test-fixture";
import { html, productFlow, settle } from "./products/productUi.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => fakeFrom(t),
    auth: { getUser: () => fakeGetUser() },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: unknown) => rec("toast.success", m),
    error: (m: unknown) => rec("toast.error", m),
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: pd.c.tenantId }),
}));

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};
// happy-dom counts every typed price as a step mismatch for step="0.01" and
// then blocks the submit; browsers accept them, so the forms are let through.
HTMLFormElement.prototype.checkValidity = () => true;
HTMLFormElement.prototype.reportValidity = () => true;

/** Runs one seeded flow on one form and returns its digest. */
async function digestOf(kind: "add" | "edit", seed: number): Promise<string> {
  cleanup();
  pd.c = makeProductCase(seed);
  pd.log = [];
  const shots: Array<string> = [];
  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f: any) => void rec("invalidate", f),
  );
  const user = userEvent.setup();
  render(
    <Wrapper>
      {kind === "add" ? (
        <AddProductForm onSuccess={() => rec("onSuccess")} />
      ) : (
        <EditProductDialog
          product={pd.c.product}
          open
          onOpenChange={(o) => rec("onOpenChange", o)}
        />
      )}
    </Wrapper>,
  );
  await settle();
  shots.push(html());
  await productFlow(user, shots);
  await settle();
  shots.push(html());
  errSpy.mockRestore();
  const state = { shots, log: pd.log };
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

describe("AddProductForm and EditProductDialog characterization", () => {
  it("keep the same calls, toasts and DOM for 80 seeded flows each", async () => {
    const digests: Array<string> = [];
    for (const kind of ["add", "edit"] as const) {
      for (let seed = 1; seed <= 80; seed++) {
        digests.push(
          `${kind}${seed}:${(await digestOf(kind, seed)).slice(0, 16)}`,
        );
      }
    }
    expect(digests).toMatchSnapshot();
  }, 600000);
});
