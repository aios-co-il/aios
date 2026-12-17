/**
 * Characterization of the manual-trigger dialog, pinned on the code before
 * the split: seeded scenarios of typing, Ctrl/Meta+Enter, clicks, reopening
 * and held replies; each row is the dialog's text and markup plus every
 * Supabase call and toast, hashed.
 */
import { createHash } from "node:crypto";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { log, resetWorld, world } from "./manualTriggerWorld.test-fixture";
import { scenario, type Step } from "./manualTriggerScenarios.test-fixture";
import { ManualTriggerDialog } from "../ManualTriggerDialog";

// AIO-87: malformed answers now use the dialog error path instead of a success bubble.
const SEEDS = 400;
const tick = async (n = 5) => {
  for (let i = 0; i < n; i++) {
    await act(() => new Promise((r) => setTimeout(r, 0)));
  }
};
const mask = (html: string) => html.replace(/radix-[^"\s]+/g, "radix");

async function play(seed: number): Promise<string> {
  resetWorld();
  const sc = scenario(seed);
  world.email = sc.email;
  world.getUserThrows = sc.getUserThrows;
  world.steps = sc.stepsError
    ? { data: null, error: new Error("rls") }
    : {
        data: [{ step_type: "agent", configuration: { agent_id: "a1" } }],
        error: null,
      };
  world.replies = [...sc.replies];
  const { wrapper: Wrap } = createTestQueryHarness();
  const ui = (open: boolean) => (
    <Wrap>
      <ManualTriggerDialog
        open={open}
        onOpenChange={(o) => log.push(["onOpenChange", o])}
        automationId="auto-1"
        automationName="שם"
      />
    </Wrap>
  );
  const view = render(ui(true));
  await tick();
  const rows: Array<unknown> = [];
  const snap = (label: string) =>
    rows.push([label, mask(document.body.innerHTML), JSON.stringify(log)]);
  for (const s of sc.steps) {
    await apply(s, view.rerender, ui);
    snap(s.kind);
  }
  world.hold = false;
  while (world.pending.length) {
    world.pending.shift()!();
    await tick();
  }
  snap("end");
  view.unmount();
  return createHash("sha256").update(JSON.stringify(rows)).digest("hex");
}

async function apply(
  s: Step,
  rerender: (ui: JSX.Element) => void,
  ui: (open: boolean) => JSX.Element,
): Promise<void> {
  const area = document.querySelector("textarea")!;
  if (s.kind === "type") {
    fireEvent.change(area, { target: { value: s.text } });
  } else if (s.kind === "key") {
    fireEvent.keyDown(area, {
      key: s.key,
      ctrlKey: !!s.ctrl,
      metaKey: !!s.meta,
    });
  } else if (s.kind === "click") {
    fireEvent.click(document.querySelector("textarea + button")!);
  } else if (s.kind === "reopen") {
    rerender(ui(false));
    await tick();
    rerender(ui(true));
  } else if (s.kind === "hold") {
    world.hold = true;
  } else {
    world.hold = false;
    world.pending.shift()?.();
  }
  await tick();
}

afterEach(cleanup);

describe("ManualTriggerDialog characterization", () => {
  it("replays the seeded scenarios with the pinned digest", async () => {
    const hashes: Array<string> = [];
    for (let seed = 0; seed < SEEDS; seed++) {
      hashes.push(await play(seed));
    }
    const digest = createHash("sha256").update(hashes.join(",")).digest("hex");
    expect(digest).toBe(
      "232a88b180320c868fd5255ec7b467dd1db549a254286188504064cfb7e95482",
    );
  }, 120_000);
});
