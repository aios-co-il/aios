import type { useUserIntegrations } from "@/hooks/useUserIntegrations";
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { FacebookTableDialog } from "./FacebookTableDialog";
import { FacebookEcommerceTableDialog } from "./FacebookEcommerceTableDialog";
import {
  fakeFbInvoke,
  fb,
  makeFbCase,
  rec,
} from "./facebook-table/facebookTableDialog.test-fixture";
import {
  html,
  runFormSteps,
} from "./facebook-table/facebookTableDialogUi.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (n: string, o: unknown) => fakeFbInvoke(n, o) },
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (p: string) => "/t" + p }),
}));
vi.mock("react-router-dom", () => ({
  useNavigate: () => (p: string) => rec("navigate", p),
}));
vi.mock("@/hooks/useUserIntegrations", () => ({
  useUserIntegrations: (...args: Parameters<typeof useUserIntegrations>) => {
    const entry = "useUserIntegrations " + JSON.stringify(args);
    if (!fb.log.includes(entry)) {
      fb.log.push(entry);
    }
    return {
      data: fb.c.loading ? [] : fb.c.integrations,
      isLoading: fb.c.loading,
    };
  },
}));
vi.mock("@/hooks/useAgencyClients", () => ({
  useTableDialogAgencies: () => ({ data: fb.c.agencies }),
  useAgencyClients: (agencyId: string | null) => ({
    data: agencyId ? fb.c.clients : [],
  }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => rec("toast.success", m),
    error: (m: string) => rec("toast.error", m),
    info: (m: string) => rec("toast.info", m),
  },
}));

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

/** Runs one seeded flow on one dialog and returns its digest. */
async function digestOf(
  seed: number,
  Dialog: typeof FacebookTableDialog,
): Promise<string> {
  cleanup();
  fb.c = makeFbCase(seed);
  fb.log = [];
  const shots: Array<string> = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f) => void rec("invalidate", f),
  );
  const user = userEvent.setup();
  render(
    <Wrapper>
      <Dialog
        open
        onOpenChange={(v: boolean) => rec("onOpenChange", v)}
        assignedClientIds={fb.c.assigned}
      />
    </Wrapper>,
  );
  shots.push(html());
  await runFormSteps(user, shots);
  errSpy.mockRestore();
  vi.useRealTimers();
  const state = { shots, log: fb.log };
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

describe("Facebook table dialogs characterization", () => {
  it("keep the same calls, toasts and DOM for 80 seeded flows each", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 80; seed++) {
      const a = await digestOf(seed, FacebookTableDialog);
      const b = await digestOf(seed, FacebookEcommerceTableDialog);
      digests.push(`${seed}:${a.slice(0, 12)}:${b.slice(0, 12)}`);
    }
    expect(digests).toMatchSnapshot();
  }, 300000);
});
