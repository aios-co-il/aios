import {
  accessDb,
  accessRows,
} from "./useConversationAccessQueries.test-fixture";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { useConversationAccessQueries } from "./useConversationAccessQueries";

beforeEach(() => {
  accessDb.calls.length = 0;
  accessDb.rows = structuredClone(accessRows);
});

function wrapper({ children }: { children: ReactNode }) {
  return withTestQuery(<>{children}</>);
}

/** Wait until the call log stops growing. */
async function settled() {
  let n = -1;
  while (n !== accessDb.calls.length) {
    n = accessDb.calls.length;
    await new Promise((r) => setTimeout(r, 20));
  }
}

function sorted(calls: typeof accessDb.calls) {
  return calls.map((c) => JSON.stringify(c)).sort();
}

describe("useConversationAccessQueries characterization", () => {
  it("reads everything for a tenant and agent and merges the phones", async () => {
    const { result } = renderHook(
      () => useConversationAccessQueries("tenant-a", "agent-a"),
      { wrapper },
    );
    await waitFor(() => expect(result.current.automationCfg).toBeTruthy());
    await waitFor(() => expect(result.current.identities).toBeTruthy());
    await settled();
    expect([result.current, sorted(accessDb.calls)]).toMatchSnapshot();
  });

  it("reads nothing without a tenant, and skips the automation without an agent", async () => {
    const none = renderHook(
      () => useConversationAccessQueries(null, "agent-a"),
      {
        wrapper,
      },
    );
    await settled();
    expect([none.result.current, accessDb.calls]).toMatchSnapshot();
    accessDb.rows = {};
    const noAgent = renderHook(
      () => useConversationAccessQueries("tenant-a", ""),
      { wrapper },
    );
    await waitFor(() => expect(noAgent.result.current.clients).toBeDefined());
    await settled();
    expect([noAgent.result.current, sorted(accessDb.calls)]).toMatchSnapshot();
  });
});
