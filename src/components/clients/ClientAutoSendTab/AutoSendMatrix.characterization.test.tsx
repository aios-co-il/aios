/**
 * Characterization test for AutoSendMatrix: seeded opt-ins, card targets,
 * permission and save states, and a click on every switch, with the DOM and
 * every save hashed into one digest.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AutoSendMatrix } from "./AutoSendMatrix";
import { rng, seedWorld, world } from "./matrix/matrixWorld.test-fixture";

vi.mock("./useClientAutoSendOptIns", async (original) => ({
  ...(await original<object>()),
  useClientAutoSendOptIns: (await import("./matrix/matrixWorld.test-fixture"))
    .fakeHooks.useClientAutoSendOptIns,
}));
vi.mock("./useClientCardTargets", async () => ({
  useClientCardTargets: (await import("./matrix/matrixWorld.test-fixture"))
    .fakeHooks.useClientCardTargets,
}));
vi.mock("./useSetClientAutoSend", async () => ({
  useSetClientAutoSend: (await import("./matrix/matrixWorld.test-fixture"))
    .fakeHooks.useSetClientAutoSend,
}));

const RUNS = Number(process.env.MATRIX_RUNS ?? 2000);
const DIGEST =
  "9b599bcb59193d75ac79065921e3ca7fdf71ed3eb2b3288d7dc5a86e5caa59a2";

function playRun(seed: number): string {
  const r = rng(seed);
  world.log.length = 0;
  seedWorld(r);
  const { container } = render(
    <AutoSendMatrix clientId={`client-${seed % 3}`} />,
  );
  const trace: Array<unknown> = [container.innerHTML, world.log.splice(0)];
  for (const sw of Array.from(container.querySelectorAll("button"))) {
    fireEvent.click(sw);
    trace.push(world.log.splice(0));
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("AutoSendMatrix (characterization)", () => {
  it("renders the seeded states to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.MATRIX_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
