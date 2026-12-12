/**
 * Characterization of useFlowEditing: for seeded graphs, each edit (insert
 * between, append, extra trigger, update, connect) runs once, and every
 * setter call with its resulting state folds into one digest. Pinned on the
 * single-file hook before it was split.
 */
import { createHash } from "node:crypto";
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  TYPES,
  connection,
  fakeGraph,
  pick,
  rng,
} from "./flowEditingWorld.test-fixture";
import { useFlowEditing } from "./useFlowEditing";

const DIGEST =
  "eb2973b1edd1e6a96e0838d8dbf6c0e7117995973689ac761a158a3ab2240ff8";

function replacer(_key: string, value: unknown) {
  return typeof value === "function" ? "fn" : value;
}

describe("useFlowEditing", () => {
  it("keeps every edit's setter calls", () => {
    const lines: Array<string> = [];
    // Connection edge ids carry Date.now(), so the clock is pinned per run.
    for (let seed = 0; seed < 1500; seed++) {
      const r = rng(seed);
      const log: Array<unknown> = [];
      let n = 0;
      const uuid = vi
        .spyOn(crypto, "randomUUID")
        .mockImplementation(
          () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
        );
      const now = vi.spyOn(Date, "now").mockReturnValue(1_765_000_000_000);
      const { result } = renderHook(() => useFlowEditing(fakeGraph(r, log)));
      const edit = pick(r, ["insert", "add", "trigger", "update", "connect"]);
      if (edit === "insert") {
        result.current.doInsertBetween(pick(r, TYPES) as never);
      } else if (edit === "add") {
        result.current.addStep(pick(r, TYPES) as never);
      } else if (edit === "trigger") {
        result.current.addTrigger();
      } else if (edit === "update") {
        result.current.updateNode(pick(r, ["n0", "n2", "zz"]), {
          label: "x",
        } as never);
      } else {
        result.current.onConnect(connection(r) as never);
      }
      uuid.mockRestore();
      now.mockRestore();
      lines.push(JSON.stringify({ edit, log }, replacer));
    }
    const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});
