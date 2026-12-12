/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows */
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { FacebookFormMappingSection } from "./FacebookFormMappingSection";
import { makeMappingCase } from "./facebook-form-mapping/formMappingCases.test-fixture";
import {
  fakeFrom,
  fakeInvoke,
  fm,
  rec,
} from "./facebook-form-mapping/formMappingDb.test-fixture";
import {
  editorSteps,
  html,
  listSteps,
  settle,
} from "./facebook-form-mapping/formMappingUi.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => fakeFrom(t),
    functions: { invoke: (n: string, o: any) => fakeInvoke(n, o) },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => rec("toast.success", m),
    error: (m: string) => rec("toast.error", m),
    warning: (m: string) => rec("toast.warning", m),
  },
}));

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

/** Runs one seeded flow and returns its digest. */
async function digestOf(seed: number): Promise<string> {
  cleanup();
  fm.c = makeMappingCase(seed);
  fm.log = [];
  const shots: Array<string> = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("confirm", (m: string) => (rec("confirm", m), fm.c.confirmYes));
  vi.stubGlobal("open", (...a: Array<any>) => rec("window.open", a));
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f: any) => void rec("invalidate", f),
  );
  const user = userEvent.setup();
  render(
    <Wrapper>
      <FacebookFormMappingSection {...fm.c.props} />
    </Wrapper>,
  );
  await settle();
  shots.push(html());
  await listSteps(user);
  shots.push(html());
  await editorSteps(user, shots);
  await settle();
  shots.push(html());
  errSpy.mockRestore();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  const state = { shots, log: fm.log };
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

describe("FacebookFormMappingSection characterization", () => {
  it("keeps the same calls, toasts and DOM for 160 seeded flows", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 160; seed++) {
      digests.push(`${seed}:${(await digestOf(seed)).slice(0, 16)}`);
    }
    expect(digests).toMatchSnapshot();
  }, 600000);
});
