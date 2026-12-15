/**
 * Characterization test for EmailRecipientsSelector: seeded options, a parent
 * that applies every onChange update, and clicks and typing, with the DOM and
 * the selection after each step hashed into one digest.
 */
import { createHash } from "node:crypto";
import { useState } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EmailRecipientsSelector } from "./EmailRecipientsSelector";
import {
  rng,
  seededOptions,
  seededSelection,
  step,
  type Option,
} from "./email-recipients/recipWorld.test-fixture";

vi.mock("@/components/ui/popover", async () => {
  const s = await import("./email-recipients/recipStubs.test-fixture");
  return {
    Popover: s.Popover,
    PopoverTrigger: s.PopoverTrigger,
    PopoverContent: s.PopoverContent,
  };
});
vi.mock("@/components/ui/scroll-area", async () => ({
  ScrollArea: (await import("./email-recipients/recipStubs.test-fixture"))
    .ScrollArea,
}));

const RUNS = Number(process.env.RECIP_RUNS ?? 1500);
const STEPS = 16;
const DIGEST =
  "b9f92de9b4e5719681612f4a0a6cc536b44d089c2c7c0070eae904cc952c2640";

const log: Array<string> = [];
const harness: { setOptions: (o: Array<Option>) => void } = {
  setOptions: () => undefined,
};

function Harness(props: { options: Array<Option>; initial: Array<string> }) {
  const [options, setOptions] = useState(props.options);
  const [selected, setSelected] = useState(props.initial);
  harness.setOptions = setOptions;
  return (
    <div data-testid="parent" onClick={() => log.push("parent click")}>
      <EmailRecipientsSelector
        options={options}
        selectedEmails={selected}
        onChange={(next) => {
          log.push(`change ${typeof next}`);
          setSelected((prev) => {
            const value = typeof next === "function" ? next(prev) : next;
            log.push(`selected ${JSON.stringify(value)}`);
            return value;
          });
        }}
      />
    </div>
  );
}

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** The DOM without Radix's generated ids. */
function html(): string {
  return document.body.innerHTML.replace(/radix-:r\w+:/g, "radix");
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  log.length = 0;
  render(<Harness options={seededOptions(r)} initial={seededSelection(r)} />);
  await settle();
  const trace: Array<unknown> = [html(), log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r, () => harness.setOptions(seededOptions(r))));
    await settle();
    trace.push(log.splice(0), html());
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("EmailRecipientsSelector (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.RECIP_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
