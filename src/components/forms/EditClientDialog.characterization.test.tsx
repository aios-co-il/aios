/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { EditClientDialog } from "./EditClientDialog";
import { makeEditClientCase } from "./edit-client/editClientCases.test-fixture";
import { ec, fakeFrom, rec } from "./edit-client/editClientDb.test-fixture";
import {
  detailsFlow,
  html,
  settle,
} from "./edit-client/editClientUi.test-fixture";
import { otherFlow } from "./edit-client/editClientMeetingUi.test-fixture";

process.env.TZ = "Asia/Jerusalem";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (t: string) => fakeFrom(t) },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: unknown) => rec("toast.success", m),
    error: (m: unknown) => rec("toast.error", m),
    info: (m: unknown) => rec("toast.info", m),
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: ec.c.tenantId }),
}));
vi.mock("@/hooks/useCustomFieldLabels", () => ({
  useCustomFieldLabels: () => ({
    getFieldLabel: (k: string, f: string) => (ec.c.labels ? `L:${k}` : f),
  }),
}));
vi.mock("@/hooks/useTerminology", () => ({
  useTerminology: () => ({ t: (k: string, p?: boolean) => (p ? k + "+" : k) }),
}));
vi.mock("@/hooks/useFolderLinksAndAttachments", async () => ({
  useFolderLinksAndAttachments: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).fakeFiles,
}));
vi.mock("@/hooks/useMeetingScheduler", async () => ({
  useMeetingScheduler: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).useFakeMeetingScheduler,
}));
vi.mock("@/hooks/useEntityLists", () => ({
  useAgencies: () => ({ data: ec.c.agencies }),
}));
vi.mock("@/hooks/useUserPermissions", async () => ({
  useUserPermissions: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).fakePermissions,
}));
vi.mock("@/hooks/useClientAdLinks", () => ({
  useClientAdLinks: () => ec.c.adLinks,
}));
vi.mock("@/components/clients/pilot-card/useClientCampaigners", async () => ({
  useClientCampaigners: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).fakeCampaigners,
}));
vi.mock("@/components/clients/CampaignerAssignmentPicker", async () => ({
  CampaignerAssignmentPicker: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).FakePicker,
}));
vi.mock("@/components/clients/pilot-card/ClientPilotCardFields", async () => ({
  ClientPilotCardFields: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).stub("ClientPilotCardFields"),
}));
vi.mock("@/components/clients/ClientConnectionsTab", async () => ({
  ClientConnectionsTab: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).stub("ClientConnectionsTab"),
}));
vi.mock(
  "@/components/clients/ClientAutoSendTab/ClientAutoSendTab",
  async () => ({
    ClientAutoSendTab: (
      await import("./edit-client/editClientHooks.test-fixture")
    ).stub("ClientAutoSendTab"),
  }),
);
vi.mock("@/components/clients/ClientUpdatesTab", async () => ({
  ClientUpdatesTab: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).stub("ClientUpdatesTab"),
}));
vi.mock("@/components/clients/ClientLinkedFiles", async () => ({
  ClientLinkedFiles: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).stub("ClientLinkedFiles"),
}));
vi.mock("@/components/forms/FolderLinksField", async () => ({
  FolderLinksField: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).stub("FolderLinksField"),
}));
vi.mock("@/components/forms/AttachmentsField", async () => ({
  AttachmentsField: (
    await import("./edit-client/editClientHooks.test-fixture")
  ).stub("AttachmentsField"),
}));

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

/** Runs one seeded flow and returns its digest. */
async function digestOf(seed: number): Promise<string> {
  cleanup();
  ec.c = makeEditClientCase(seed);
  ec.log = [];
  const shots: Array<string> = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f: any) => void rec("invalidate", f),
  );
  const user = userEvent.setup();
  render(
    <Wrapper>
      <EditClientDialog
        client={ec.c.client}
        open
        onOpenChange={(o) => rec("onOpenChange", o)}
        onDuplicate={ec.c.duplicate ? () => rec("duplicate") : undefined}
        financeExpenseMonth={ec.c.month}
      />
    </Wrapper>,
  );
  await settle();
  shots.push(html());
  await detailsFlow(user, shots);
  await otherFlow(user, shots);
  await settle();
  shots.push(html());
  errSpy.mockRestore();
  vi.useRealTimers();
  // A Radix tab panel keeps `animation-duration: 0s` until a render after an
  // animation frame, which a slow runner may or may not reach before a shot.
  const stable = shots.map((s) =>
    s.replace(/ style="animation-duration: 0s;"/g, ""),
  );
  const state = { shots: stable, log: ec.log };
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

describe("EditClientDialog characterization", () => {
  it("keeps the same calls, toasts and DOM for 160 seeded flows", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 160; seed++) {
      digests.push(`${seed}:${(await digestOf(seed)).slice(0, 16)}`);
    }
    expect(digests).toMatchSnapshot();
  }, 900000);
});
