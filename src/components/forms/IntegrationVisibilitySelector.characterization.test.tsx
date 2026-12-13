/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import {
  button,
  clickEl,
  html,
  settle,
} from "./edit-client/editClientUi.test-fixture";
import { IntegrationVisibilitySelector } from "./IntegrationVisibilitySelector";
import {
  fakeFrom,
  iv,
  makeVisibilityCase,
  rec,
} from "./integration-visibility/visibilityCases.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (t: string) => fakeFrom(t) },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: unknown) => rec("toast.success", m),
    error: (m: unknown) => rec("toast.error", m),
  },
}));
vi.mock("@/components/forms/ManageIntegrationPermissionsDialog", async () => ({
  ManageIntegrationPermissionsDialog: (
    await import("./integration-visibility/visibilityCases.test-fixture")
  ).StubPermissions,
}));

/** Runs one seeded flow and returns its digest. */
async function digestOf(seed: number): Promise<string> {
  cleanup();
  iv.c = makeVisibilityCase(seed);
  iv.log = [];
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f: any) => void rec("invalidate", f),
  );
  const user = userEvent.setup();
  render(
    <Wrapper>
      <IntegrationVisibilitySelector
        integrationId={iv.c.integrationId}
        integrationName="קו ראשי"
        ownerId={iv.c.ownerId}
        tenantId="t-1"
      />
    </Wrapper>,
  );
  const shots = [html()];
  await settle();
  shots.push(html());
  for (const click of iv.c.clicks) {
    if (click === "manage") {
      await clickEl(user, button(/נהל משתמשים/));
    } else if (click === "close") {
      await clickEl(user, document.querySelector('[data-act="close"]'));
    } else {
      await clickEl(user, document.querySelector(`[value="${click}"]`));
    }
    shots.push(html());
  }
  const state = JSON.stringify({ shots, log: iv.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 16);
}

describe("IntegrationVisibilitySelector characterization", () => {
  it("keeps the same calls, toasts and DOM for 160 seeded flows", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 160; seed++) {
      digests.push(seed + ":" + (await digestOf(seed)));
    }
    expect(digests).toMatchSnapshot();
  }, 120_000);
});
