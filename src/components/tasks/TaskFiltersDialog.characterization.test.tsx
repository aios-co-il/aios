/**
 * Characterization test for TaskFiltersDialog: seeded filters, opening and
 * closing from outside, new or identical filter props, picks, the recurring
 * checkbox, apply and reset, with the DOM and every callback hashed into one
 * digest.
 */
import { createHash } from "node:crypto";
import { useState } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TaskFiltersDialog } from "./TaskFiltersDialog";
import {
  pick,
  rng,
  seededFilters,
  step,
  type Controls,
} from "./filters-dialog/filtersWorld.test-fixture";

vi.mock("@/components/ui/select", async () => {
  const s = await import("./filters-dialog/filtersStubs.test-fixture");
  return {
    Select: s.Select,
    SelectTrigger: s.SelectTrigger,
    SelectValue: s.SelectValue,
    SelectContent: s.SelectContent,
    SelectItem: s.SelectItem,
  };
});

const RUNS = Number(process.env.FILTERS_RUNS ?? 800);
const STEPS = 14;
const DIGEST =
  "b13bfd0c6f13037a1915dfbef4a91620f4e32721dcf2a0463a46da3adf0cfb32";

const log: Array<string> = [];
const controls: Controls = {
  setOpen: () => undefined,
  setFilters: () => undefined,
  sameFilters: () => undefined,
};

function Harness(props: { r: () => number; toolbar: boolean }) {
  const [open, setOpen] = useState(props.r() < 0.7);
  const [filters, setFilters] = useState(seededFilters(props.r));
  const [, tick] = useState(0);
  controls.setOpen = setOpen;
  controls.setFilters = setFilters;
  controls.sameFilters = () => tick((t) => t + 1);
  return (
    <TaskFiltersDialog
      open={open}
      onOpenChange={(o) => {
        log.push(`openChange ${String(o)}`);
        setOpen(o);
      }}
      currentFilters={filters}
      onApply={(f) => log.push(`apply ${JSON.stringify(f)}`)}
      toolbarFilters={
        props.toolbar ? <button type="button">מהיר</button> : undefined
      }
    />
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
  render(<Harness r={r} toolbar={pick(r, [true, false])} />);
  await settle();
  const trace: Array<unknown> = [html(), log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r, controls));
    await settle();
    trace.push(log.splice(0), html());
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("TaskFiltersDialog (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.FILTERS_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
