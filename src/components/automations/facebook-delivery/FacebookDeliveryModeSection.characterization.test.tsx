/**
 * Characterization of the Facebook delivery-mode section, pinned on the code
 * before the split: seeded props, stored settings and subscribe replies,
 * played with mode switches, subscribe and copy clicks and a props change;
 * each row is the markup plus every Supabase call, toast and copy, hashed.
 */
import { createHash } from "node:crypto";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { log, resetWorld, world } from "./deliveryWorld.test-fixture";
import { scenario, type Step } from "./deliveryScenarios.test-fixture";
import { scrubSupabaseFunctionHosts } from "@/test/scrubSupabaseHosts";
import { FacebookDeliveryModeSection } from "../FacebookDeliveryModeSection";

const SEEDS = 400;

async function tick(n = 5): Promise<void> {
  for (let i = 0; i < n; i++) {
    await act(() => new Promise((r) => setTimeout(r, 0)));
  }
}

function apply(s: Step, rerender: () => void): void {
  if (s.kind === "mode") {
    const radio = document.querySelector<HTMLButtonElement>(
      `button[role="radio"][value="${s.webhook ? "webhook" : "pull"}"]`,
    );
    if (radio) {
      fireEvent.click(radio);
    }
  } else if (s.kind === "subscribe") {
    const button = [...document.querySelectorAll("button")].find((b) =>
      /רשום/.test(b.textContent ?? ""),
    );
    button?.click();
  } else if (s.kind === "copy") {
    document.querySelector<HTMLButtonElement>("button.h-6")?.click();
  } else {
    rerender();
  }
}

function snapHtml(html: string): string {
  return scrubSupabaseFunctionHosts(html);
}

function snapLog(): string {
  return scrubSupabaseFunctionHosts(JSON.stringify(log));
}

async function play(seed: number): Promise<string> {
  resetWorld();
  const sc = scenario(seed);
  world.reads = [...sc.reads];
  world.replies = [...sc.replies];
  const view = render(<FacebookDeliveryModeSection {...sc.props} />);
  await tick();
  const rows: Array<unknown> = [[snapHtml(document.body.innerHTML), snapLog()]];
  for (const s of sc.steps) {
    act(() =>
      apply(s, () =>
        view.rerender(
          <FacebookDeliveryModeSection
            {...sc.props}
            integrationId="int-2"
            pageId="p1"
            pageName={undefined}
          />,
        ),
      ),
    );
    rows.push(["sync", snapHtml(document.body.innerHTML)]);
    await tick();
    rows.push([s.kind, snapHtml(document.body.innerHTML), snapLog()]);
  }
  view.unmount();
  return createHash("sha256").update(JSON.stringify(rows)).digest("hex");
}

afterEach(cleanup);

describe("FacebookDeliveryModeSection characterization", () => {
  it("replays the seeded scenarios with the pinned digest", async () => {
    const hashes: Array<string> = [];
    for (let seed = 0; seed < SEEDS; seed++) {
      hashes.push(await play(seed));
    }
    const digest = createHash("sha256").update(hashes.join(",")).digest("hex");
    expect(digest).toBe(
      "c35fa898f692043330a3c24f62b33dc766b122e716b0b20b16d8bfdee48aa3ac",
    );
  }, 180_000);
});
