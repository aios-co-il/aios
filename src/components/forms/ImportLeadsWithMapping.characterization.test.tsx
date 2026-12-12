/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { ImportLeadsWithMapping } from "./ImportLeadsWithMapping";
import { makeImportCase } from "./import-leads/importCases.test-fixture";
import {
  fakeFrom,
  fakeGetUser,
  im,
  rec,
} from "./import-leads/importDb.test-fixture";
import { flow, html, settle } from "./import-leads/importUi.test-fixture";

process.env.TZ = "Asia/Jerusalem";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => fakeFrom(t),
    auth: { getUser: () => fakeGetUser() },
  },
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: (o: unknown) => rec("toast", o) }),
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: im.c.tenantId }),
}));

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

/** Runs one seeded flow and returns its digest. */
async function digestOf(seed: number): Promise<string> {
  cleanup();
  im.c = makeImportCase(seed);
  im.log = [];
  const shots: Array<string> = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f: any) => void rec("invalidate", f),
  );
  const user = userEvent.setup({ applyAccept: false });
  render(
    <Wrapper>
      <ImportLeadsWithMapping />
    </Wrapper>,
  );
  await settle();
  await flow(user, shots);
  await settle();
  shots.push(html());
  errSpy.mockRestore();
  vi.useRealTimers();
  const state = { shots, log: im.log };
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

describe("ImportLeadsWithMapping characterization", () => {
  it("keeps the same calls, toasts and DOM for 160 seeded flows", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 160; seed++) {
      digests.push(`${seed}:${(await digestOf(seed)).slice(0, 16)}`);
    }
    expect(digests).toMatchSnapshot();
  }, 900000);
});
