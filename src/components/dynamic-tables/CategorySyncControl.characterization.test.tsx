/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows */
import { createHash } from "node:crypto";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { CategorySyncControl } from "./CategorySyncControl";
import { makeCase } from "./category-sync/categorySyncCases.test-fixture";
import {
  cs,
  fakeFrom,
  fakeInvoke,
  rec,
} from "./category-sync/categorySyncDb.test-fixture";

const out = vi.hoisted(() => ({ toasts: [] as Array<string> }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => fakeFrom(t),
    functions: { invoke: (n: string, o: any) => fakeInvoke(n, o) },
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => out.toasts.push("ok " + m),
    error: (m: string) => out.toasts.push("err " + m),
    warning: (m: string) => out.toasts.push("warn " + m),
  },
}));
vi.mock("@/lib/adsRangeSync/syncAdsTableRange", async (orig) => ({
  ...(await orig<any>()),
  syncAdsTableRange: async (table: any, pieces: any) => {
    rec("ads", [table.id, pieces]);
    const i = Number(table.id.slice(1));
    return cs.c.per[i].adsFailure
      ? { failure: { message: "504" }, written: 1, total: 4 }
      : { failure: null, written: 4, total: 4 };
  },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Clicks a button and waits until no sync is running. */
async function runButton(user: any, label: RegExp) {
  const btn = screen.queryByRole("button", { name: label });
  if (!btn || (btn as HTMLButtonElement).disabled) {
    return;
  }
  await user.click(btn);
  await waitFor(() => expect(document.body.textContent).not.toMatch(/מסנכרן/));
}

/** Runs one seeded flow and returns its digest. */
async function digestOf(seed: number): Promise<string> {
  cleanup();
  cs.c = makeCase(seed);
  cs.log = {};
  out.toasts = [];
  const errors: Array<string> = [];
  const errSpy = vi.spyOn(console, "error").mockImplementation((m: any) => {
    errors.push(String(m));
  });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  const inv: Array<string> = [];
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f: any) => void inv.push(JSON.stringify(f)),
  );
  const user = userEvent.setup();
  const { container } = render(
    <Wrapper>
      <CategorySyncControl category={cs.c.category} tables={cs.c.tables} />
    </Wrapper>,
  );
  const first = container.innerHTML;
  await runButton(user, /סנכרן עכשיו/);
  const mid = container.innerHTML;
  await runButton(user, /ביטויים במעקב בלבד/);
  await act(async () => {});
  errSpy.mockRestore();
  vi.useRealTimers();
  const state = {
    first,
    mid,
    last: container.innerHTML,
    log: Object.keys(cs.log)
      .sort()
      .map((k) => [k, cs.log[k]]),
    toasts: out.toasts,
    inv: inv.sort(),
    errors: errors.sort(),
  };
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

describe("CategorySyncControl characterization", () => {
  it("keeps the same calls, toasts and DOM for 150 seeded cases", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 150; seed++) {
      digests.push(`${seed}:${(await digestOf(seed)).slice(0, 16)}`);
    }
    expect(digests).toMatchSnapshot();
  }, 120000);
});
