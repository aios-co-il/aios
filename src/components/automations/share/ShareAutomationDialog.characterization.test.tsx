/**
 * Characterization of the share-automation dialog, pinned on the code before
 * the split: seeded tenants, existing shares and clone replies, played with
 * searches, toggles, clone, cancel and reopen; each row is the page markup
 * plus every Supabase call, open-change and toast, hashed.
 */
import { createHash } from "node:crypto";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { log, resetWorld, world } from "./shareWorld.test-fixture";
import { scenario, type Step } from "./shareScenarios.test-fixture";
import { ShareAutomationDialog } from "../ShareAutomationDialog";

const SEEDS = 400;
const tick = async (n = 6) => {
  for (let i = 0; i < n; i++) {
    await act(() => new Promise((r) => setTimeout(r, 0)));
  }
};
const mask = (html: string) => html.replace(/radix-[^"\s]+/g, "radix");

async function play(seed: number): Promise<string> {
  resetWorld();
  const sc = scenario(seed);
  world.tenants = sc.tenants;
  world.tenantsLoading = sc.tenantsLoading;
  world.shares = sc.shares;
  world.token = sc.token;
  world.replies = [...sc.replies];
  const { wrapper: Wrap } = createTestQueryHarness();
  const ui = (open: boolean) => (
    <Wrap>
      <ShareAutomationDialog
        automation={sc.automation}
        open={open}
        onOpenChange={(o) => log.push(["onOpenChange", o])}
      />
    </Wrap>
  );
  const view = render(ui(true));
  await tick();
  const rows: Array<unknown> = [
    [mask(document.body.innerHTML), JSON.stringify(log)],
  ];
  for (const s of sc.steps) {
    await apply(s, view.rerender, ui);
    rows.push([s.kind, mask(document.body.innerHTML), JSON.stringify(log)]);
  }
  view.unmount();
  return createHash("sha256").update(JSON.stringify(rows)).digest("hex");
}

function button(label: RegExp): HTMLButtonElement | undefined {
  return [...document.querySelectorAll("button")].find((b) =>
    label.test(b.textContent ?? ""),
  );
}

async function apply(
  s: Step,
  rerender: (ui: JSX.Element) => void,
  ui: (open: boolean) => JSX.Element,
): Promise<void> {
  if (s.kind === "search") {
    const input = document.querySelector("input");
    if (input) {
      fireEvent.change(input, { target: { value: s.text } });
    }
  } else if (s.kind === "toggle") {
    const boxes = document.querySelectorAll('button[role="checkbox"]');
    const box = boxes[s.index % Math.max(boxes.length, 1)];
    if (box) {
      fireEvent.click(box);
    }
  } else if (s.kind === "clone" || s.kind === "cancel") {
    const b = button(s.kind === "clone" ? /שכפל/ : /ביטול/);
    if (b) {
      fireEvent.click(b);
    }
  } else {
    rerender(ui(false));
    await tick();
    rerender(ui(true));
  }
  await tick();
}

afterEach(cleanup);

describe("ShareAutomationDialog characterization", () => {
  it("replays the seeded scenarios with the pinned digest", async () => {
    const hashes: Array<string> = [];
    for (let seed = 0; seed < SEEDS; seed++) {
      hashes.push(await play(seed));
    }
    const digest = createHash("sha256").update(hashes.join(",")).digest("hex");
    expect(digest).toBe(
      "5141f5801faa89573d77d961bcf47af7aeaa4c2289d57d7dd5752c9af54d2e64",
    );
  }, 180_000);
});
